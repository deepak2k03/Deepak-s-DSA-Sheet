export interface TrendPoint {
  date: string;
  value: number;
}

export const computeNiceAxisTicks = (maxValue: number, segments: number = 6): { maxTick: number; ticks: number[] } => {
  const safeMax = Math.max(0, Number.isFinite(maxValue) ? maxValue : 0);
  if (safeMax === 0) {
    return { maxTick: 100, ticks: [0, 20, 40, 60, 80, 100] };
  }

  const rawStep = safeMax / Math.max(1, segments - 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;

  let niceStepNormalized = 10;
  if (normalized <= 1) niceStepNormalized = 1;
  else if (normalized <= 2) niceStepNormalized = 2;
  else if (normalized <= 2.5) niceStepNormalized = 2.5;
  else if (normalized <= 5) niceStepNormalized = 5;

  const step = Math.max(1, Math.ceil(niceStepNormalized * magnitude));
  const stepCount = Math.max(3, Math.ceil(safeMax / step));
  const ticks: number[] = [];
  for (let i = 0; i <= stepCount; i += 1) {
    ticks.push(i * step);
  }
  return {
    maxTick: ticks[ticks.length - 1],
    ticks,
  };
};

export const formatChartDayLabel = (dateStr: string): string => {
  const parts = String(dateStr || '').split('-');
  if (parts.length === 3) {
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  }
  const dt = new Date(dateStr);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return dateStr;
};

export const formatActivityTimestamp = (isoDate?: string | null): string => {
  if (!isoDate) return '—';
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const buildSparklinePaths = (
  points: TrendPoint[],
  width: number = 96,
  height: number = 34
): { linePath: string; areaPath: string } => {
  const series = points && points.length >= 2
    ? points.map((p) => (Number.isFinite(p.value) ? p.value : 0))
    : [0, 0, 0, 0, 0, 0, 0];

  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min;
  const padY = 4;
  const innerH = Math.max(4, height - padY * 2);

  const coords = series.map((val, idx) => {
    const x = series.length === 1 ? width / 2 : (idx / (series.length - 1)) * width;
    const norm = span === 0 ? 0.45 : (val - min) / span;
    const y = padY + (1 - norm) * innerH;
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `${linePath} L ${last.x} ${height} L ${first.x} ${height} Z`;

  return { linePath, areaPath };
};
