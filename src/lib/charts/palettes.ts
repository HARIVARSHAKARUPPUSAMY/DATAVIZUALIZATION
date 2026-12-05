import { PaletteId } from '../analytics/types';

export interface PaletteSpec {
  id: PaletteId;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  series: string[];
}

export const CHART_PALETTES: Record<PaletteId, PaletteSpec> = {
  ocean: {
    id: 'ocean',
    name: 'Deep Navy & Blue',
    primary: '#1E40AF',
    secondary: '#0EA5E9',
    accent: '#0F172A',
    series: ['#1E40AF', '#0284C7', '#0EA5E9', '#6366F1', '#38BDF8', '#1D4ED8', '#334155'],
  },
  cyan: {
    id: 'cyan',
    name: 'Cyan & Cobalt',
    primary: '#0891B2',
    secondary: '#2563EB',
    accent: '#0F172A',
    series: ['#0891B2', '#2563EB', '#06B6D4', '#3B82F6', '#0E7490', '#4F46E5', '#1E293B'],
  },
  violet: {
    id: 'violet',
    name: 'Violet & Indigo',
    primary: '#6D28D9',
    secondary: '#2563EB',
    accent: '#06B6D4',
    series: ['#6D28D9', '#4F46E5', '#8B5CF6', '#2563EB', '#0891B2', '#7C3AED', '#312E81'],
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald & Slate',
    primary: '#059669',
    secondary: '#0284C7',
    accent: '#0F172A',
    series: ['#059669', '#0284C7', '#10B981', '#2563EB', '#0D9488', '#334155', '#6366F1'],
  },
  amber: {
    id: 'amber',
    name: 'Amber & Navy',
    primary: '#D97706',
    secondary: '#1E3A8A',
    accent: '#0891B2',
    series: ['#D97706', '#1E3A8A', '#0891B2', '#6D28D9', '#F59E0B', '#2563EB', '#475569'],
  },
};

export function interpolateHeatmapColor(r: number): { bg: string; text: string } {
  // Diverging scale: Negative = Rose/Crimson, 0 = Crisp Slate White, Positive = Cobalt Navy
  const clamped = Math.max(-1, Math.min(1, r));
  if (clamped >= 0) {
    const t = clamped;
    const red = Math.round(248 - t * (248 - 30));
    const green = Math.round(250 - t * (250 - 64));
    const blue = Math.round(252 - t * (252 - 175));
    return {
      bg: `rgb(${red}, ${green}, ${blue})`,
      text: t > 0.52 ? '#FFFFFF' : '#0F172A',
    };
  }
  const t = Math.abs(clamped);
  const red = Math.round(248 - t * (248 - 190));
  const green = Math.round(250 - t * (250 - 18));
  const blue = Math.round(252 - t * (252 - 60));
  return {
    bg: `rgb(${red}, ${green}, ${blue})`,
    text: t > 0.45 ? '#FFFFFF' : '#0F172A',
  };
}
