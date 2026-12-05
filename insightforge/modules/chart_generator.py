import matplotlib.pyplot as plt
import seaborn as sns
import pandas as pd
import numpy as np


def make_histogram(df: pd.DataFrame, col: str, bins: int = 20, palette: str = "Blues_d"):
    fig, ax = plt.subplots(figsize=(8, 4.6), dpi=150)
    vals = pd.to_numeric(df[col], errors="coerce").dropna()
    sns.histplot(vals, bins=bins, kde=True, ax=ax, color="#1E40AF")
    ax.axvline(vals.mean(), color="#DC2626", linestyle="--", linewidth=1.8, label=f"Mean: {vals.mean():.2f}")
    ax.axvline(vals.median(), color="#059669", linestyle=":", linewidth=1.8, label=f"Median: {vals.median():.2f}")
    ax.set_title(f"Distribution of {col}", fontsize=13, fontweight="bold")
    ax.set_xlabel(col)
    ax.set_ylabel("Frequency (Records)")
    ax.legend()
    plt.tight_layout()
    return fig


def make_bar_chart(df: pd.DataFrame, cat_col: str, val_col: str | None = None, top_n: int = 10):
    fig, ax = plt.subplots(figsize=(8, 4.6), dpi=150)
    if val_col and val_col in df.columns:
        agg = df.groupby(cat_col)[val_col].sum().sort_values(ascending=False).head(top_n)
        ylabel = f"Total {val_col}"
    else:
        agg = df[cat_col].value_counts().head(top_n)
        ylabel = "Record Count"
    sns.barplot(x=agg.index.astype(str), y=agg.values, ax=ax, palette="viridis")
    ax.set_title(f"Top {top_n} {cat_col} Categories", fontsize=13, fontweight="bold")
    ax.set_xlabel(cat_col)
    ax.set_ylabel(ylabel)
    plt.xticks(rotation=30, ha="right")
    plt.tight_layout()
    return fig


def make_scatter(df: pd.DataFrame, x_col: str, y_col: str, hue_col: str | None = None):
    fig, ax = plt.subplots(figsize=(8, 4.6), dpi=150)
    sns.scatterplot(data=df, x=x_col, y=y_col, hue=hue_col, alpha=0.65, ax=ax)
    sns.regplot(data=df, x=x_col, y=y_col, scatter=False, color="#DC2626", ax=ax)
    ax.set_title(f"{y_col} vs {x_col}", fontsize=13, fontweight="bold")
    ax.set_xlabel(x_col)
    ax.set_ylabel(y_col)
    plt.tight_layout()
    return fig


def make_boxplot(df: pd.DataFrame, num_col: str, cat_col: str | None = None):
    fig, ax = plt.subplots(figsize=(8, 4.6), dpi=150)
    if cat_col:
        top_cats = df[cat_col].value_counts().head(8).index
        sub = df[df[cat_col].isin(top_cats)]
        sns.boxplot(data=sub, x=cat_col, y=num_col, ax=ax, palette="Set2")
        plt.xticks(rotation=25, ha="right")
    else:
        sns.boxplot(y=df[num_col], ax=ax, color="#0284C7")
    ax.set_title(f"Outlier & Quartile Profile of {num_col}", fontsize=13, fontweight="bold")
    plt.tight_layout()
    return fig


def make_heatmap(df: pd.DataFrame):
    num_df = df.select_dtypes(include=[np.number])
    corr = num_df.corr()
    fig, ax = plt.subplots(figsize=(8, 5.2), dpi=150)
    sns.heatmap(corr, annot=True, fmt=".2f", cmap="coolwarm", center=0, ax=ax)
    ax.set_title("Pearson Correlation Heatmap", fontsize=13, fontweight="bold")
    plt.tight_layout()
    return fig
