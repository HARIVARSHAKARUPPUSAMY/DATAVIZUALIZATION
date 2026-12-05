import pandas as pd


def compute_sales_kpis(df: pd.DataFrame, exclude_cancelled: bool = True) -> dict:
    work = df.copy()
    if "Quantity" in work.columns and "UnitPrice" in work.columns and "Revenue" not in work.columns:
        work["Revenue"] = work["Quantity"] * work["UnitPrice"]
    if exclude_cancelled and "InvoiceNo" in work.columns:
        work = work[~work["InvoiceNo"].astype(str).str.upper().str.startswith("C")]
    if exclude_cancelled and "Quantity" in work.columns:
        work = work[work["Quantity"] > 0]

    total_rev = float(work["Revenue"].sum()) if "Revenue" in work.columns else 0.0
    total_tx = int(work["InvoiceNo"].nunique()) if "InvoiceNo" in work.columns else len(work)
    aov = total_rev / total_tx if total_tx > 0 else 0.0
    total_cust = int(work["CustomerID"].dropna().nunique()) if "CustomerID" in work.columns else 0
    return {
        "total_revenue": round(total_rev, 2),
        "total_transactions": total_tx,
        "average_order_value": round(aov, 2),
        "total_customers": total_cust,
    }
