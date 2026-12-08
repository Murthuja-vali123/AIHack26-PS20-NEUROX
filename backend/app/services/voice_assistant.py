import ast
from collections import defaultdict, deque
from datetime import datetime, timezone
import operator
import os
import re
import time
from typing import Any, Deque, Dict, List, Optional
import httpx

from app.ml.forecaster import generate_forecast
from app.services.open_meteo import fetch_air_quality, fetch_weather, search_cities

# Simple sliding-window rate limiter: max 40 requests per 60 seconds per client IP
_RATE_WINDOW_SEC = 60.0
_RATE_LIMIT = 40
_REQUEST_LOG: Dict[str, Deque[float]] = defaultdict(deque)

_SAFE_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.Mod: operator.mod,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


def check_rate_limit(client_id: str) -> bool:
    now = time.monotonic()
    q = _REQUEST_LOG[client_id]
    while q and now - q[0] > _RATE_WINDOW_SEC:
        q.popleft()
    if len(q) >= _RATE_LIMIT:
        return False
    q.append(now)
    return True


def _strip_markdown(text: str) -> str:
    cleaned = re.sub(r"[*_`#]", "", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _matches_any(q: str, words: List[str]) -> bool:
    """Match ASCII keywords on word boundaries so 'hot' never matches 'photosynthesis'."""
    for w in words:
        if w.isascii():
            if re.search(rf"\b{re.escape(w)}\b", q):
                return True
        elif w in q:
            return True
    return False


def _try_safe_math(message: str) -> Optional[str]:
    """Safely evaluate basic arithmetic questions like 'what is 125 * 4'."""
    expr_match = re.search(r"([-+]?\d+(?:\.\d+)?(?:\s*[\+\-\*\/\%]\s*[-+]?\d+(?:\.\d+)?)+)", message)
    if not expr_match:
        return None
    expr = expr_match.group(1).strip()
    try:
        node = ast.parse(expr, mode="eval")

        def _eval(n: ast.AST) -> float:
            if isinstance(n, ast.Expression):
                return _eval(n.body)
            if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
                return float(n.value)
            if isinstance(n, ast.UnaryOp) and type(n.op) in _SAFE_OPS:
                return _SAFE_OPS[type(n.op)](_eval(n.operand))
            if isinstance(n, ast.BinOp) and type(n.op) in _SAFE_OPS:
                right = _eval(n.right)
                if isinstance(n.op, ast.Div) and right == 0:
                    raise ZeroDivisionError()
                return _SAFE_OPS[type(n.op)](_eval(n.left), right)
            raise ValueError("Unsupported expression")

        val = _eval(node)
        formatted = int(val) if val.is_integer() else round(val, 4)
        return f"Sure! {expr} equals {formatted}."
    except Exception:
        return None


async def _fetch_wikipedia_summary(question: str) -> Optional[str]:
    """Use free public Wikipedia API for general-knowledge questions."""
    cleaned = re.sub(
        r"^(what is|what are|who is|who was|where is|when was|why is|why do|why does|how do|how does|how is|tell me about|explain|define)\s+",
        "",
        question.strip(),
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"[?.!]+$", "", cleaned).strip()
    if len(cleaned) < 2 or len(cleaned) > 90:
        return None

    headers = {"User-Agent": "BreatheIQ-Hackathon-Assistant/1.0"}
    try:
        async with httpx.AsyncClient(timeout=4.5, headers=headers) as client:
            search_res = await client.get(
                "https://en.wikipedia.org/w/api.php",
                params={
                    "action": "opensearch",
                    "search": cleaned,
                    "limit": 1,
                    "namespace": 0,
                    "format": "json",
                },
            )
            if search_res.status_code != 200:
                return None
            arr = search_res.json()
            titles = arr[1] if len(arr) > 1 else []
            if not titles:
                return None
            title = titles[0].replace(" ", "_")
            sum_res = await client.get(
                f"https://en.wikipedia.org/api/rest_v1/page/summary/{title}"
            )
            if sum_res.status_code != 200:
                return None
            data = sum_res.json()
            if data.get("type") == "disambiguation":
                return None
            extract = (data.get("extract") or "").strip()
            if not extract:
                return None
            sentences = re.split(r"(?<=[.!?])\s+", extract)
            short = " ".join(sentences[:2]).strip()
            return short if short else None
    except Exception:
        return None


async def _try_optional_gemini(
    message: str,
    lang: str,
    city: str,
    aq: Dict[str, Any],
    weather: Dict[str, Any],
) -> Optional[str]:
    """Optional server-side Gemini answer if GEMINI_API_KEY is configured in .env."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    lang_name = {"en": "English", "te": "Telugu", "hi": "Hindi"}.get(lang, "English")
    cpcb = aq.get("cpcb_aqi", {})
    cur_aq = aq.get("current", {})
    cur_w = weather.get("current", {})

    system_prompt = (
        f"You are BreatheIQ Voice Assistant, a warm, natural, human-like conversational helper. "
        f"Reply in {lang_name} in 2 to 4 clear, natural spoken sentences (no markdown bullets or asterisks). "
        f"Live context for {city}: Indian CPCB AQI={cpcb.get('value')} ({cpcb.get('category')}), "
        f"PM2.5={cur_aq.get('pm2_5')} ug/m3, PM10={cur_aq.get('pm10')} ug/m3, "
        f"Temp={cur_w.get('temperature_c')} C, Wind={cur_w.get('wind_speed_kmh')} km/h. "
        f"Never invent air-quality measurements, never diagnose medical conditions, and be helpful on any topic."
    )
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}",
                json={
                    "contents": [
                        {"role": "user", "parts": [{"text": f"{system_prompt}\n\nUser: {message}"}]}
                    ]
                },
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
                .strip()
            )
            return text or None
    except Exception:
        return None


async def _detect_city_in_question(message: str, current_city: str) -> Optional[Dict[str, Any]]:
    """Detect if the user asked about a specific city like 'in Hyderabad' or 'for Delhi'."""
    m = re.search(r"\b(?:in|for|at|about|around)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)", message)
    if not m:
        # Also catch lowercase well-known Indian cities
        known = [
            "kurnool", "hyderabad", "vijayawada", "bengaluru", "bangalore",
            "chennai", "mumbai", "delhi", "pune", "kolkata", "visakhapatnam", "tirupati",
        ]
        lower_q = message.lower()
        found = next((c for c in known if re.search(rf"\b{c}\b", lower_q)), None)
        if not found or found == current_city.lower():
            return None
        candidate = found
    else:
        candidate = m.group(1).strip()
        stop_words = {"the", "air", "today", "tomorrow", "english", "telugu", "hindi", "india", "general"}
        if candidate.lower() in stop_words or candidate.lower() == current_city.lower():
            return None

    res = await search_cities(candidate)
    results = res.get("results") or []
    return results[0] if results else None


def _metric_explanation(
    metric_key: str,
    lang: str,
    aq: Dict[str, Any],
    weather: Dict[str, Any],
    city: str,
) -> Dict[str, str]:
    cur_aq = aq.get("current", {})
    cur_w = weather.get("current", {})
    cpcb = aq.get("cpcb_aqi", {})

    val_map = {
        "aqi": (cpcb.get("value"), "Indian CPCB AQI"),
        "pm2_5": (cur_aq.get("pm2_5"), "µg/m³"),
        "pm10": (cur_aq.get("pm10"), "µg/m³"),
        "no2": (cur_aq.get("nitrogen_dioxide"), "µg/m³"),
        "co": (cur_aq.get("carbon_monoxide"), "µg/m³"),
        "o3": (cur_aq.get("ozone"), "µg/m³"),
        "so2": (cur_aq.get("sulphur_dioxide"), "µg/m³"),
        "temperature": (cur_w.get("temperature_c"), "°C"),
        "humidity": (cur_w.get("humidity"), "%"),
        "wind_speed": (cur_w.get("wind_speed_kmh"), "km/h"),
    }

    raw_val, unit = val_map.get(metric_key, (None, ""))
    val_text = f"{raw_val} {unit}".strip() if raw_val is not None else "unavailable right now"

    if lang == "te":
        te_defs = {
            "aqi": f"{city} లో ప్రస్తుత భారత CPCB AQI {cpcb.get('value')} ({cpcb.get('category')}). ఇది గాలి నాణ్యతను తెలిపే సూచిక. ఆరోగ్య సూచన: {cpcb.get('health_risk')}",
            "pm2_5": f"{city} లో సూక్ష్మ ధూళి (PM2.5) {val_text} గా ఉంది. ఇవి ఊపిరితిత్తుల లోతుకు వెళ్లగల చాలా చిన్న కణాలు, వాహన పొగ మరియు దుమ్ము నుండి వస్తాయి.",
            "pm10": f"{city} లో ముతక ధూళి (PM10) {val_text} గా ఉంది. రోడ్డు దుమ్ము మరియు నిర్మాణ పనుల వల్ల వస్తుంది; గొంతు, ముక్కు చికాకు కలిగించవచ్చు.",
            "no2": f"{city} లో నైట్రోజన్ డయాక్సైడ్ (NO2) {val_text} గా ఉంది. ఇది వాహన ఇంజిన్ల నుండి వెలువడే వాయువు.",
            "co": f"{city} లో కార్బన్ మోనాక్సైడ్ (CO) {val_text} గా ఉంది. ట్రాఫిక్‌లో ఇంధనం పూర్తిగా కాలనప్పుడు వస్తుంది.",
            "o3": f"{city} లో ఓజోన్ (O3) {val_text} గా ఉంది. ఎండలో వాహన పొగ చర్య వల్ల ఏర్పడుతుంది.",
            "so2": f"{city} లో సల్ఫర్ డయాక్సైడ్ (SO2) {val_text} గా ఉంది. బొగ్గు లేదా డీజిల్ ఇంధనాల వల్ల వస్తుంది.",
            "temperature": f"{city} లో ఉష్ణోగ్రత {val_text}. ఇది కాలుష్యం వ్యాప్తి మరియు ఓజోన్ ఏర్పడటాన్ని ప్రభావితం చేస్తుంది.",
            "humidity": f"{city} లో తేమ {val_text}. ఎక్కువ తేమ ఉన్నప్పుడు ధూళి కణాలు గాలిలో ఎక్కువసేపు ఉండవచ్చు.",
            "wind_speed": f"{city} లో గాలి వేగం {val_text}. బలమైన గాలి కాలుష్యాన్ని దూరంగా తీసుకెళ్లడంలో సహాయపడుతుంది.",
        }
        msg = te_defs.get(metric_key, te_defs["aqi"])
        return {"reply": msg, "spoken": msg}

    if lang == "hi":
        hi_defs = {
            "aqi": f"{city} में अभी भारतीय CPCB AQI {cpcb.get('value')} ({cpcb.get('category')}) है। यह बताता है कि हवा कितनी साफ या प्रदूषित है। {cpcb.get('health_risk')}",
            "pm2_5": f"{city} में सूक्ष्म धूल (PM2.5) {val_text} है। ये बहुत छोटे कण होते हैं जो फेफड़ों में गहराई तक जा सकते हैं और वाहन धुएं व धूल से आते हैं।",
            "pm10": f"{city} में मोटी धूल (PM10) {val_text} है। यह सड़क की धूल और निर्माण कार्य से आती है और गले व आंखों में जलन कर सकती है।",
            "no2": f"{city} में नाइट्रोजन डाइऑक्साइड (NO2) {val_text} है। यह मुख्य रूप से वाहन इंजनों से निकलती है।",
            "co": f"{city} में कार्बन मोनोऑक्साइड (CO) {val_text} है। यह ट्रैफिक में ईंधन के अधूरे जलने से बनती है।",
            "o3": f"{city} में जमीनी ओजोन (O3) {val_text} है। यह धूप में वाहन धुएं की प्रतिक्रिया से बनती है।",
            "so2": f"{city} में सल्फर डाइऑक्साइड (SO2) {val_text} है। यह कोयले या डीजल के जलने से निकलती है।",
            "temperature": f"{city} में तापमान {val_text} है। यह हवा के मिश्रण और ओजोन बनने की गति को प्रभावित करता है।",
            "humidity": f"{city} में नमी {val_text} है। अधिक नमी में धूल के कण हवा में देर तक टिक सकते हैं।",
            "wind_speed": f"{city} में हवा की गति {val_text} है। तेज हवा प्रदूषण को दूर फैलाने में मदद करती है।",
        }
        msg = hi_defs.get(metric_key, hi_defs["aqi"])
        return {"reply": msg, "spoken": msg}

    en_defs = {
        "aqi": f"Right now in {city}, the Indian CPCB Air Quality Index is {cpcb.get('value')}, which falls in the {cpcb.get('category')} range. {cpcb.get('health_risk')}",
        "pm2_5": f"In {city}, fine dust or PM2.5 is currently {val_text}. These are microscopic particles from vehicle exhaust and smoke that can travel deep into your lungs, so lower is always better.",
        "pm10": f"In {city}, coarse dust or PM10 is {val_text}. This mostly comes from road dust and construction and can irritate your nose and throat.",
        "no2": f"In {city}, nitrogen dioxide is {val_text}. It mainly comes from car, truck, and bus engines and can irritate sensitive airways.",
        "co": f"In {city}, carbon monoxide is {val_text}. It is released when fuel burns incompletely in heavy traffic.",
        "o3": f"In {city}, ground-level ozone is {val_text}. Sunlight creates it when reacting with vehicle exhaust, especially on warm afternoons.",
        "so2": f"In {city}, sulphur dioxide is {val_text}. It comes from burning coal or sulphur-containing fuels.",
        "temperature": f"It is currently {val_text} in {city}. Warmer sunny days can speed up ozone formation, while cool calm nights can trap pollution near the ground.",
        "humidity": f"Humidity in {city} is {val_text}. High humidity can cause fine dust particles to absorb moisture and linger longer.",
        "wind_speed": f"Wind speed in {city} is {val_text}. A stronger breeze helps blow pollutants away from your neighbourhood.",
    }
    msg = en_defs.get(metric_key, en_defs["aqi"])
    return {"reply": msg, "spoken": msg}


async def generate_voice_assistant_reply(
    message: str,
    language: str,
    city: str,
    lat: float,
    lon: float,
    context_snapshot: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Generate a natural, interactive, grounded reply in English, Telugu, or Hindi.
    Handles BreatheIQ live data, forecasts, traffic/what-if simulations, city queries,
    basic math, and general knowledge via optional Gemini or free Wikipedia summaries.
    """
    lang = language if language in ("en", "te", "hi") else "en"
    q = message.strip().lower()
    ctx = context_snapshot or {}

    # Check if the user asked about a different city by name
    target_city_meta = await _detect_city_in_question(message, city)
    active_city = target_city_meta["name"] if target_city_meta else city
    active_lat = target_city_meta["latitude"] if target_city_meta else lat
    active_lon = target_city_meta["longitude"] if target_city_meta else lon

    aq = await fetch_air_quality(active_lat, active_lon, active_city)
    weather = await fetch_weather(active_lat, active_lon, active_city)
    cur_aq = aq.get("current", {})
    cur_w = weather.get("current", {})
    cpcb = aq.get("cpcb_aqi", {})
    us_aqi = aq.get("us_aqi_summary", {})
    tips = aq.get("health_tips", [])
    source_tag = "Demo fallback data" if aq.get("is_demo") else "Open-Meteo modelled estimate"

    def _pack(
        reply: str,
        data_type: str = source_tag,
        route: Optional[str] = None,
        disclaimer: str = "Informational guidance only — not a medical diagnosis.",
        follow_ups: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        return {
            "reply": reply,
            "spoken_text": _strip_markdown(reply),
            "language": lang,
            "data_type": data_type,
            "suggested_route": route,
            "disclaimer": disclaimer,
            "follow_up_prompts": follow_ups or [],
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    # Explicit "Explain this using voice" trigger
    explain_metric = ctx.get("explain_metric")
    if explain_metric:
        exp = _metric_explanation(str(explain_metric), lang, aq, weather, active_city)
        return _pack(
            exp["reply"],
            follow_ups=[
                "Is the air safe for outdoor exercise?",
                "What might tomorrow look like?",
            ],
        )

    # Emergency / medical symptom safety guard
    if any(w in q for w in ["emergency", "can't breathe", "cannot breathe", "chest pain", "asthma attack", "hospital", "doctor", "medicine"]):
        if lang == "te":
            reply = "మీకు తీవ్రమైన శ్వాస ఇబ్బంది, ఛాతీ నొప్పి లేదా ఆస్తమా సమస్య ఉంటే దయచేసి వెంటనే సమీపంలోని వైద్యుడిని లేదా అత్యవసర వైద్య సేవలను సంప్రదించండి. BreatheIQ వైద్య సలహా ఇవ్వదు."
        elif lang == "hi":
            reply = "यदि आपको सांस लेने में गंभीर कठिनाई, सीने में दर्द या अस्थमा का दौरा महसूस हो रहा है, तो कृपया तुरंत नजदीकी डॉक्टर या आपातकालीन चिकित्सा सेवा से संपर्क करें। BreatheIQ चिकित्सीय सलाह नहीं देता है।"
        else:
            reply = "If you or someone near you is having trouble breathing, chest pain, or a severe asthma flare-up, please call emergency services or visit a doctor right away. I can share air-quality updates, but I cannot give medical care."
        return _pack(
            reply,
            data_type="Safety notice",
            disclaimer="Not a medical service. Seek professional care for health emergencies.",
        )

    # Greetings & conversational small talk
    if re.match(r"^(hi|hello|hey|namaste|good morning|good afternoon|good evening|how are you|who are you|what can you do|thanks|thank you|bye|goodbye)\b", q):
        if "thank" in q:
            reply = (
                "మీకు సహాయం చేయగలగడం నాకు సంతోషం! మరో ప్రశ్న ఉంటే అడగండి."
                if lang == "te"
                else "आपका स्वागत है! हवा या मौसम के बारे में कोई और सवाल हो तो पूछें।"
                if lang == "hi"
                else f"You're very welcome! Let me know anytime if you want to check {active_city}'s forecast, test a traffic scenario, or ask anything else."
            )
        elif "who are you" in q or "what can you do" in q:
            reply = (
                f"I am the BreatheIQ Voice Assistant. I can check live air quality and weather for {active_city} or any other city, explain terms like PM2.5 in simple words, walk you through tomorrow's forecast, run traffic ideas, or answer everyday questions."
            )
        elif "how are you" in q:
            reply = (
                f"I'm doing great, thanks for asking! By the way, in {active_city} right now the air is {cpcb.get('category')} with an Indian CPCB AQI of {cpcb.get('value')}. How can I help you today?"
            )
        else:
            reply = (
                f"నమస్కారం! నేను మీ BreatheIQ వాయిస్ సహాయకుడిని. {active_city} లో ప్రస్తుత గాలి నాణ్యత AQI {cpcb.get('value')} ({cpcb.get('category')}). ఈ రోజు మీరు ఏం తెలుసుకోవాలనుకుంటున్నారు?"
                if lang == "te"
                else f"नमस्ते! मैं आपका BreatheIQ वॉइस असिस्टेंट हूँ। {active_city} में अभी हवा {cpcb.get('category')} है (AQI {cpcb.get('value')})। बताइए, आज मैं आपकी क्या मदद करूँ?"
                if lang == "hi"
                else f"Hello! Good to talk with you. Right now in {active_city}, the air is {cpcb.get('category')} with a CPCB AQI of {cpcb.get('value')}. Would you like today's safety tips, tomorrow's outlook, or help with another question?"
            )
        return _pack(
            reply,
            data_type="Conversational assistant",
            follow_ups=["Is it safe to walk outside?", "What will tomorrow look like?", "How do masks help?"],
        )

    # Safe arithmetic calculation
    math_ans = _try_safe_math(message)
    if math_ans:
        return _pack(math_ans, data_type="Quick calculation", disclaimer="Calculated locally.")

    # US AQI vs Indian CPCB comparison
    if ("us aqi" in q or "cpcb" in q) and any(w in q for w in ["difference", "compare", "why", "both", "vs", "between"]):
        reply = (
            f"Great question! Indian CPCB AQI and US EPA AQI use different pollutant breakpoints and category names, so their numbers are never identical. "
            f"Right now in {active_city}, Indian CPCB AQI is {cpcb.get('value')} ({cpcb.get('category')}), while US EPA AQI is {us_aqi.get('value')} ({us_aqi.get('category')}). BreatheIQ always keeps them separate."
        )
        return _pack(reply, follow_ups=["What does PM2.5 mean?", "What should I do today?"])

    # Forecasts / Tomorrow / 24h / Predictions / MAE / RMSE
    if any(w in q for w in ["forecast", "tomorrow", "predict", "next 24", "48", "72", "better or worse", "tonight", "evening", "mae", "rmse", "రేపు", "అంచనా", "कल", "पूर्वानुमान"]):
        fc = generate_forecast(aq, weather, horizon_hours=24)
        pts = fc.get("points", [])
        metrics = fc.get("metrics", {})
        first_aqi = pts[0]["cpcb_aqi"] if pts else cpcb.get("value")
        last_aqi = pts[-1]["cpcb_aqi"] if pts else cpcb.get("value")
        trend_word = (
            "get slightly worse"
            if last_aqi - first_aqi > 10
            else "improve"
            if first_aqi - last_aqi > 10
            else "stay fairly steady"
        )
        if lang == "te":
            reply = f"{active_city} కోసం 24-గంటల అంచనా ప్రకారం గాలి నాణ్యత {trend_word} ఉండవచ్చు (AQI {first_aqi} నుండి {last_aqi} వరకు). ఇది డెమో ML మోడల్ అంచనా మాత్రమే (MAE {metrics.get('model_mae')} µg/m³)."
        elif lang == "hi":
            reply = f"{active_city} के लिए अगले 24 घंटों में हवा लगभग {first_aqi} से {last_aqi} CPCB AQI के बीच रहने का अनुमान है। यह एक डेमो मशीन-लर्निंग अनुमान है (औसत त्रुटि MAE {metrics.get('model_mae')} µg/m³)।"
        else:
            reply = (
                f"Looking ahead over the next 24 hours in {active_city}, our demonstration model suggests air quality may {trend_word}, "
                f"moving from CPCB AQI {first_aqi} toward {last_aqi}. Remember that predictions have uncertainty—our test error is about {metrics.get('model_mae')} µg/m³ on sample data."
            )
        return _pack(
            reply,
            data_type="Prototype ML forecast (demonstration data)",
            route="/predictions",
            disclaimer="Prototype forecast trained on demonstration data, not an official regulatory forecast.",
            follow_ups=["Open 24-Hour Predictions", "How does wind affect pollution?"],
        )

    # What-If / Policy Simulation / Traffic Emissions
    if _matches_any(q, ["traffic", "vehicle", "vehicles", "emission", "emissions", "what if", "what-if", "policy", "reduce traffic", "car", "cars", "bus", "buses", "truck", "trucks", "ట్రాఫిక్", "वाहन", "ट्रैफिक", "नीति"]):
        sim = ctx.get("what_if_result")
        traf = ctx.get("traffic_result")
        if sim:
            reply = (
                f"In your latest What-If simulation, reducing traffic by {sim.get('traffic_reduction_percent')}% lowers estimated road tailpipe emissions "
                f"from {sim.get('baseline_emissions_kg')} kg down to {sim.get('scenario_emissions_kg')} kg CO₂-eq. "
                f"Keep in mind that tailpipe emission cuts don't automatically drop ambient AQI by the exact same percentage."
            )
        elif traf:
            reply = (
                f"Your current traffic calculation estimates {traf.get('total_emissions_kg')} kg CO₂-eq using Vehicles times Distance times Emission Factor. "
                f"You can also test a traffic reduction policy on the What-If Analysis page."
            )
        elif lang == "te":
            reply = "ట్రాఫిక్ ఉద్గారాల పేజీలో వాహనాల సంఖ్య, దూరం మరియు ఉద్గార కారకం ద్వారా అంచనా వేయవచ్చు. వాట్-ఇఫ్ సిమ్యులేటర్‌లో ట్రాఫిక్ తగ్గింపు విధానాలను పరీక్షించవచ్చు."
        elif lang == "hi":
            reply = "ट्रैफिक उत्सर्जन कैलकुलेटर में आप वाहनों की संख्या, दूरी और उत्सर्जन कारक से अनुमान देख सकते हैं, और व्हाट-इफ पेज पर ट्रैफिक कम करने की नीति का असर जांच सकते हैं।"
        else:
            reply = (
                "Traffic releases fine particles and gases like nitrogen dioxide. On our Traffic Emissions page, we multiply Vehicles by Distance by an Emission Factor to estimate tailpipe output, "
                "and on the What-If Analysis page you can test cutting traffic by 20% or more to see the emissions saved."
            )
        route = "/what-if" if ("what" in q or "policy" in q or "reduce" in q or sim) else "/traffic-emissions"
        return _pack(
            reply,
            data_type="Illustrative simulation estimate",
            route=route,
            disclaimer="Tailpipe emissions estimates do not directly equal ambient PM2.5 or AQI.",
            follow_ups=["What is an emission factor?", "Does reducing traffic equal AQI drop?"],
        )

    # Specific pollutants or weather metrics
    metric_triggers = [
        ("pm2_5", ["pm2.5", "pm25", "fine dust", "fine particle", "fine particles"]),
        ("pm10", ["pm10", "coarse dust"]),
        ("no2", ["no2", "nitrogen dioxide"]),
        ("co", ["carbon monoxide", "co"]),
        ("o3", ["ozone", "o3"]),
        ("so2", ["sulphur dioxide", "sulfur dioxide", "so2"]),
        ("temperature", ["temperature", "hot", "cold", "ఉష్ణోగ్రత", "तापमान"]),
        ("humidity", ["humidity", "moisture", "తేమ", "नमी"]),
        ("wind_speed", ["wind", "wind speed", "breeze", "గాలి వేగం", "हवा की गति"]),
    ]
    for m_key, words in metric_triggers:
        if _matches_any(q, words):
            exp = _metric_explanation(m_key, lang, aq, weather, active_city)
            return _pack(exp["reply"], follow_ups=["Is the air safe today?", "What should I do?"])

    # Everyday lifestyle / outdoor / mask / plant / winter questions
    if _matches_any(q, ["walk", "jog", "run", "exercise", "outside", "school", "children", "mask", "n95", "health", "precaution", "protect", "window", "windows", "indoor plant", "houseplant", "purifier", "ఆరోగ్యం", "स्वास्थ्य", "मास्क"]):
        tip_line = tips[0] if tips else "Pace heavy outdoor activity if you notice breathing discomfort."
        if "mask" in q or "n95" in q:
            reply = (
                f"A snug, well-fitting N95 or KN95 particulate mask filters out fine PM2.5 dust much better than cloth or surgical masks. "
                f"In {active_city} today, CPCB AQI is {cpcb.get('value')} ({cpcb.get('category')}), so wearing one helps most if you commute in heavy traffic or are sensitive to dust."
            )
        elif "plant" in q or "purifier" in q or "indoor" in q or "window" in q:
            reply = (
                f"Houseplants are great for greenery, though they remove indoor air pollution very slowly compared to opening windows during cleaner afternoon hours or using a HEPA air purifier when outdoor AQI is high. "
                f"Today in {active_city}, outdoor AQI is {cpcb.get('value')} ({cpcb.get('category')})."
            )
        elif lang == "te":
            reply = f"{active_city} లో ప్రస్తుత AQI {cpcb.get('value')} ({cpcb.get('category')}). సూచన: {tip_line} గమనిక: ఇది సాధారణ సమాచారం మాత్రమే, వైద్య సలహా కాదు."
        elif lang == "hi":
            reply = f"{active_city} में अभी CPCB AQI {cpcb.get('value')} ({cpcb.get('category')}) है। सुझाव: {tip_line} यह केवल सामान्य जानकारी है, चिकित्सीय सलाह नहीं।"
        else:
            reply = (
                f"In {active_city}, air quality today is {cpcb.get('category')} at CPCB AQI {cpcb.get('value')}. "
                f"My practical tip: {tip_line} As always, this is general guidance, not a medical diagnosis."
            )
        return _pack(reply, follow_ups=["What will tomorrow look like?", "What is driving pollution today?"])

    # Weather overall
    if _matches_any(q, ["weather", "rain", "climate", "winter", "smog", "temperature inversion", "వాతావరణం", "मौसम"]):
        if "winter" in q or "inversion" in q:
            reply = (
                "In winter or cool nights, cold air gets trapped near the ground beneath warmer air above—called a temperature inversion. "
                "That acts like a lid over the city, holding smoke and vehicle exhaust close to breathing height until sunlight and wind mix the air."
            )
        elif lang == "te":
            reply = f"{active_city} లో వాతావరణం: {cur_w.get('weather_summary')}, ఉష్ణోగ్రత {cur_w.get('temperature_c')}°C, తేమ {cur_w.get('humidity')}%, గాలి వేగం {cur_w.get('wind_speed_kmh')} km/h ({cur_w.get('wind_direction_cardinal')})."
        elif lang == "hi":
            reply = f"{active_city} का मौसम: {cur_w.get('weather_summary')}, तापमान {cur_w.get('temperature_c')}°C, नमी {cur_w.get('humidity')}%, हवा की गति {cur_w.get('wind_speed_kmh')} km/h ({cur_w.get('wind_direction_cardinal')})।"
        else:
            reply = (
                f"Right now in {active_city}, it is {cur_w.get('weather_summary')} and {cur_w.get('temperature_c')} °C, with {cur_w.get('humidity')}% humidity "
                f"and {cur_w.get('wind_speed_kmh')} km/h winds from the {cur_w.get('wind_direction_cardinal')}. Wind helps disperse local pollution."
            )
        return _pack(reply, route="/dashboard", follow_ups=["Is the air safe today?", "Check tomorrow's forecast"])

    # Navigation / Hotspots / Charts / Reports
    if _matches_any(q, ["hotspot", "hotspots", "pollution map", "where is pollution", "heatmap", "dashboard chart", "download report", "breatheiq"]):
        route = "/hotspots" if _matches_any(q, ["hotspot", "hotspots", "pollution map", "where is pollution"]) else "/reports" if "report" in q else "/about" if "breatheiq" in q else "/dashboard"
        reply = (
            f"You can inspect local hotspots on the Pollution Hotspots map, read charts and heatmaps on the Dashboard, or download branded PDF and CSV reports on the Reports page. "
            f"If you'd like, tap the button below and I'll take you straight there!"
        )
        return _pack(reply, route=route)

    # Explicit air quality / safety check
    if target_city_meta or _matches_any(q, ["air", "aqi", "air quality", "pollution", "polluted", "air safe", "dust", "breathe", "smell", "గాలి", "హవా", "हवा", "प्रदूषण"]):
        if lang == "te":
            reply = (
                f"{active_city} లో ప్రస్తుత భారత CPCB AQI {cpcb.get('value')} ({cpcb.get('category')}) గా ఉంది. "
                f"సూక్ష్మ ధూళి PM2.5 {cur_aq.get('pm2_5')} µg/m³ మరియు గాలి వేగం {cur_w.get('wind_speed_kmh')} km/h. {cpcb.get('health_risk')}"
            )
        elif lang == "hi":
            reply = (
                f"{active_city} में अभी भारतीय CPCB AQI {cpcb.get('value')} ({cpcb.get('category')}) है। "
                f"सूक्ष्म धूल PM2.5 {cur_aq.get('pm2_5')} µg/m³ और हवा की गति {cur_w.get('wind_speed_kmh')} km/h है। {cpcb.get('health_risk')}"
            )
        else:
            reply = (
                f"In {active_city} right now, the air quality is {cpcb.get('category')} with an Indian CPCB AQI of {cpcb.get('value')} "
                f"(US EPA AQI is separate at {us_aqi.get('value')}). Fine dust is {cur_aq.get('pm2_5')} µg/m³ and the main pollutant is {cpcb.get('dominant_pollutant')}. "
                f"{cpcb.get('health_risk')}"
            )
        return _pack(
            reply,
            follow_ups=["What should I do today?", "What will tomorrow look like?", "Explain PM2.5"],
        )

    # Open-ended / Any other question: Optional Gemini -> Free Wikipedia Summary -> Helpful Fallback
    gemini_reply = await _try_optional_gemini(message, lang, active_city, aq, weather)
    if gemini_reply:
        return _pack(gemini_reply, data_type="BreatheIQ AI Assistant", disclaimer="AI-assisted answer grounded in BreatheIQ data.")

    wiki_summary = await _fetch_wikipedia_summary(message)
    if wiki_summary:
        return _pack(
            wiki_summary,
            data_type="Public knowledge (Wikipedia summary)",
            disclaimer="General reference summary; ask me anytime about air quality or policy simulations too!",
            follow_ups=[f"How is the air in {active_city}?", "Explain PM2.5"],
        )

    # Honest conversational fallback
    fallback = (
        f"That's an interesting question! While I don't have a live reference article for \"{message.strip()}\", I can immediately check live air quality and weather for any city, explain pollution terms, forecast the next 24 to 72 hours, or simulate traffic policies. Want to try one of those?"
    )
    return _pack(
        fallback,
        data_type="Conversational assistant",
        follow_ups=[f"Is the air safe in {active_city}?", "What does PM2.5 mean?", "Check Hyderabad air quality"],
    )
