import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_csv_bytes(payload: Dict[str, Any]) -> bytes:
    """Create a structured CSV report containing current pollutants, forecast, and simulation info."""
    buf = io.StringIO()
    writer = csv.writer(buf)

    city = payload.get("city", "Kurnool")
    generated_at = datetime.now(timezone.utc).isoformat()
    writer.writerow(["BreatheIQ Air Quality & Policy Simulation Report"])
    writer.writerow(["Tagline", "Forecast the air, simulate the policy."])
    writer.writerow(["Selected City", city])
    writer.writerow(["Generated At (UTC)", generated_at])
    writer.writerow(["Data Source", payload.get("source", "Open-Meteo Air Quality & Weather APIs")])
    writer.writerow([])

    writer.writerow(["Current Environmental Metrics"])
    writer.writerow(["Metric", "Value", "Unit"])
    metrics: Dict[str, Any] = payload.get("current_metrics", {})
    for k, v in metrics.items():
        writer.writerow([k, v.get("value", "N/A"), v.get("unit", "")])
    writer.writerow([])

    forecast_rows: List[Dict[str, Any]] = payload.get("forecast_points", [])
    if forecast_rows:
        writer.writerow(["Hourly Forecast Points"])
        writer.writerow(["Time", "Predicted PM2.5 (ug/m3)", "Predicted PM10 (ug/m3)", "CPCB AQI", "Category"])
        for pt in forecast_rows[:48]:
            writer.writerow(
                [
                    pt.get("time", ""),
                    pt.get("predicted_pm25", ""),
                    pt.get("predicted_pm10", ""),
                    pt.get("cpcb_aqi", ""),
                    pt.get("category", ""),
                ]
            )
        writer.writerow([])

    sim = payload.get("simulation")
    if sim:
        writer.writerow(["What-If Traffic Policy Simulation"])
        writer.writerow(["Scenario", sim.get("scenario_name", "")])
        writer.writerow(["Baseline Emissions (kg CO2-eq)", sim.get("baseline_emissions_kg", "")])
        writer.writerow(["Scenario Emissions (kg CO2-eq)", sim.get("scenario_emissions_kg", "")])
        writer.writerow(["Absolute Reduction (kg CO2-eq)", sim.get("absolute_reduction_kg", "")])
        writer.writerow(["Percentage Reduction (%)", sim.get("percentage_reduction", "")])
        writer.writerow([])

    writer.writerow(["Limitations & Disclaimers"])
    writer.writerow([payload.get("limitations", "Prototype hackathon platform; simulated policy reductions do not translate 1:1 to ambient AQI.")])

    return buf.getvalue().encode("utf-8")


def generate_pdf_bytes(payload: Dict[str, Any]) -> bytes:
    """Create a branded BreatheIQ PDF report using ReportLab."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title="BreatheIQ Environmental Report")
    styles = getSampleStyleSheet()
    story = []

    city = payload.get("city", "Kurnool")
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    story.append(Paragraph("<b>BreatheIQ — Environmental Intelligence &amp; Policy Report</b>", styles["Title"]))
    story.append(Paragraph("<i>Forecast the air, simulate the policy.</i>", styles["Normal"]))
    story.append(Spacer(1, 12))

    meta_table = Table(
        [
            ["Selected City", str(city)],
            ["Generated At", generated_at],
            ["Data Sources", str(payload.get("source", "Open-Meteo Air Quality & Weather APIs"))],
            ["CPCB AQI Summary", str(payload.get("cpcb_summary", "N/A"))],
            ["US EPA AQI Summary", str(payload.get("us_summary", "N/A"))],
        ],
        colWidths=[150, 340],
    )
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#1b2027")),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.white),
                ("BACKGROUND", (1, 0), (1, -1), colors.HexColor("#f4f6f8")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(meta_table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("<b>1. Current Pollutant &amp; Weather Snapshot</b>", styles["Heading2"]))
    metrics: Dict[str, Any] = payload.get("current_metrics", {})
    if metrics:
        rows = [["Metric", "Value", "Unit"]]
        for name, info in metrics.items():
            rows.append([str(name), str(info.get("value", "N/A")), str(info.get("unit", ""))])
        t = Table(rows, colWidths=[190, 140, 160])
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14181d")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#c9f73b")),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(t)
    else:
        story.append(Paragraph("No pollutant snapshot provided.", styles["Normal"]))
    story.append(Spacer(1, 14))

    ml_metrics = payload.get("ml_metrics")
    if ml_metrics:
        story.append(Paragraph("<b>2. Forecasting Model Evaluation (Time-Ordered Split)</b>", styles["Heading2"]))
        story.append(
            Paragraph(
                f"Model: {ml_metrics.get('model_name')} | Baseline: {ml_metrics.get('baseline_name')}<br/>"
                f"Model MAE: {ml_metrics.get('model_mae')} ug/m3 | Model RMSE: {ml_metrics.get('model_rmse')} ug/m3<br/>"
                f"Baseline MAE: {ml_metrics.get('baseline_mae')} ug/m3 | Baseline RMSE: {ml_metrics.get('baseline_rmse')} ug/m3<br/>"
                f"Dataset: {ml_metrics.get('dataset_label')}",
                styles["Normal"],
            )
        )
        story.append(Spacer(1, 12))

    sim = payload.get("simulation")
    if sim:
        story.append(Paragraph("<b>3. Traffic &amp; What-If Policy Simulation</b>", styles["Heading2"]))
        story.append(
            Paragraph(
                f"Scenario: {sim.get('scenario_name')}<br/>"
                f"Baseline Emissions: {sim.get('baseline_emissions_kg')} kg CO2-eq<br/>"
                f"Policy Scenario Emissions: {sim.get('scenario_emissions_kg')} kg CO2-eq<br/>"
                f"Estimated Reduction: {sim.get('absolute_reduction_kg')} kg CO2-eq ({sim.get('percentage_reduction')}%)",
                styles["Normal"],
            )
        )
        story.append(Spacer(1, 12))

    story.append(Paragraph("<b>4. Assumptions &amp; Scientific Limitations</b>", styles["Heading2"]))
    story.append(
        Paragraph(
            "• Open-Meteo data reflects global atmospheric model estimates (CAMS) and meteorological forecasts.<br/>"
            "• Indian CPCB AQI and US EPA AQI scales are calculated separately and never mixed.<br/>"
            "• Traffic emission calculations use illustrative fleet emission factors (Number of vehicles x Distance x Factor).<br/>"
            "• Simulated tailpipe emission reductions do not translate 1:1 to ambient AQI changes without atmospheric dispersion modeling.<br/>"
            "• Health recommendations are general informational guidance and not medical diagnoses.",
            styles["Normal"],
        )
    )

    doc.build(story)
    return buf.getvalue()
