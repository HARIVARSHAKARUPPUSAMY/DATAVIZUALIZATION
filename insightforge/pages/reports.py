import streamlit as st
from config import OUTPUT_CHARTS_DIR
from modules.chart_generator import make_heatmap, make_histogram
from modules.insight_engine import generate_automated_insights
from modules.report_generator import build_pdf_report
import numpy as np


def render():
    st.title("Data Storytelling & Reports")
    df = st.session_state.get("active_df")
    if df is None:
        return
    if st.button("Generate PDF Report"):
        num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        charts = []
        if num_cols:
            p1 = OUTPUT_CHARTS_DIR / "hist.png"
            make_histogram(df, num_cols[0]).savefig(p1, dpi=150)
            charts.append(p1)
        if len(num_cols) >= 2:
            p2 = OUTPUT_CHARTS_DIR / "heatmap.png"
            make_heatmap(df).savefig(p2, dpi=150)
            charts.append(p2)
        pdf_path = OUTPUT_CHARTS_DIR / "insightforge_report.pdf"
        build_pdf_report("InsightForge Analytical Report", generate_automated_insights(df), charts, pdf_path)
        with open(pdf_path, "rb") as f:
            st.download_button("Download PDF Report", f.read(), "insightforge_report.pdf", "application/pdf")
