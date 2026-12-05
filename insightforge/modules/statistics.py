import pandas as pd
import numpy as np


def compute_quality_score(df: pd.DataFrame) -> dict:
    rows, cols = df.shape
    total_cells = max(1, rows * cols)
    missing = int(df.isna().sum().sum())
    dupes = int(df.duplicated().sum())
    completeness = max(0.0, (1.0 - min(1.0, (missing / total_cells) * 3)) * 40.0)
    uniqueness = max(0.0, (1.0 - min(1.0, (dupes / max(1, rows)) * 4)) * 25.0)
    consistency = 20.0
    stability = 15.0
    score = round(min(100.0, completeness + uniqueness + consistency + stability), 1)
    return {
        "overall": score,
        "missing_cells": missing,
        "duplicates": dupes,
        "completeness": round(completeness, 1),
        "uniqueness": round(uniqueness, 1),
    }


def numeric_summary(df: pd.DataFrame) -> pd.DataFrame:
    num_df = df.select_dtypes(include=[np.number])
    if num_df.empty:
        return pd.DataFrame()
    summary = pd.DataFrame({
        "count": num_df.count(),
        "unique": num_df.nunique(),
        "min": num_df.min(),
        "mean": num_df.mean(),
        "median": num_df.median(),
        "max": num_df.max(),
        "std": num_df.std(),
    }).round(2)
    return summary
