import pandas as pd
import numpy as np


def correlation_insights(df: pd.DataFrame) -> dict:
    num_df = df.select_dtypes(include=[np.number])
    if num_df.shape[1] < 2:
        return {"matrix": pd.DataFrame(), "pairs": []}
    corr = num_df.corr().round(3)
    pairs = []
    cols = corr.columns.tolist()
    for i in range(len(cols)):
        for j in range(i + 1, len(cols)):
            r = float(corr.iloc[i, j])
            if not np.isnan(r):
                pairs.append({"colA": cols[i], "colB": cols[j], "r": r})
    pairs.sort(key=lambda x: abs(x["r"]), reverse=True)
    return {"matrix": corr, "pairs": pairs}
