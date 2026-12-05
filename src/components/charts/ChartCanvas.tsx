import React, { useMemo, useState } from 'react';
import { computeKDE, computeLinearRegression, computeCorrelationMatrix } from '../../lib/analytics/correlation';
import { computeNumericStats, extractNumericValues, quantile } from '../../lib/analytics/statistics';
import { ChartConfig, DatasetState } from '../../lib/analytics/types';
import { CHART_PALETTES, interpolateHeatmapColor } from '../../lib/charts/palettes';

interface ChartCanvasProps {
  dataset: DatasetState;
  config: ChartConfig;
  svgRef?: React.Ref<SVGSVGElement>;
  compact?: boolean;
  onTakeawayComputed?: (text: string) => void;
}

function fmtNum(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2);
}

function truncLabel(s: string, max = 16): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export const ChartCanvas: React.FC<ChartCanvasProps> = ({
  dataset,
  config,
  svgRef,
  compact = false,
}) => {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const palette = CHART_PALETTES[config.palette] ?? CHART_PALETTES.ocean;

  const width = config.aspectWidth || 860;
  const height = config.aspectHeight || 480;

  const pad = compact
    ? { top: 52, right: 26, bottom: 56, left: 68 }
    : { top: 62, right: 34, bottom: 72, left: 78 };

  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const chartData = useMemo(() => {
    const { chartType, xCol, yCol, colorCol, bins, topN, sortOrder, aggregation } = config;

    if (chartType === 'histogram' || chartType === 'distribution') {
      const vals = extractNumericValues(dataset.rows, xCol);
      if (vals.length === 0) return { kind: 'empty' as const, reason: `No numeric values found in '${xCol}'.` };
      const stats = computeNumericStats(vals);
      const min = stats.min;
      const max = stats.max === stats.min ? stats.min + 1 : stats.max;
      const numBins = Math.max(5, Math.min(40, bins || 16));
      const binWidth = (max - min) / numBins;
      const counts = Array(numBins).fill(0);
      for (const v of vals) {
        const idx = Math.min(numBins - 1, Math.max(0, Math.floor((v - min) / binWidth)));
        counts[idx]++;
      }
      const maxCount = Math.max(...counts, 1);
      const kde = chartType === 'distribution' ? computeKDE(vals, 52) : [];
      return {
        kind: 'histogram' as const,
        bins: counts.map((c, i) => ({
          x0: min + i * binWidth,
          x1: min + (i + 1) * binWidth,
          count: c,
        })),
        min,
        max,
        maxCount,
        stats,
        kde,
        isDistribution: chartType === 'distribution',
      };
    }

    if (chartType === 'bar' || chartType === 'countplot') {
      if (!xCol) return { kind: 'empty' as const, reason: 'Select a categorical column.' };
      const groups = new Map<string, number[]>();
      for (const row of dataset.rows) {
        const cat = row[xCol] === null || row[xCol] === '' ? 'Missing' : String(row[xCol]);
        if (!groups.has(cat)) groups.set(cat, []);
        if (chartType === 'countplot' || aggregation === 'count' || !yCol) {
          groups.get(cat)!.push(1);
        } else {
          const v = row[yCol];
          if (typeof v === 'number' && Number.isFinite(v)) groups.get(cat)!.push(v);
        }
      }

      let items = Array.from(groups.entries()).map(([label, arr]) => {
        let value = arr.length;
        if (chartType === 'bar' && aggregation !== 'count' && yCol && arr.length > 0) {
          if (aggregation === 'sum') value = arr.reduce((a, b) => a + b, 0);
          else if (aggregation === 'mean') value = arr.reduce((a, b) => a + b, 0) / arr.length;
          else if (aggregation === 'median') {
            const s = [...arr].sort((a, b) => a - b);
            value = quantile(s, 0.5);
          }
        }
        return { label, value, count: arr.length };
      });

      if (sortOrder === 'desc') items.sort((a, b) => b.value - a.value);
      else if (sortOrder === 'asc') items.sort((a, b) => a.value - b.value);
      else items.sort((a, b) => a.label.localeCompare(b.label));

      items = items.slice(0, Math.max(3, Math.min(20, topN || 10)));
      if (items.length === 0) return { kind: 'empty' as const, reason: 'No category records available.' };

      const maxVal = Math.max(...items.map((d) => d.value), 1);
      const minVal = Math.min(0, ...items.map((d) => d.value)); // Enforce 0 baseline for honest bars!
      return { kind: 'bar' as const, items, maxVal, minVal };
    }

    if (chartType === 'scatter') {
      if (!xCol || !yCol) return { kind: 'empty' as const, reason: 'Select numeric X and Y columns.' };
      const points: { x: number; y: number; group: string }[] = [];
      for (const row of dataset.rows) {
        const xv = row[xCol];
        const yv = row[yCol];
        if (typeof xv === 'number' && Number.isFinite(xv) && typeof yv === 'number' && Number.isFinite(yv)) {
          const grp = colorCol && row[colorCol] ? String(row[colorCol]) : 'All';
          points.push({ x: xv, y: yv, group: grp });
        }
      }
      if (points.length < 2) return { kind: 'empty' as const, reason: 'Need at least 2 paired numeric rows.' };

      // Subsample cleanly above 900 points while keeping bounds exact
      const step = points.length > 900 ? Math.ceil(points.length / 900) : 1;
      const displayPoints = step > 1 ? points.filter((_, i) => i % step === 0) : points;

      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const xMin = Math.min(...xs);
      const xMax = Math.max(...xs) === xMin ? xMin + 1 : Math.max(...xs);
      const yMin = Math.min(...ys);
      const yMax = Math.max(...ys) === yMin ? yMin + 1 : Math.max(...ys);

      const regression = computeLinearRegression(xs, ys);
      const topGroups = Array.from(
        points.reduce((m, p) => m.set(p.group, (m.get(p.group) ?? 0) + 1), new Map<string, number>())
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([g]) => g);

      return {
        kind: 'scatter' as const,
        points: displayPoints,
        xMin,
        xMax,
        yMin,
        yMax,
        regression,
        groups: topGroups,
      };
    }

    if (chartType === 'box' || chartType === 'violin') {
      const targetNum = yCol || xCol;
      if (!targetNum) return { kind: 'empty' as const, reason: 'Select a numeric column.' };

      const groupMap = new Map<string, number[]>();
      const useGroup = Boolean(xCol && xCol !== targetNum);

      for (const row of dataset.rows) {
        const val = row[targetNum];
        if (typeof val !== 'number' || !Number.isFinite(val)) continue;
        const g = useGroup ? String(row[xCol] ?? 'Unspecified') : targetNum;
        if (!groupMap.has(g)) groupMap.set(g, []);
        groupMap.get(g)!.push(val);
      }

      const entries = Array.from(groupMap.entries())
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, 8)
        .map(([label, vals]) => {
          const sorted = [...vals].sort((a, b) => a - b);
          const q1 = quantile(sorted, 0.25);
          const median = quantile(sorted, 0.5);
          const q3 = quantile(sorted, 0.75);
          const iqr = q3 - q1;
          const lowFence = q1 - 1.5 * iqr;
          const highFence = q3 + 1.5 * iqr;
          const inliers = sorted.filter((v) => v >= lowFence && v <= highFence);
          const whiskerLow = inliers.length > 0 ? inliers[0] : sorted[0];
          const whiskerHigh = inliers.length > 0 ? inliers[inliers.length - 1] : sorted[sorted.length - 1];
          const outliers = sorted.filter((v) => v < lowFence || v > highFence).slice(0, 25);
          const kde = chartType === 'violin' ? computeKDE(sorted, 34) : [];
          return {
            label,
            count: sorted.length,
            q1,
            median,
            q3,
            whiskerLow,
            whiskerHigh,
            outliers,
            min: sorted[0],
            max: sorted[sorted.length - 1],
            kde,
          };
        });

      if (entries.length === 0) return { kind: 'empty' as const, reason: `No numeric values in '${targetNum}'.` };
      const globalMin = Math.min(...entries.map((e) => e.min));
      const globalMax = Math.max(...entries.map((e) => e.max));
      return {
        kind: 'boxviolin' as const,
        isViolin: chartType === 'violin',
        entries,
        yMin: globalMin,
        yMax: globalMax === globalMin ? globalMin + 1 : globalMax,
      };
    }

    if (chartType === 'heatmap') {
      const corr = computeCorrelationMatrix(dataset, 8);
      if (corr.columns.length < 2) {
        return { kind: 'empty' as const, reason: 'Need at least 2 numerical columns for a correlation heatmap.' };
      }
      return { kind: 'heatmap' as const, corr };
    }

    if (chartType === 'line') {
      if (!xCol || !yCol) return { kind: 'empty' as const, reason: 'Select X (Date/Category) and Y (Numeric) columns.' };
      const aggMap = new Map<string, number[]>();
      const xProfile = dataset.profiles.find((p) => p.name === xCol);
      const isDate = xProfile?.kind === 'datetime';

      for (const row of dataset.rows) {
        const xv = row[xCol];
        const yv = row[yCol];
        if (xv === null || typeof yv !== 'number' || !Number.isFinite(yv)) continue;
        let bucket = String(xv);
        if (isDate) {
          const d = new Date(String(xv));
          if (!Number.isNaN(d.getTime())) {
            bucket = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          }
        }
        if (!aggMap.has(bucket)) aggMap.set(bucket, []);
        aggMap.get(bucket)!.push(yv);
      }

      const points = Array.from(aggMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(0, 36)
        .map(([label, arr]) => ({
          label,
          value:
            aggregation === 'mean'
              ? arr.reduce((a, b) => a + b, 0) / arr.length
              : arr.reduce((a, b) => a + b, 0),
        }));

      if (points.length < 2) return { kind: 'empty' as const, reason: 'Need at least 2 time/ordered points.' };
      const yMin = Math.min(0, ...points.map((p) => p.value));
      const yMax = Math.max(...points.map((p) => p.value), 1);
      return { kind: 'line' as const, points, yMin, yMax };
    }

    if (chartType === 'pairplot') {
      const numCols = dataset.profiles.filter((p) => p.kind === 'numeric' && (p.stdDev ?? 0) > 0).slice(0, 4).map((p) => p.name);
      if (numCols.length < 2) {
        return { kind: 'empty' as const, reason: 'Pair Plot requires at least 2 numerical columns.' };
      }
      const step = dataset.rows.length > 260 ? Math.ceil(dataset.rows.length / 260) : 1;
      const sampleRows = dataset.rows.filter((_, idx) => idx % step === 0);
      return { kind: 'pairplot' as const, numCols, sampleRows };
    }

    return { kind: 'empty' as const, reason: 'Unsupported chart configuration.' };
  }, [dataset, config]);

  return (
    <div className="relative w-full select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto bg-white rounded-lg"
        role="img"
        aria-label={config.title}
        onMouseLeave={() => setTooltip(null)}
      >
        {/* Background */}
        <rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />

        {/* Title */}
        <text
          x={pad.left}
          y={compact ? 26 : 30}
          fill="#0F172A"
          fontSize={compact ? 15 : 17}
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        >
          {config.title}
        </text>
        <text
          x={pad.left}
          y={compact ? 42 : 48}
          fill="#64748B"
          fontSize={11}
          fontFamily="DM Sans, system-ui, sans-serif"
        >
          {`${dataset.name} · ${dataset.rows.length.toLocaleString()} records`}
        </text>

        {chartData.kind === 'empty' && (
          <text
            x={width / 2}
            y={height / 2}
            textAnchor="middle"
            fill="#64748B"
            fontSize={13}
            fontFamily="DM Sans, system-ui, sans-serif"
          >
            {chartData.reason}
          </text>
        )}

        {/* HISTOGRAM & DISTRIBUTION */}
        {chartData.kind === 'histogram' && (() => {
          const { bins: binList, min, max, maxCount, stats, kde, isDistribution } = chartData;
          const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxCount * t));
          const xToPx = (val: number) => pad.left + ((val - min) / (max - min)) * plotW;
          const yToPx = (cnt: number) => pad.top + plotH - (cnt / maxCount) * plotH;
          const kdeMax = kde.length > 0 ? Math.max(...kde.map((k) => k.y), 1e-9) : 1;

          return (
            <g>
              {yTicks.map((tk, i) => {
                const yPos = yToPx(tk);
                return (
                  <g key={i}>
                    <line x1={pad.left} y1={yPos} x2={pad.left + plotW} y2={yPos} stroke="#E2E8F0" strokeDasharray="3,3" />
                    <text x={pad.left - 8} y={yPos + 4} textAnchor="end" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                      {fmtNum(tk)}
                    </text>
                  </g>
                );
              })}

              {binList.map((b, i) => {
                const bx = xToPx(b.x0);
                const bw = Math.max(1, xToPx(b.x1) - bx - 1.5);
                const by = yToPx(b.count);
                const bh = pad.top + plotH - by;
                return (
                  <rect
                    key={i}
                    x={bx}
                    y={by}
                    width={bw}
                    height={Math.max(0, bh)}
                    fill={palette.primary}
                    fillOpacity={isDistribution ? 0.55 : 0.85}
                    rx={2}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                      if (!rect) return;
                      setTooltip({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                        lines: [`Range: ${fmtNum(b.x0)} – ${fmtNum(b.x1)}`, `Count: ${b.count.toLocaleString()}`],
                      });
                    }}
                  />
                );
              })}

              {/* KDE Overlay */}
              {isDistribution && kde.length > 1 && (
                <path
                  d={kde
                    .map((pt, idx) => {
                      const px = xToPx(pt.x);
                      const py = pad.top + plotH - (pt.y / kdeMax) * plotH * 0.92;
                      return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke={palette.accent}
                  strokeWidth={2.5}
                />
              )}

              {/* Mean & Median Lines */}
              {config.showMeanMedian && (
                <>
                  <line
                    x1={xToPx(stats.mean)}
                    y1={pad.top}
                    x2={xToPx(stats.mean)}
                    y2={pad.top + plotH}
                    stroke="#DC2626"
                    strokeWidth={2}
                    strokeDasharray="5,4"
                  />
                  <line
                    x1={xToPx(stats.median)}
                    y1={pad.top}
                    x2={xToPx(stats.median)}
                    y2={pad.top + plotH}
                    stroke="#059669"
                    strokeWidth={2}
                    strokeDasharray="2,3"
                  />
                  <g transform={`translate(${pad.left + plotW - 190}, ${pad.top + 8})`}>
                    <rect width={182} height={38} rx={4} fill="#F8FAFC" stroke="#E2E8F0" />
                    <line x1={10} y1={13} x2={26} y2={13} stroke="#DC2626" strokeWidth={2} strokeDasharray="4,3" />
                    <text x={32} y={17} fontSize={10} fill="#0F172A" fontFamily="JetBrains Mono, monospace">
                      {`Mean: ${fmtNum(stats.mean)}`}
                    </text>
                    <line x1={10} y1={28} x2={26} y2={28} stroke="#059669" strokeWidth={2} strokeDasharray="2,2" />
                    <text x={32} y={32} fontSize={10} fill="#0F172A" fontFamily="JetBrains Mono, monospace">
                      {`Median: ${fmtNum(stats.median)}`}
                    </text>
                  </g>
                </>
              )}

              {/* X Axis Ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                const v = min + (max - min) * t;
                const xPos = xToPx(v);
                return (
                  <text key={i} x={xPos} y={pad.top + plotH + 18} textAnchor="middle" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                    {fmtNum(v)}
                  </text>
                );
              })}

              {/* Axes & Labels */}
              <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="#94A3B8" />
              <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#94A3B8" />
              <text x={pad.left + plotW / 2} y={height - 14} textAnchor="middle" fontSize={12} fontWeight="600" fill="#1E293B">
                {config.xLabel || config.xCol}
              </text>
              <text
                x={18}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize={12}
                fontWeight="600"
                fill="#1E293B"
                transform={`rotate(-90, 18, ${pad.top + plotH / 2})`}
              >
                {config.yLabel || 'Frequency (Records)'}
              </text>
            </g>
          );
        })()}

        {/* BAR & COUNTPLOT */}
        {chartData.kind === 'bar' && (() => {
          const { items, maxVal, minVal } = chartData;
          const range = Math.max(1e-6, maxVal - minVal);
          const slotW = plotW / items.length;
          const barW = Math.min(54, slotW * 0.68);
          const zeroY = pad.top + plotH - ((0 - minVal) / range) * plotH;
          const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minVal + range * t);

          return (
            <g>
              {yTicks.map((tk, i) => {
                const yPos = pad.top + plotH - ((tk - minVal) / range) * plotH;
                return (
                  <g key={i}>
                    <line x1={pad.left} y1={yPos} x2={pad.left + plotW} y2={yPos} stroke="#E2E8F0" strokeDasharray="3,3" />
                    <text x={pad.left - 8} y={yPos + 4} textAnchor="end" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                      {fmtNum(tk)}
                    </text>
                  </g>
                );
              })}

              {items.map((d, i) => {
                const cx = pad.left + i * slotW + slotW / 2;
                const valY = pad.top + plotH - ((d.value - minVal) / range) * plotH;
                const y = Math.min(valY, zeroY);
                const h = Math.abs(zeroY - valY);
                const fill = palette.series[i % palette.series.length];
                return (
                  <g key={d.label}>
                    <rect
                      x={cx - barW / 2}
                      y={y}
                      width={barW}
                      height={Math.max(2, h)}
                      fill={fill}
                      rx={3}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                        if (!rect) return;
                        setTooltip({
                          x: e.clientX - rect.left,
                          y: e.clientY - rect.top,
                          lines: [d.label, `Value: ${fmtNum(d.value)}`, `Records: ${d.count.toLocaleString()}`],
                        });
                      }}
                    />
                    {items.length <= 12 && (
                      <text
                        x={cx}
                        y={y - 5}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontWeight="600"
                        fill="#334155"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {fmtNum(d.value)}
                      </text>
                    )}
                    <text
                      x={cx}
                      y={pad.top + plotH + 14}
                      textAnchor="end"
                      fontSize={10}
                      fill="#334155"
                      transform={`rotate(-28, ${cx}, ${pad.top + plotH + 14})`}
                    >
                      {truncLabel(d.label, 15)}
                    </text>
                  </g>
                );
              })}

              <line x1={pad.left} y1={zeroY} x2={pad.left + plotW} y2={zeroY} stroke="#64748B" />
              <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#94A3B8" />
              <text x={pad.left + plotW / 2} y={height - 10} textAnchor="middle" fontSize={12} fontWeight="600" fill="#1E293B">
                {config.xLabel || config.xCol}
              </text>
              <text
                x={18}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize={12}
                fontWeight="600"
                fill="#1E293B"
                transform={`rotate(-90, 18, ${pad.top + plotH / 2})`}
              >
                {config.yLabel || (config.chartType === 'countplot' ? 'Record Count' : `${config.aggregation} of ${config.yCol}`)}
              </text>
            </g>
          );
        })()}

        {/* SCATTER PLOT */}
        {chartData.kind === 'scatter' && (() => {
          const { points, xMin, xMax, yMin, yMax, regression, groups } = chartData;
          const xToPx = (v: number) => pad.left + ((v - xMin) / (xMax - xMin)) * plotW;
          const yToPx = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
          const colorFor = (grp: string) => {
            const idx = groups.indexOf(grp);
            return idx >= 0 ? palette.series[idx % palette.series.length] : '#94A3B8';
          };

          const tx1 = xMin;
          const ty1 = regression.slope * tx1 + regression.intercept;
          const tx2 = xMax;
          const ty2 = regression.slope * tx2 + regression.intercept;

          return (
            <g>
              {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                const yv = yMin + (yMax - yMin) * t;
                const xv = xMin + (xMax - xMin) * t;
                return (
                  <g key={i}>
                    <line x1={pad.left} y1={yToPx(yv)} x2={pad.left + plotW} y2={yToPx(yv)} stroke="#E2E8F0" strokeDasharray="3,3" />
                    <text x={pad.left - 8} y={yToPx(yv) + 4} textAnchor="end" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                      {fmtNum(yv)}
                    </text>
                    <text x={xToPx(xv)} y={pad.top + plotH + 18} textAnchor="middle" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                      {fmtNum(xv)}
                    </text>
                  </g>
                );
              })}

              {points.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={xToPx(pt.x)}
                  cy={yToPx(pt.y)}
                  r={4}
                  fill={colorFor(pt.group)}
                  fillOpacity={0.68}
                  stroke="#FFFFFF"
                  strokeWidth={0.6}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                      lines: [
                        `${config.xCol}: ${fmtNum(pt.x)}`,
                        `${config.yCol}: ${fmtNum(pt.y)}`,
                        ...(config.colorCol ? [`${config.colorCol}: ${pt.group}`] : []),
                      ],
                    });
                  }}
                />
              ))}

              {config.showTrendline && (
                <>
                  <line
                    x1={xToPx(tx1)}
                    y1={Math.max(pad.top, Math.min(pad.top + plotH, yToPx(ty1)))}
                    x2={xToPx(tx2)}
                    y2={Math.max(pad.top, Math.min(pad.top + plotH, yToPx(ty2)))}
                    stroke="#DC2626"
                    strokeWidth={2.2}
                    strokeDasharray="6,4"
                  />
                  <rect x={pad.left + 10} y={pad.top + 8} width={175} height={24} rx={4} fill="#F8FAFC" stroke="#E2E8F0" />
                  <text x={pad.left + 18} y={pad.top + 24} fontSize={10} fill="#0F172A" fontFamily="JetBrains Mono, monospace">
                    {`OLS R² = ${regression.r2.toFixed(3)}`}
                  </text>
                </>
              )}

              {/* Group Legend */}
              {config.colorCol && groups.length > 1 && (
                <g transform={`translate(${pad.left + plotW - 140}, ${pad.top + 6})`}>
                  <rect width={134} height={groups.length * 16 + 10} rx={4} fill="#FFFFFF" fillOpacity={0.92} stroke="#E2E8F0" />
                  {groups.map((g, idx) => (
                    <g key={g} transform={`translate(8, ${14 + idx * 16})`}>
                      <circle cx={4} cy={-3} r={4} fill={palette.series[idx % palette.series.length]} />
                      <text x={14} y={0} fontSize={9.5} fill="#334155">
                        {truncLabel(g, 15)}
                      </text>
                    </g>
                  ))}
                </g>
              )}

              <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="#94A3B8" />
              <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#94A3B8" />
              <text x={pad.left + plotW / 2} y={height - 14} textAnchor="middle" fontSize={12} fontWeight="600" fill="#1E293B">
                {config.xLabel || config.xCol}
              </text>
              <text
                x={18}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize={12}
                fontWeight="600"
                fill="#1E293B"
                transform={`rotate(-90, 18, ${pad.top + plotH / 2})`}
              >
                {config.yLabel || config.yCol}
              </text>
            </g>
          );
        })()}

        {/* BOX PLOT & VIOLIN PLOT */}
        {chartData.kind === 'boxviolin' && (() => {
          const { entries, yMin, yMax, isViolin } = chartData;
          const slotW = plotW / entries.length;
          const boxW = Math.min(46, slotW * 0.45);
          const yToPx = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

          return (
            <g>
              {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                const yv = yMin + (yMax - yMin) * t;
                return (
                  <g key={i}>
                    <line x1={pad.left} y1={yToPx(yv)} x2={pad.left + plotW} y2={yToPx(yv)} stroke="#E2E8F0" strokeDasharray="3,3" />
                    <text x={pad.left - 8} y={yToPx(yv) + 4} textAnchor="end" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                      {fmtNum(yv)}
                    </text>
                  </g>
                );
              })}

              {entries.map((entry, idx) => {
                const cx = pad.left + idx * slotW + slotW / 2;
                const fill = palette.series[idx % palette.series.length];
                const yQ1 = yToPx(entry.q1);
                const yQ3 = yToPx(entry.q3);
                const yMed = yToPx(entry.median);
                const yLow = yToPx(entry.whiskerLow);
                const yHigh = yToPx(entry.whiskerHigh);
                const maxKde = entry.kde.length > 0 ? Math.max(...entry.kde.map((k) => k.y), 1e-9) : 1;
                const halfV = Math.min(36, slotW * 0.36);

                return (
                  <g key={entry.label}>
                    {/* Violin Density Shape */}
                    {isViolin && entry.kde.length > 1 && (
                      <path
                        d={[
                          ...entry.kde.map((pt, i) => {
                            const w = (pt.y / maxKde) * halfV;
                            return `${i === 0 ? 'M' : 'L'} ${(cx + w).toFixed(1)} ${yToPx(pt.x).toFixed(1)}`;
                          }),
                          ...[...entry.kde].reverse().map((pt) => {
                            const w = (pt.y / maxKde) * halfV;
                            return `L ${(cx - w).toFixed(1)} ${yToPx(pt.x).toFixed(1)}`;
                          }),
                          'Z',
                        ].join(' ')}
                        fill={fill}
                        fillOpacity={0.28}
                        stroke={fill}
                        strokeWidth={1.5}
                      />
                    )}

                    {/* Whiskers */}
                    <line x1={cx} y1={yHigh} x2={cx} y2={yQ3} stroke="#334155" strokeWidth={1.5} />
                    <line x1={cx} y1={yQ1} x2={cx} y2={yLow} stroke="#334155" strokeWidth={1.5} />
                    <line x1={cx - boxW * 0.35} y1={yHigh} x2={cx + boxW * 0.35} y2={yHigh} stroke="#334155" strokeWidth={1.5} />
                    <line x1={cx - boxW * 0.35} y1={yLow} x2={cx + boxW * 0.35} y2={yLow} stroke="#334155" strokeWidth={1.5} />

                    {/* IQR Box */}
                    <rect
                      x={cx - (isViolin ? 6 : boxW / 2)}
                      y={Math.min(yQ3, yQ1)}
                      width={isViolin ? 12 : boxW}
                      height={Math.max(2, Math.abs(yQ1 - yQ3))}
                      fill={isViolin ? '#0F172A' : fill}
                      fillOpacity={isViolin ? 0.85 : 0.75}
                      stroke="#0F172A"
                      strokeWidth={1}
                      rx={2}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                        if (!rect) return;
                        setTooltip({
                          x: e.clientX - rect.left,
                          y: e.clientY - rect.top,
                          lines: [
                            `${entry.label} (n=${entry.count})`,
                            `Q3: ${fmtNum(entry.q3)} | Median: ${fmtNum(entry.median)}`,
                            `Q1: ${fmtNum(entry.q1)} | Outliers: ${entry.outliers.length}`,
                          ],
                        });
                      }}
                    />

                    {/* Median Line */}
                    <line
                      x1={cx - (isViolin ? 6 : boxW / 2)}
                      y1={yMed}
                      x2={cx + (isViolin ? 6 : boxW / 2)}
                      y2={yMed}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />

                    {/* Outliers */}
                    {!isViolin &&
                      entry.outliers.map((ov, oIdx) => (
                        <circle
                          key={oIdx}
                          cx={cx}
                          cy={yToPx(ov)}
                          r={3}
                          fill="#FFFFFF"
                          stroke="#DC2626"
                          strokeWidth={1.4}
                        />
                      ))}

                    <text x={cx} y={pad.top + plotH + 18} textAnchor="middle" fontSize={10.5} fill="#334155">
                      {truncLabel(entry.label, 14)}
                    </text>
                  </g>
                );
              })}

              <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="#94A3B8" />
              <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#94A3B8" />
              <text x={pad.left + plotW / 2} y={height - 14} textAnchor="middle" fontSize={12} fontWeight="600" fill="#1E293B">
                {config.xLabel || config.xCol || 'Category'}
              </text>
              <text
                x={18}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize={12}
                fontWeight="600"
                fill="#1E293B"
                transform={`rotate(-90, 18, ${pad.top + plotH / 2})`}
              >
                {config.yLabel || config.yCol || config.xCol}
              </text>
            </g>
          );
        })()}

        {/* CORRELATION HEATMAP */}
        {chartData.kind === 'heatmap' && (() => {
          const { columns, matrix } = chartData.corr;
          const n = columns.length;
          const mapLeft = pad.left + 44;
          const mapW = Math.min(plotW - 50, plotH);
          const cellSize = mapW / n;
          const startX = mapLeft + (plotW - 44 - mapW) / 2;
          const startY = pad.top + 6;

          return (
            <g>
              {matrix.map((row, rIdx) =>
                row.map((val, cIdx) => {
                  const { bg, text } = interpolateHeatmapColor(val);
                  const x = startX + cIdx * cellSize;
                  const y = startY + rIdx * cellSize;
                  return (
                    <g key={`${rIdx}-${cIdx}`}>
                      <rect
                        x={x}
                        y={y}
                        width={cellSize - 2}
                        height={cellSize - 2}
                        fill={bg}
                        rx={3}
                        stroke="#E2E8F0"
                        strokeWidth={0.8}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                          if (!rect) return;
                          setTooltip({
                            x: e.clientX - rect.left,
                            y: e.clientY - rect.top,
                            lines: [`${columns[rIdx]} × ${columns[cIdx]}`, `Pearson r = ${val.toFixed(3)}`],
                          });
                        }}
                      />
                      <text
                        x={x + (cellSize - 2) / 2}
                        y={y + (cellSize - 2) / 2 + 4}
                        textAnchor="middle"
                        fontSize={n > 6 ? 9.5 : 11}
                        fontWeight="600"
                        fill={text}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {val.toFixed(2)}
                      </text>
                    </g>
                  );
                })
              )}

              {columns.map((col, idx) => (
                <g key={col}>
                  <text
                    x={startX - 8}
                    y={startY + idx * cellSize + cellSize / 2 + 3}
                    textAnchor="end"
                    fontSize={10.5}
                    fontWeight="600"
                    fill="#1E293B"
                  >
                    {truncLabel(col, 14)}
                  </text>
                  <text
                    x={startX + idx * cellSize + cellSize / 2}
                    y={startY + mapW + 16}
                    textAnchor="end"
                    fontSize={10.5}
                    fontWeight="600"
                    fill="#1E293B"
                    transform={`rotate(-25, ${startX + idx * cellSize + cellSize / 2}, ${startY + mapW + 16})`}
                  >
                    {truncLabel(col, 14)}
                  </text>
                </g>
              ))}
            </g>
          );
        })()}

        {/* LINE CHART */}
        {chartData.kind === 'line' && (() => {
          const { points, yMin, yMax } = chartData;
          const xToPx = (idx: number) =>
            pad.left + (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
          const yToPx = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
          const pathD = points
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xToPx(i).toFixed(1)} ${yToPx(p.value).toFixed(1)}`)
            .join(' ');
          const areaD = `${pathD} L ${xToPx(points.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xToPx(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

          return (
            <g>
              {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                const yv = yMin + (yMax - yMin) * t;
                return (
                  <g key={i}>
                    <line x1={pad.left} y1={yToPx(yv)} x2={pad.left + plotW} y2={yToPx(yv)} stroke="#E2E8F0" strokeDasharray="3,3" />
                    <text x={pad.left - 8} y={yToPx(yv) + 4} textAnchor="end" fontSize={10} fill="#475569" fontFamily="JetBrains Mono, monospace">
                      {fmtNum(yv)}
                    </text>
                  </g>
                );
              })}

              <path d={areaD} fill={palette.primary} fillOpacity={0.12} />
              <path d={pathD} fill="none" stroke={palette.primary} strokeWidth={2.6} />

              {points.map((p, i) => (
                <g key={p.label}>
                  <circle
                    cx={xToPx(i)}
                    cy={yToPx(p.value)}
                    r={4}
                    fill="#FFFFFF"
                    stroke={palette.primary}
                    strokeWidth={2}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                      if (!rect) return;
                      setTooltip({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                        lines: [p.label, `${config.yCol}: ${fmtNum(p.value)}`],
                      });
                    }}
                  />
                  {(points.length <= 12 || i % Math.ceil(points.length / 8) === 0) && (
                    <text
                      x={xToPx(i)}
                      y={pad.top + plotH + 18}
                      textAnchor="middle"
                      fontSize={10}
                      fill="#475569"
                    >
                      {truncLabel(p.label, 10)}
                    </text>
                  )}
                </g>
              ))}

              <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="#94A3B8" />
              <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#94A3B8" />
              <text x={pad.left + plotW / 2} y={height - 14} textAnchor="middle" fontSize={12} fontWeight="600" fill="#1E293B">
                {config.xLabel || config.xCol}
              </text>
              <text
                x={18}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize={12}
                fontWeight="600"
                fill="#1E293B"
                transform={`rotate(-90, 18, ${pad.top + plotH / 2})`}
              >
                {config.yLabel || config.yCol}
              </text>
            </g>
          );
        })()}

        {/* PAIR PLOT MATRIX */}
        {chartData.kind === 'pairplot' && (() => {
          const { numCols, sampleRows } = chartData;
          const k = numCols.length;
          const gap = 10;
          const gridSize = Math.min(plotW - 30, plotH - 12);
          const cellSize = (gridSize - gap * (k - 1)) / k;
          const startX = pad.left + (plotW - gridSize) / 2;
          const startY = pad.top + 4;

          const colStats = numCols.map((c) => {
            const vals = extractNumericValues(sampleRows, c);
            const min = Math.min(...vals);
            const max = Math.max(...vals) === min ? min + 1 : Math.max(...vals);
            return { col: c, min, max };
          });

          return (
            <g>
              {numCols.map((rCol, r) =>
                numCols.map((cCol, c) => {
                  const cx = startX + c * (cellSize + gap);
                  const cy = startY + r * (cellSize + gap);
                  const xInfo = colStats[c];
                  const yInfo = colStats[r];

                  return (
                    <g key={`${r}-${c}`}>
                      <rect x={cx} y={cy} width={cellSize} height={cellSize} fill="#F8FAFC" stroke="#CBD5E1" rx={3} />
                      {r === c ? (
                        (() => {
                          const vals = extractNumericValues(sampleRows, rCol);
                          const bins = Array(8).fill(0);
                          for (const v of vals) {
                            const b = Math.min(7, Math.max(0, Math.floor(((v - xInfo.min) / (xInfo.max - xInfo.min)) * 8)));
                            bins[b]++;
                          }
                          const mx = Math.max(...bins, 1);
                          const bw = (cellSize - 12) / 8;
                          return bins.map((cnt, bi) => {
                            const bh = (cnt / mx) * (cellSize - 20);
                            return (
                              <rect
                                key={bi}
                                x={cx + 6 + bi * bw}
                                y={cy + cellSize - 6 - bh}
                                width={Math.max(1, bw - 1.5)}
                                height={bh}
                                fill={palette.primary}
                                fillOpacity={0.8}
                              />
                            );
                          });
                        })()
                      ) : (
                        sampleRows.map((row, ri) => {
                          const xv = row[cCol];
                          const yv = row[rCol];
                          if (typeof xv !== 'number' || typeof yv !== 'number') return null;
                          const px = cx + 6 + ((xv - xInfo.min) / (xInfo.max - xInfo.min)) * (cellSize - 12);
                          const py = cy + cellSize - 6 - ((yv - yInfo.min) / (yInfo.max - yInfo.min)) * (cellSize - 12);
                          return <circle key={ri} cx={px} cy={py} r={2} fill={palette.secondary} fillOpacity={0.55} />;
                        })
                      )}
                      {r === k - 1 && (
                        <text x={cx + cellSize / 2} y={cy + cellSize + 13} textAnchor="middle" fontSize={9.5} fontWeight="600" fill="#334155">
                          {truncLabel(cCol, 12)}
                        </text>
                      )}
                      {c === 0 && (
                        <text
                          x={cx - 8}
                          y={cy + cellSize / 2}
                          textAnchor="end"
                          fontSize={9.5}
                          fontWeight="600"
                          fill="#334155"
                        >
                          {truncLabel(rCol, 11)}
                        </text>
                      )}
                    </g>
                  );
                })
              )}
            </g>
          );
        })()}
      </svg>

      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 rounded-md bg-slate-900 px-3 py-2 text-xs text-white shadow-lg border border-slate-700"
          style={{
            left: Math.min(tooltip.x + 12, 520),
            top: Math.max(8, tooltip.y - 44),
          }}
        >
          {tooltip.lines.map((line, idx) => (
            <div key={idx} className={idx === 0 ? 'font-semibold text-cyan-300' : 'tabular-nums text-slate-200'}>
              {line}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
