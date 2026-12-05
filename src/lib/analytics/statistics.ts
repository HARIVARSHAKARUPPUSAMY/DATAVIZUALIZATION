import { ColumnKind, ColumnProfile, DataQualityBreakdown, DataRow } from './types';

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function extractNumericValues(rows: DataRow[], col: string): number[] {
  const vals: number[] = [];
  for (const row of rows) {
    const v = row[col];
    if (typeof v === 'number' && Number.isFinite(v)) {
      vals.push(v);
    } else if (v !== null && v !== '') {
      const n = Number(String(v).replace(/,/g, ''));
      if (Number.isFinite(n)) vals.push(n);
    }
  }
  return vals;
}

export function computeNumericStats(values: number[]) {
  const n = values.length;
  if (n === 0) {
    return {
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      q1: 0,
      q3: 0,
      iqr: 0,
      lowerFence: 0,
      upperFence: 0,
      outlierCount: 0,
      skewness: 0,
    };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  let sqDiffSum = 0;
  let cubeDiffSum = 0;
  let outlierCount = 0;

  for (const v of sorted) {
    const d = v - mean;
    sqDiffSum += d * d;
    cubeDiffSum += d * d * d;
    if (iqr > 0 && (v < lowerFence || v > upperFence)) {
      outlierCount++;
    }
  }

  const variance = n > 1 ? sqDiffSum / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const skewness = stdDev > 0 && n > 2 ? (cubeDiffSum / n) / Math.pow(stdDev, 3) : 0;

  return {
    min,
    max,
    mean,
    median,
    stdDev,
    q1,
    q3,
    iqr,
    lowerFence,
    upperFence,
    outlierCount,
    skewness,
  };
}

export function buildColumnProfiles(
  columns: string[],
  rows: DataRow[],
  kinds: Record<string, ColumnKind>
): ColumnProfile[] {
  const totalRows = rows.length;

  return columns.map((col) => {
    const kind = kinds[col] ?? 'categorical';
    let missingCount = 0;
    let invalidNumericCount = 0;
    const uniqueSet = new Set<string>();
    const samples: string[] = [];
    const freqMap = new Map<string, number>();
    const numericVals: number[] = [];

    for (const row of rows) {
      const val = row[col];
      if (val === null || val === '') {
        missingCount++;
        continue;
      }

      const strVal = String(val);
      uniqueSet.add(strVal);
      if (samples.length < 4 && !samples.includes(strVal)) {
        samples.push(strVal);
      }

      if (kind === 'numeric') {
        if (typeof val === 'number' && Number.isFinite(val)) {
          numericVals.push(val);
        } else {
          const parsed = Number(strVal.replace(/,/g, ''));
          if (Number.isFinite(parsed)) {
            numericVals.push(parsed);
          } else {
            invalidNumericCount++;
          }
        }
      } else {
        freqMap.set(strVal, (freqMap.get(strVal) ?? 0) + 1);
      }
    }

    const nonNullCount = totalRows - missingCount;
    const missingPct = totalRows > 0 ? (missingCount / totalRows) * 100 : 0;

    if (kind === 'numeric') {
      const stats = computeNumericStats(numericVals);
      return {
        name: col,
        kind,
        nonNullCount,
        missingCount,
        missingPct,
        uniqueCount: uniqueSet.size,
        invalidNumericCount,
        sampleValues: samples,
        ...stats,
      };
    }

    const topValues = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([value, count]) => ({
        value,
        count,
        pct: nonNullCount > 0 ? (count / nonNullCount) * 100 : 0,
      }));

    return {
      name: col,
      kind,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount: uniqueSet.size,
      invalidNumericCount,
      sampleValues: samples,
      topValues,
    };
  });
}

export function computeQualityScore(
  rowCount: number,
  colCount: number,
  profiles: ColumnProfile[],
  duplicateRowCount: number
): DataQualityBreakdown {
  const totalCells = Math.max(1, rowCount * colCount);
  const totalMissing = profiles.reduce((acc, p) => acc + p.missingCount, 0);
  const totalInvalid = profiles.reduce((acc, p) => acc + p.invalidNumericCount, 0);

  const missingRatio = totalMissing / totalCells;
  const duplicateRatio = duplicateRowCount / Math.max(1, rowCount);
  const invalidRatio = totalInvalid / totalCells;

  const numericProfiles = profiles.filter((p) => p.kind === 'numeric' && p.nonNullCount > 0);
  const avgOutlierRatio =
    numericProfiles.length > 0
      ? numericProfiles.reduce((acc, p) => acc + (p.outlierCount ?? 0) / p.nonNullCount, 0) /
        numericProfiles.length
      : 0;

  // Weighted rubric summing to 100
  const completenessScore = Math.max(0, Math.round((1 - Math.min(1, missingRatio * 3)) * 40 * 10) / 10);
  const uniquenessScore = Math.max(0, Math.round((1 - Math.min(1, duplicateRatio * 4)) * 25 * 10) / 10);
  const consistencyScore = Math.max(0, Math.round((1 - Math.min(1, invalidRatio * 5)) * 20 * 10) / 10);
  const outlierStabilityScore = Math.max(
    0,
    Math.round((1 - Math.min(1, avgOutlierRatio * 2.5)) * 15 * 10) / 10
  );

  const overallScore = Math.min(
    100,
    Math.max(0, Math.round(completenessScore + uniquenessScore + consistencyScore + outlierStabilityScore))
  );

  let grade: DataQualityBreakdown['grade'] = 'Excellent';
  if (overallScore < 65) grade = 'Needs Cleaning';
  else if (overallScore < 80) grade = 'Fair';
  else if (overallScore < 92) grade = 'Good';

  const explanation = [
    `Completeness (${completenessScore}/40): ${totalMissing.toLocaleString()} missing cells out of ${totalCells.toLocaleString()} total (${(missingRatio * 100).toFixed(2)}%).`,
    `Uniqueness (${uniquenessScore}/25): ${duplicateRowCount.toLocaleString()} duplicate records across ${rowCount.toLocaleString()} rows (${(duplicateRatio * 100).toFixed(2)}%).`,
    `Type Consistency (${consistencyScore}/20): ${totalInvalid.toLocaleString()} invalid non-numeric entries in numerical fields.`,
    `Outlier Stability (${outlierStabilityScore}/15): Average IQR outlier rate of ${(avgOutlierRatio * 100).toFixed(2)}% across ${numericProfiles.length} numerical columns.`,
  ];

  return {
    overallScore,
    completenessScore,
    uniquenessScore,
    consistencyScore,
    outlierStabilityScore,
    grade,
    explanation,
  };
}
