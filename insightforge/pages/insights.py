import streamlit as st
from modules.insight_engine import generate_automated_insights


def render():
    st.title("Insight Intelligence")
    df = st.session_state.get("active_df")
    if df is None:
        return
    for item in generate_automated_insights(df):
        st.info(item)
