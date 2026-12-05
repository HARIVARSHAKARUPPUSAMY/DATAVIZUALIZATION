import streamlit as st
from modules.sales_analysis import compute_sales_kpis


def render():
    st.title("Advanced Customer & Sales Analytics")
    df = st.session_state.get("active_df")
    if df is None:
        return
    excl = st.checkbox("Exclude cancelled invoices & negative returns", value=True)
    kpis = compute_sales_kpis(df, exclude_cancelled=excl)
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Total Revenue", f"${kpis['total_revenue']:,.2f}")
    c2.metric("Transactions", f"{kpis['total_transactions']:,}")
    c3.metric("Avg Order Value", f"${kpis['average_order_value']:,.2f}")
    c4.metric("Unique Customers", f"{kpis['total_customers']:,}")
