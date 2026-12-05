import streamlit as st
from modules.preprocessing import clean_dataframe


def render():
    st.title("Data Cleaning & Preprocessing")
    raw_df = st.session_state.get("raw_df")
    if raw_df is None:
        st.warning("Upload a dataset first.")
        return

    remove_dupes = st.checkbox("Remove duplicate rows", value=True)
    exclude_cancelled = st.checkbox("Exclude cancelled invoices & negative quantities", value=True)
    missing_strat = st.selectbox("Missing value handling", ["median_mode", "mean_mode", "drop", "keep"])
    iqr_strat = st.selectbox("IQR outlier handling", ["keep", "cap", "remove"])

    if st.button("Preview & Apply Cleaning"):
        cleaned, log = clean_dataframe(raw_df, remove_dupes, missing_strat, exclude_cancelled, iqr_strat)
        st.session_state["active_df"] = cleaned
        st.session_state["cleaning_log"] = log
        for entry in log:
            st.write(f"- {entry}")
        st.dataframe(cleaned.head(10), use_container_width=True)
        st.download_button("Download Cleaned CSV", cleaned.to_csv(index=False), "cleaned_dataset.csv", "text/csv")
