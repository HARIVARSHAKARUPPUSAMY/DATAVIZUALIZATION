import pandas as pd
import numpy as np


def detect_iqr_outliers(series: pd.Series) -> dict:
    clean = pd.to_numeric(series, errors="coerce").dropna()
    if clean.empty:
        return {"q1": 0, "q3": 0, "iqr": 0, "lower": 0, "upper": 0, "count": 0}
    q1 = float(clean.quantile(0.25))
    q3 = float(clean.quantile(0.75))
    iqr = q3 - q1
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    count = int(((clean < lower) | (clean > upper)).sum()) if iqr > 0 else 0
    return {"q1": q1, "q3": q3, "iqr": iqr, "lower": lower, "upper": upper, "count": count}


def clean_dataframe(
    df: pd.DataFrame,
    remove_duplicates: bool = True,
    missing_strategy: str = "median_mode",
    exclude_cancelled: bool = True,
    iqr_strategy: str = "keep",
) -> tuple[pd.DataFrame, list[str]]:
    out = df.copy()
    log = []

    if exclude_cancelled and "InvoiceNo" in out.columns and "Quantity" in out.columns:
        before = len(out)
        mask = (~out["InvoiceNo"].astype(str).str.upper().str.startswith("C")) & (
            pd.to_numeric(out["Quantity"], errors="coerce").fillna(0) > 0
        )
        out = out[mask]
        removed = before - len(out)
        if removed:
            log.append(f"Excluded {removed} cancelled invoices and negative return quantities.")

    if remove_duplicates:
        before = len(out)
        out = out.drop_duplicates()
        removed = before - len(out)
        if removed:
            log.append(f"Removed {removed} exact duplicate rows.")

    if missing_strategy == "drop":
        before = len(out)
        out = out.dropna()
        log.append(f"Dropped {before - len(out)} rows containing missing values.")
    elif missing_strategy in ("mean_mode", "median_mode"):
        filled = 0
        for col in out.columns:
            na_cnt = int(out[col].isna().sum())
            if na_cnt == 0:
                continue
            if pd.api.types.is_numeric_dtype(out[col]):
                val = out[col].mean() if missing_strategy == "mean_mode" else out[col].median()
                out[col] = out[col].fillna(round(float(val), 2))
            else:
                mode_vals = out[col].mode()
                out[col] = out[col].fillna(mode_vals.iloc[0] if not mode_vals.empty else "Unknown")
            filled += na_cnt
        if filled:
            log.append(f"Imputed {filled} missing cells using {missing_strategy}.")

    if iqr_strategy == "cap":
        for col in out.select_dtypes(include=[np.number]).columns:
            info = detect_iqr_outliers(out[col])
            if info["iqr"] > 0:
                out[col] = out[col].clip(lower=info["lower"], upper=info["upper"])
        log.append("Winsorized numeric columns to 1.5×IQR fences.")
    elif iqr_strategy == "remove":
        before = len(out)
        for col in out.select_dtypes(include=[np.number]).columns:
            info = detect_iqr_outliers(out[col])
            if info["iqr"] > 0:
                out = out[(out[col] >= info["lower"]) & (out[col] <= info["upper"])]
        log.append(f"Removed {before - len(out)} rows exceeding 1.5×IQR fences.")

    if "Quantity" in out.columns and "UnitPrice" in out.columns:
        out["Revenue"] = (out["Quantity"] * out["UnitPrice"]).round(2)

    return out.reset_index(drop=True), log
