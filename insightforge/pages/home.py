import streamlit as st
from modules.data_loader import load_demo_retail


def render():
    st.title("Turn Raw Data Into Powerful Insights")
    st.subheader(
        "Explore your data, discover hidden patterns and transform complex information into meaningful visual stories."
    )
    c1, c2, c3 = st.columns(3)
    with c1:
        if st.button("Explore Demo Dataset", use_container_width=True):
            df, name = load_demo_retail()
            st.session_state["raw_df"] = df
            st.session_state["active_df"] = df.copy()
            st.session_state["dataset_name"] = name
            st.success(f"Loaded {name} ({len(df):,} rows)")
    with c2:
        st.info("Select 'Dataset Upload' in the sidebar to upload a CSV file.")
    with c3:
        st.info("Select 'Analytics Dashboard' in the sidebar for the 2x2 overview.")

    df = st.session_state.get("active_df")
    if df is not None:
        st.dataframe(df.head(5), use_container_width=True)
