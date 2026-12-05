import streamlit as st
from modules.statistics import compute_quality_score, numeric_summary


def render():
    st.title("Exploratory Data Analysis (EDA)")
    df = st.session_state.get("active_df")
    if df is None:
        return
    q = compute_quality_score(df)
    cols = st.columns(4)
    cols[0].metric("Total Records", f"{len(df):,}")
    cols[1].metric("Columns", df.shape[1])
    cols[2].metric("Missing Cells", q["missing_cells"])
    cols[3].metric("Quality Score", f"{q['overall']}/100")
    st.subheader("Numerical Summary")
    st.dataframe(numeric_summary(df), use_container_width=True)
