import type { PurinePyrimidineStats } from '../biology.ts';

interface PurinePyrimidineChartProps {
  stats: PurinePyrimidineStats;
}

export function PurinePyrimidineChart({ stats }: PurinePyrimidineChartProps) {
  const {
    aCount,
    gCount,
    cCount,
    tCount,
    purineCount,
    pyrimidineCount,
    purinePercent,
    pyrimidinePercent,
    baseIsPurine,
    purineWindowProfile,
  } = stats;

  // Build crisp SVG sparkline coordinates (viewBox 220 x 44)
  const width = 220;
  const height = 44;
  const padX = 6;
  const padY = 6;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const pointCount = purineWindowProfile.length;
  const coords = purineWindowProfile.map((val, idx) => {
    const x =
      pointCount <= 1
        ? padX + plotW / 2
        : padX + (idx / (pointCount - 1)) * plotW;
    const y = padY + plotH - (val / 100) * plotH;
    return { x, y, isPurine: baseIsPurine[idx] };
  });

  const linePoints = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x.toFixed(1)},${(padY + plotH).toFixed(1)} ` +
        coords.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)},${(padY + plotH).toFixed(1)} Z`
      : '';
  const midY = padY + plotH / 2;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-slate-800">
            Purines (A+G) vs. Pyrimidines (C+T):
          </span>
          <span className="font-mono font-bold text-indigo-800 tabular-nums">
            {purinePercent.toFixed(1)}%
          </span>
          <span className="text-slate-400">/</span>
          <span className="font-mono font-bold text-rose-700 tabular-nums">
            {pyrimidinePercent.toFixed(1)}%
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-600 tabular-nums">
          {purineCount} Pu · {pyrimidineCount} Py
        </span>
      </div>

      {/* Stacked Purine vs. Pyrimidine composition bar */}
      <div
        className="h-2 w-full rounded-full bg-rose-200 overflow-hidden flex"
        role="meter"
        aria-label="Purine versus pyrimidine composition"
        aria-valuenow={Math.round(purinePercent)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-indigo-600 transition-[width] duration-300 ease-out"
          style={{ width: `${purinePercent}%` }}
        />
        <div
          className="h-full bg-rose-500 transition-[width] duration-300 ease-out"
          style={{ width: `${pyrimidinePercent}%` }}
        />
      </div>

      {/* Inline 5'->3' Composition Sparkline + Base Breakdown */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-0.5">
        <div className="flex-1 min-w-0 rounded-md bg-white border border-slate-200/90 px-2 py-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-0.5">
            <span>5&prime; local purine %</span>
            <span>50% line</span>
            <span>3&prime;</span>
          </div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-11 overflow-visible"
            role="img"
            aria-label={`Sparkline of local purine percentage along the strand: ${purinePercent.toFixed(1)}% purines and ${pyrimidinePercent.toFixed(1)}% pyrimidines`}
          >
            {/* 50% balance reference line */}
            <line
              x1={padX}
              y1={midY}
              x2={width - padX}
              y2={midY}
              stroke="#cbd5e1"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {areaPath && (
              <path d={areaPath} fill="#6366f1" fillOpacity="0.14" />
            )}
            {coords.length >= 2 && (
              <polyline
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={linePoints}
              />
            )}
            {coords.length <= 45 &&
              coords.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={coords.length <= 20 ? 2.4 : 1.7}
                  fill={pt.isPurine ? '#4338ca' : '#e11d48'}
                />
              ))}
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums shrink-0">
          <span className="inline-flex items-center gap-1 text-indigo-900 font-semibold">
            <span className="w-2 h-2 rounded-full bg-indigo-600" aria-hidden="true" />
            A:{aCount} G:{gCount}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-900 font-semibold">
            <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
            C:{cCount} T:{tCount}
          </span>
          <span className="text-[10px] font-sans text-slate-500 col-span-2">
            2-ring purines vs. 1-ring pyrimidines
          </span>
        </div>
      </div>

      <p className="text-[11px] text-slate-600">
        Single-strand coding ratios vary, while paired double-stranded DNA stays 50/50
        purines to pyrimidines (Chargaff&apos;s rule).
      </p>
    </div>
  );
}
