import streamlit as st
import numpy as np
from modules.chart_generator import make_bar_chart, make_boxplot, make_heatmap, make_histogram, make_scatter


def render():
    st.title("Data Visualization Studio")
    df = st.session_state.get("active_df")
    if df is None:
        return
    num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    cat_cols = df.select_dtypes(exclude=[np.number]).columns.tolist()

    chart_type = st.selectbox("Chart Type", ["Histogram", "Bar Chart", "Scatter Plot", "Box Plot", "Correlation Heatmap"])
    if chart_type == "Histogram" and num_cols:
        col = st.selectbox("Numeric Column", num_cols)
        bins = st.slider("Bins", 5, 40, 20)
        st.pyplot(make_histogram(df, col, bins))
    elif chart_type == "Bar Chart" and cat_cols:
        cat = st.selectbox("Category Column", cat_cols)
        val = st.selectbox("Value Column", ["None"] + num_cols)
        st.pyplot(make_bar_chart(df, cat, None if val == "None" else val))
    elif chart_type == "Scatter Plot" and len(num_cols) >= 2:
        x_col = st.selectbox("X Column", num_cols, index=0)
        y_col = st.selectbox("Y Column", num_cols, index=1)
        st.pyplot(make_scatter(df, x_col, y_col))
    elif chart_type == "Box Plot" and num_cols:
        y_col = st.selectbox("Numeric Column", num_cols)
        x_col = st.selectbox("Group By", ["None"] + cat_cols)
        st.pyplot(make_boxplot(df, y_col, None if x_col == "None" else x_col))
    elif chart_type == "Correlation Heatmap":
        st.pyplot(make_heatmap(df))
