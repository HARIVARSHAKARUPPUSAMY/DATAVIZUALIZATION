import pandas as pd
from modules.correlation import correlation_insights
from modules.preprocessing import detect_iqr_outliers


def generate_automated_insights(df: pd.DataFrame) -> list[str]:
    insights = []
    cat_cols = df.select_dtypes(include=["object", "category"]).columns.tolist()
    for col in cat_cols:
        if 2 <= df[col].nunique() <= 40:
            top3 = df[col].value_counts(normalize=True).head(3) * 100
            insights.append(
                f"Top {len(top3)} values in '{col}' account for {top3.sum():.1f}% of all records."
            )
            break

    corr = correlation_insights(df)
    if corr["pairs"]:
        p = corr["pairs"][0]
        insights.append(
            f"Strongest linear relationship: {p['colA']} vs {p['colB']} (r = {p['r']:.3f}). Note: correlation does not imply causation."
        )

    for col in df.select_dtypes(include="number").columns[:3]:
        iqr = detect_iqr_outliers(df[col])
        if iqr["count"] > 0:
            insights.append(
                f"'{col}' contains {iqr['count']} IQR outliers outside [{iqr['lower']:.2f}, {iqr['upper']:.2f}]."
            )
    return insights
