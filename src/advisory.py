# src/advisory.py
# AQI bands follow the Indian CPCB National AQI categories.

AQI_BANDS = [
    # (min, max, band, color, message_en, message_te)
    (0, 50, "Good", "#00B050",
     "Air quality is good. Enjoy outdoor activities.",
     "గాలి నాణ్యత బాగుంది. బయట కార్యకలాపాలు చేసుకోవచ్చు."),
    (51, 100, "Satisfactory", "#92D050",
     "Air is acceptable. Very sensitive people should limit long outdoor exertion.",
     "గాలి ఫర్వాలేదు. సున్నితమైన వారు ఎక్కువసేపు బయట శ్రమ చేయకండి."),
    (101, 200, "Moderate", "#FFC000",
     "People with asthma, heart or lung disease should reduce heavy outdoor activity.",
     "ఆస్తమా, గుండె, ఊపిరితిత్తుల సమస్య ఉన్నవారు బయట ఎక్కువ శ్రమ తగ్గించండి."),
    (201, 300, "Poor", "#FF6600",
     "Children, elderly and patients should stay indoors. Others limit outdoor time. Wear a mask outside.",
     "పిల్లలు, వృద్ధులు, రోగులు ఇంట్లోనే ఉండండి. బయటకు వెళ్తే మాస్క్ ధరించండి."),
    (301, 400, "Very Poor", "#FF0000",
     "Avoid outdoor activity. Keep windows closed. Use an N95 mask if you must go out.",
     "బయట తిరగడం మానండి. కిటికీలు మూసి ఉంచండి. తప్పనిసరైతే N95 మాస్క్ వాడండి."),
    (401, 500, "Severe", "#990000",
     "Health emergency. Stay indoors. Avoid all outdoor exertion. Seek medical help if you feel breathless.",
     "ఆరోగ్య అత్యవసర పరిస్థితి. ఇంట్లోనే ఉండండి. ఊపిరి ఆడకపోతే వైద్యుడిని కలవండి."),
]


def get_advisory(aqi):
    """Return band, color and health message for a given AQI value."""
    aqi = max(0, min(float(aqi), 500))  # keep value between 0 and 500
    for low, high, band, color, msg_en, msg_te in AQI_BANDS:
        if aqi <= high:
            return {
                "aqi": round(aqi),
                "band": band,
                "color": color,
                "message_en": msg_en,
                "message_te": msg_te,
            }


if __name__ == "__main__":
    for test in [30, 80, 150, 250, 350, 450]:
        print(get_advisory(test))