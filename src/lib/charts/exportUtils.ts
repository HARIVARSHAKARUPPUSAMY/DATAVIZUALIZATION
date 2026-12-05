import { jsPDF } from 'jspdf';
import { CleaningSummary, CorrelationResult, DatasetState, InsightItem } from '../analytics/types';

export async function svgElementToPngDataUrl(
  svgEl: SVGSVGElement,
  scale = 2.5
): Promise<{ dataUrl: string; width: number; height: number }> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const viewBox = svgEl.getAttribute('viewBox')?.split(' ').map(Number);
  const width = viewBox && viewBox[2] ? viewBox[2] : svgEl.clientWidth || 800;
  const height = viewBox && viewBox[3] ? viewBox[3] : svgEl.clientHeight || 500;

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const svgString = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (e) => reject(e);
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadSvgAsPng(svgEl: SVGSVGElement, filename: string, scale = 2.5) {
  const { dataUrl } = await svgElementToPngDataUrl(svgEl, scale);
  triggerDownload(dataUrl, filename.endsWith('.png') ? filename : `${filename}.png`);
}

export async function exportDashboardCompositePng(
  svgElements: SVGSVGElement[],
  title: string,
  filename = 'insightforge_dashboard_150dpi.png'
) {
  if (svgElements.length === 0) return;
  // 2x2 grid at 2400 x 1550 px (>150 DPI print/presentation grade)
  const cellW = 1140;
  const cellH = 680;
  const pad = 48;
  const headerH = 96;
  const totalW = pad * 3 + cellW * 2;
  const totalH = headerH + pad * 3 + cellH * 2;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, totalW, totalH);

  // Header strip
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, totalW, headerH);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, pad, 56);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('InsightForge Analytics Dashboard · High-Resolution Export', totalW - 520, 54);

  for (let idx = 0; idx < Math.min(4, svgElements.length); idx++) {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = pad + col * (cellW + pad);
    const y = headerH + pad + row * (cellH + pad);

    const { dataUrl } = await svgElementToPngDataUrl(svgElements[idx], 1.6);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = dataUrl;
    });

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, cellW, cellH);
    ctx.strokeRect(x, y, cellW, cellH);
    ctx.drawImage(img, x + 12, y + 12, cellW - 24, cellH - 24);
  }

  triggerDownload(canvas.toDataURL('image/png'), filename);
}

export function downloadCsvFile(csvText: string, filename: string) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename.endsWith('.csv') ? filename : `${filename}.csv`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerDownload(href: string, filename: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function generateAnalyticalPdfReport(params: {
  dataset: DatasetState;
  cleaningSummary: CleaningSummary | null;
  correlation: CorrelationResult;
  insights: InsightItem[];
  chartImages: { title: string; takeaway: string; dataUrl: string }[];
  conclusionText: string;
}) {
  const { dataset, cleaningSummary, correlation, insights, chartImages, conclusionText } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = 20;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 18) {
      doc.addPage();
      y = 20;
    }
  };

  // Cover Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 42, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('InsightForge Analytical Report', margin, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(`Dataset: ${dataset.name}`, margin, 26);
  doc.text(`Generated: ${new Date().toLocaleDateString()} · Quality Score: ${dataset.quality.overallScore}/100 (${dataset.quality.grade})`, margin, 33);

  y = 52;
  doc.setTextColor(15, 23, 42);

  // 1. Dataset Overview
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Dataset Dimensions & Profile', margin, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const numCols = dataset.profiles.filter((p) => p.kind === 'numeric');
  const catCols = dataset.profiles.filter((p) => p.kind === 'categorical');
  const overviewLines = [
    `Total Records: ${dataset.rows.length.toLocaleString()}   |   Total Columns: ${dataset.columns.length}`,
    `Numerical Columns (${numCols.length}): ${numCols.map((c) => c.name).join(', ') || 'None'}`,
    `Categorical Columns (${catCols.length}): ${catCols.map((c) => c.name).join(', ') || 'None'}`,
    `Missing Cells: ${dataset.totalMissingCells.toLocaleString()}   |   Duplicate Rows: ${dataset.duplicateRowCount.toLocaleString()}`,
  ];
  for (const line of overviewLines) {
    const wrapped = doc.splitTextToSize(line, contentW);
    ensureSpace(wrapped.length * 5 + 2);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 5 + 1;
  }
  y += 4;

  // 2. Data Cleaning Summary
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2. Data Cleaning & Preprocessing Summary', margin, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  if (cleaningSummary && cleaningSummary.operationsApplied.length > 0) {
    for (const op of cleaningSummary.operationsApplied) {
      const wrapped = doc.splitTextToSize(`• ${op}`, contentW);
      ensureSpace(wrapped.length * 5 + 2);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 5 + 1;
    }
  } else {
    doc.text('Original dataset analyzed without destructive modifications.', margin, y);
    y += 6;
  }
  y += 4;

  // 3. Statistical Observations
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('3. Numerical Statistical Summary', margin, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Column', margin, y);
  doc.text('Mean', margin + 45, y);
  doc.text('Median', margin + 70, y);
  doc.text('Std Dev', margin + 95, y);
  doc.text('Min / Max', margin + 122, y);
  doc.text('Outliers', margin + 162, y);
  y += 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, margin + contentW, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  for (const col of numCols.slice(0, 10)) {
    ensureSpace(7);
    doc.text(col.name.slice(0, 22), margin, y);
    doc.text((col.mean ?? 0).toFixed(2), margin + 45, y);
    doc.text((col.median ?? 0).toFixed(2), margin + 70, y);
    doc.text((col.stdDev ?? 0).toFixed(2), margin + 95, y);
    doc.text(`${(col.min ?? 0).toFixed(1)} / ${(col.max ?? 0).toFixed(1)}`, margin + 122, y);
    doc.text(String(col.outlierCount ?? 0), margin + 162, y);
    y += 5.5;
  }
  y += 4;

  // 4. Correlation Findings
  if (correlation.pairs.length > 0) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('4. Correlation Findings', margin, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    for (const pair of correlation.pairs.slice(0, 5)) {
      const line = `• ${pair.colA} vs ${pair.colB}: r = ${pair.r.toFixed(3)} (${pair.strength} ${pair.direction})`;
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 5.5;
    }
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Note: Pearson correlation captures linear association and does not establish causation.', margin, y);
    doc.setTextColor(15, 23, 42);
    y += 8;
  }

  // 5. Automated Insights
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('5. Key Analytical Findings', margin, y);
  y += 7;
  doc.setFontSize(10);
  for (const item of insights.slice(0, 7)) {
    const titleLines = doc.splitTextToSize(`• ${item.title}`, contentW);
    const bodyLines = doc.splitTextToSize(`  ${item.detail}`, contentW);
    ensureSpace((titleLines.length + bodyLines.length) * 4.8 + 4);
    doc.setFont('helvetica', 'bold');
    doc.text(titleLines, margin, y);
    y += titleLines.length * 4.8;
    doc.setFont('helvetica', 'normal');
    doc.text(bodyLines, margin, y);
    y += bodyLines.length * 4.6 + 2.5;
  }

  // 6. Embedded High-Resolution Visualizations
  if (chartImages.length > 0) {
    doc.addPage();
    y = 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('6. Visualizations & Takeaways', margin, y);
    y += 8;

    for (const chart of chartImages) {
      ensureSpace(95);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(chart.title, margin, y);
      y += 4;
      doc.addImage(chart.dataUrl, 'PNG', margin, y, contentW, 76);
      y += 80;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      const takeLines = doc.splitTextToSize(`Takeaway: ${chart.takeaway}`, contentW);
      doc.text(takeLines, margin, y);
      y += takeLines.length * 4.5 + 8;
    }
  }

  // 7. Conclusion
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('7. Executive Conclusion', margin, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const concLines = doc.splitTextToSize(conclusionText, contentW);
  doc.text(concLines, margin, y);

  const safeName = dataset.name.replace(/\.csv$/i, '').replace(/[^a-z0-9_-]/gi, '_');
  doc.save(`InsightForge_Report_${safeName}.pdf`);
}
