import streamlit as st
from config import THEME
from modules.data_loader import load_demo_retail

st.set_page_config(
    page_title="InsightForge – Smart Data Visualization & Analytics Platform",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)

if "raw_df" not in st.session_state:
    df, name = load_demo_retail()
    st.session_state["raw_df"] = df
    st.session_state["active_df"] = df.copy()
    st.session_state["dataset_name"] = name
    st.session_state["cleaning_log"] = []

with open("assets/style.css", "r", encoding="utf-8") as f:
    st.markdown(f"<style>{f.read()}</style>", unsafe_allow_html=True)

st.sidebar.markdown("## InsightForge")
st.sidebar.caption("Smart Data Visualization & Analytics Platform")

PAGES = [
    "Home",
    "Dataset Upload",
    "Data Cleaning",
    "Exploratory Data Analysis",
    "Visualization Studio",
    "Insight Intelligence",
    "Customer & Sales Analytics",
    "Analytics Dashboard",
    "Reports & Export",
    "About Project",
]

selection = st.sidebar.radio("Navigation", PAGES, index=0)

if selection == "Home":
    from pages import home
    home.render()
elif selection == "Dataset Upload":
    from pages import upload
    upload.render()
elif selection == "Data Cleaning":
    from pages import data_cleaning
    data_cleaning.render()
elif selection == "Exploratory Data Analysis":
    from pages import eda
    eda.render()
elif selection == "Visualization Studio":
    from pages import visualization
    visualization.render()
elif selection == "Insight Intelligence":
    from pages import insights
    insights.render()
elif selection == "Customer & Sales Analytics":
    from pages import sales_analytics
    sales_analytics.render()
elif selection == "Analytics Dashboard":
    from pages import dashboard
    dashboard.render()
elif selection == "Reports & Export":
    from pages import reports
    reports.render()
elif selection == "About Project":
    from pages import about
    about.render()
