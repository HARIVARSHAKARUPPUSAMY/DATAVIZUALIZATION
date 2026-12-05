import streamlit as st
import numpy as np
from modules.chart_generator import make_boxplot, make_heatmap, make_histogram, make_scatter


def render():
    st.title("Consolidated Analytics Dashboard (2x2)")
    df = st.session_state.get("active_df")
    if df is None:
        return
    num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if len(num_cols) < 2:
        st.warning("Need at least two numeric columns.")
        return
    r1c1, r1c2 = st.columns(2)
    with r1c1:
        st.pyplot(make_histogram(df, num_cols[0]))
    with r1c2:
        st.pyplot(make_boxplot(df, num_cols[0]))
    r2c1, r2c2 = st.columns(2)
    with r2c1:
        st.pyplot(make_scatter(df, num_cols[0], num_cols[1]))
    with r2c2:
        st.pyplot(make_heatmap(df))
