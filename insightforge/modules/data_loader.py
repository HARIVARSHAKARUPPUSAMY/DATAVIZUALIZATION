import pandas as pd
import seaborn as sns
from config import SAMPLE_DATASET_PATH


def add_derived_revenue(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    if "Quantity" in out.columns and "UnitPrice" in out.columns and "Revenue" not in out.columns:
        out["Quantity"] = pd.to_numeric(out["Quantity"], errors="coerce")
        out["UnitPrice"] = pd.to_numeric(out["UnitPrice"], errors="coerce")
        out["Revenue"] = (out["Quantity"] * out["UnitPrice"]).round(2)
    return out


def load_demo_retail():
    df = pd.read_csv(SAMPLE_DATASET_PATH)
    df = add_derived_revenue(df)
    return df, "online_retail.csv"


def load_demo_tips():
    df = sns.load_dataset("tips")
    return df, "seaborn_tips.csv"


def load_uploaded_csv(uploaded_file) -> pd.DataFrame:
    df = pd.read_csv(uploaded_file)
    if df.empty or len(df.columns) == 0:
        raise ValueError("Uploaded CSV dataset is empty or lacks headers.")
    return add_derived_revenue(df)
