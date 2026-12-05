from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATASETS_DIR = BASE_DIR / "datasets"
OUTPUT_CHARTS_DIR = BASE_DIR / "outputs" / "charts"
OUTPUT_CHARTS_DIR.mkdir(parents=True, exist_ok=True)

SAMPLE_DATASET_PATH = DATASETS_DIR / "sample_dataset.csv"
MAX_UPLOAD_MB = 25

THEME = {
    "navy": "#0B1120",
    "slate": "#0F172A",
    "blue": "#2563EB",
    "cyan": "#06B6D4",
    "violet": "#7C3AED",
    "white": "#FFFFFF",
}
