from fpdf import FPDF
from pathlib import Path


def build_pdf_report(title: str, lines: list[str], chart_paths: list[Path], out_path: Path) -> Path:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, title, ln=True)
    pdf.set_font("Helvetica", size=11)
    for line in lines:
        pdf.multi_cell(0, 7, line)
    for cp in chart_paths:
        if cp.exists():
            pdf.add_page()
            pdf.image(str(cp), x=10, w=185)
    pdf.output(str(out_path))
    return out_path
