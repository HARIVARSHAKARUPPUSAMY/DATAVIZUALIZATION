import { CorrelationPair, CorrelationResult, DatasetState } from './types';

export function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  return Math.max(-1, Math.min(1, num / denom));
}

export function classifyCorrelationStrength(absR: number): CorrelationPair['strength'] {
  if (absR >= 0.8) return 'Very Strong';
  if (absR >= 0.6) return 'Strong';
  if (absR >= 0.4) return 'Moderate';
  if (absR >= 0.2) return 'Weak';
  return 'Negligible';
}

export function computeCorrelationMatrix(dataset: DatasetState, maxCols = 10): CorrelationResult {
  const numericCols = dataset.profiles
    .filter((p) => p.kind === 'numeric' && (p.stdDev ?? 0) > 0)
    .slice(0, maxCols)
    .map((p) => p.name);

  if (numericCols.length < 2) {
    return {
      columns: numericCols,
      matrix: numericCols.map(() => [1]),
      pairs: [],
      strongestPositive: null,
      strongestNegative: null,
    };
  }

  const n = numericCols.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const pairs: CorrelationPair[] = [];

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      const colA = numericCols[i];
      const colB = numericCols[j];
      const xs: number[] = [];
      const ys: number[] = [];

      for (const row of dataset.rows) {
        const a = row[colA];
        const b = row[colB];
        if (typeof a === 'number' && Number.isFinite(a) && typeof b === 'number' && Number.isFinite(b)) {
          xs.push(a);
          ys.push(b);
        }
      }

      const r = Math.round(pearsonCorrelation(xs, ys) * 1000) / 1000;
      matrix[i][j] = r;
      matrix[j][i] = r;

      const absR = Math.abs(r);
      pairs.push({
        colA,
        colB,
        r,
        absR,
        strength: classifyCorrelationStrength(absR),
        direction: r >= 0 ? 'Positive' : 'Negative',
      });
    }
  }

  const sortedByAbs = [...pairs].sort((a, b) => b.absR - a.absR);
  const positives = pairs.filter((p) => p.r > 0).sort((a, b) => b.r - a.r);
  const negatives = pairs.filter((p) => p.r < 0).sort((a, b) => a.r - b.r);

  return {
    columns: numericCols,
    matrix,
    pairs: sortedByAbs,
    strongestPositive: positives[0] ?? null,
    strongestNegative: negatives[0] ?? null,
  };
}

export function computeLinearRegression(xs: number[], ys: number[]) {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return { slope: 0, intercept: 0, r2: 0 };

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let ssXY = 0;
  let ssXX = 0;
  let ssYY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    ssXY += dx * dy;
    ssXX += dx * dx;
    ssYY += dy * dy;
  }

  if (ssXX === 0) return { slope: 0, intercept: meanY, r2: 0 };
  const slope = ssXY / ssXX;
  const intercept = meanY - slope * meanX;
  const r2 = ssYY === 0 ? 0 : Math.min(1, Math.max(0, (ssXY * ssXY) / (ssXX * ssYY)));
  return { slope, intercept, r2 };
}

export function computeKDE(values: number[], points = 48): { x: number; y: number }[] {
  if (values.length < 2) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) return [{ x: min, y: 1 }];

  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const std = Math.sqrt(sorted.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) || (max - min) / 4;
  // Silverman's rule of thumb
  const bandwidth = Math.max((max - min) / 30, 1.06 * std * Math.pow(n, -0.2));

  const out: { x: number; y: number }[] = [];
  const step = (max - min) / (points - 1);
  const norm = 1 / (n * bandwidth * Math.sqrt(2 * Math.PI));

  // Subsample large datasets for O(n) speed while preserving density shape
  const sampleStep = n > 600 ? Math.ceil(n / 600) : 1;
  const sample = sampleStep > 1 ? sorted.filter((_, idx) => idx % sampleStep === 0) : sorted;
  const scale = n / sample.length;

  for (let i = 0; i < points; i++) {
    const x = min + i * step;
    let sum = 0;
    for (let j = 0; j < sample.length; j++) {
      const u = (x - sample[j]) / bandwidth;
      sum += Math.exp(-0.5 * u * u);
    }
    out.push({ x, y: sum * scale * norm });
  }
  return out;
}
