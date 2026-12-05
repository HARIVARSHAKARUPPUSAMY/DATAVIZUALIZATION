import streamlit as st
from modules.data_loader import load_demo_retail, load_demo_tips, load_uploaded_csv


def render():
    st.title("Dataset Upload")
    col1, col2 = st.columns(2)
    with col1:
        if st.button("Load Online Retail Demo"):
            df, name = load_demo_retail()
            st.session_state["raw_df"] = df
            st.session_state["active_df"] = df.copy()
            st.session_state["dataset_name"] = name
    with col2:
        if st.button("Load Seaborn Tips Demo"):
            df, name = load_demo_tips()
            st.session_state["raw_df"] = df
            st.session_state["active_df"] = df.copy()
            st.session_state["dataset_name"] = name

    uploaded = st.file_uploader("Upload a CSV dataset (Max 25 MB)", type=["csv"])
    if uploaded is not None:
        try:
            df = load_uploaded_csv(uploaded)
            st.session_state["raw_df"] = df
            st.session_state["active_df"] = df.copy()
            st.session_state["dataset_name"] = uploaded.name
            st.success(f"Loaded {uploaded.name}")
        except Exception as exc:
            st.error(f"Failed to parse CSV: {exc}")

    df = st.session_state.get("active_df")
    if df is not None:
        st.write(f"Rows: {df.shape[0]:,} | Columns: {df.shape[1]} | Missing: {int(df.isna().sum().sum()):,} | Duplicates: {int(df.duplicated().sum()):,}")
        st.dataframe(df.head(5), use_container_width=True)
