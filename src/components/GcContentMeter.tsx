import type { GcContentStats } from '../biology.ts';

interface GcContentMeterProps {
  stats: GcContentStats;
}

export function GcContentMeter({ stats }: GcContentMeterProps) {
  const stabilityGlyph =
    stats.stabilityLabel === 'High GC'
      ? '▲'
      : stats.stabilityLabel === 'Low GC'
        ? '▼'
        : '●';

  const stabilityTone =
    stats.stabilityLabel === 'High GC'
      ? 'text-indigo-800 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-800'
      : stats.stabilityLabel === 'Low GC'
        ? 'text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800'
        : 'text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800';

  const gcWidth = Math.max(0, Math.min(100, stats.gcPercent));

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            GC Content Meter
          </span>
          <span className="font-mono text-base font-bold text-sky-800 dark:text-sky-300 tabular-nums">
            {stats.gcPercent.toFixed(1)}% GC
          </span>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            / {stats.atPercent.toFixed(1)}% AT
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border ${stabilityTone}`}
        >
          <span aria-hidden="true">{stabilityGlyph}</span>
          <span>{stats.stabilityLabel}</span>
        </span>
      </div>

      {/* Visual segmented GC vs AT gauge with 40%–60% reference zone markers */}
      <div className="space-y-1">
        <div
          className="relative h-3.5 w-full rounded-full bg-amber-200/90 dark:bg-amber-900/50 overflow-hidden border border-slate-300/80 dark:border-slate-700"
          role="meter"
          aria-label="GC content percentage"
          aria-valuenow={Math.round(stats.gcPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${stats.gcPercent.toFixed(1)}% GC (${stats.stabilityLabel})`}
        >
          <div
            className="h-full bg-sky-600 dark:bg-sky-500 transition-[width] duration-300 ease-out"
            style={{ width: `${gcWidth}%` }}
          />
          {/* Balanced 40% and 60% tick lines */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[40%] w-px bg-slate-900/35 dark:bg-white/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[60%] w-px bg-slate-900/35 dark:bg-white/40"
          />
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          <span>0%</span>
          <span>40%–60% balanced</span>
          <span>100%</span>
        </div>
      </div>

      {/* 3-stat biophysical breakdown */}
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2.5 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Base Pairs
          </dt>
          <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {stats.gcCount} G/C · {stats.atCount} A/T
          </dd>
        </div>

        <div className="rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2.5 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Duplex H-Bonds
          </dt>
          <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {stats.totalHydrogenBonds}{' '}
            <span className="text-[11px] font-sans font-normal text-slate-500 dark:text-slate-400">
              total
            </span>
          </dd>
        </div>

        <div className="rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2.5 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Est. Melting Temp (Tm)
          </dt>
          <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {stats.estimatedTmC.toFixed(1)} °C
          </dd>
        </div>
      </dl>

      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
        {stats.bondNote} ({stats.tmFormulaLabel}.)
      </p>
    </div>
  );
}
