# InsightForge – Smart Data Visualization & Analytics Platform

InsightForge converts raw CSV datasets into statistical profiles, interactive visualizations, automated insights, and executive PDF/PNG reports.

## Running the Live Web Application (Node.js + React + Express)
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

## Running the Python Streamlit Suite
```bash
cd insightforge
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
streamlit run app.py
```

## Features Included
1. **Landing Page** with dataset launch actions and live preview
2. **Dataset Upload** (CSV drag-and-drop up to 25 MB + UCI Online Retail & Seaborn Tips demos)
3. **Non-Destructive Data Cleaning** (duplicates, missing values, cancelled invoices, IQR outliers)
4. **Exploratory Data Analysis (EDA)** with KPI strip and transparent 100-point Data Quality Score
5. **Data Visualization Studio** (Histogram, Bar, Scatter, Box, Correlation Heatmap, Line, Count, Violin, Pair, Distribution)
6. **Insight Intelligence** (automated statistical findings with correlation vs. causation safeguards)
7. **Advanced Customer & Sales Analytics** (invoice-level AOV, regional share, product rankings, seasonality)
8. **Consolidated 2×2 Analytics Dashboard** exportable at 150+ DPI PNG
9. **Data Storytelling & Export Center** (PDF reports, PNG charts, cleaned CSVs)
10. **About InsightForge** project documentation
