import { useMemo, useState } from 'react';
import { Atom } from 'lucide-react';
import {
  TRNA_CLOVERLEAF_REGIONS,
  TRNA_PHE_1EHZ_DOT_BRACKET,
  TRNA_PHE_1EHZ_SEQUENCE,
  computeRna2DLayout,
  foldRnaSecondaryStructure,
  parseDotBracketStructure,
} from '../rnaFolding.ts';

export interface RnaSecondaryStructureViewProps {
  mrna: string;
  startIndex: number;
  stopStartIndex: number | null;
  onInspect3dTrna?: () => void;
}

const BASE_COLORS: Record<string, { fill: string; stroke: string; text: string }> = {
  A: { fill: '#dbeafe', stroke: '#2563eb', text: '#1e3a8a' },
  U: { fill: '#fef3c7', stroke: '#d97706', text: '#78350f' },
  G: { fill: '#d1fae5', stroke: '#059669', text: '#064e3b' },
  C: { fill: '#f3e8ff', stroke: '#7c3aed', text: '#4c1d95' },
};

export function RnaSecondaryStructureView({
  mrna,
  startIndex,
  stopStartIndex,
  onInspect3dTrna,
}: RnaSecondaryStructureViewProps) {
  const [mode, setMode] = useState<'mrna' | 'trna'>('mrna');
  const [selectedBaseIdx, setSelectedBaseIdx] = useState<number | null>(null);
  const [activeTrnaRegionId, setActiveTrnaRegionId] = useState<string>('anticodon');

  const structure = useMemo(() => {
    if (mode === 'trna') {
      return parseDotBracketStructure(
        TRNA_PHE_1EHZ_SEQUENCE,
        TRNA_PHE_1EHZ_DOT_BRACKET,
      );
    }
    return foldRnaSecondaryStructure(mrna);
  }, [mode, mrna]);

  const nodes = useMemo(() => computeRna2DLayout(structure), [structure]);

  const bounds = useMemo(() => {
    if (nodes.length === 0) {
      return { minX: -50, minY: -50, width: 100, height: 100 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const node of nodes) {
      if (node.x < minX) minX = node.x;
      if (node.x > maxX) maxX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.y > maxY) maxY = node.y;
    }
    const pad = 34;
    return {
      minX: minX - pad,
      minY: minY - pad,
      width: Math.max(160, maxX - minX + pad * 2),
      height: Math.max(140, maxY - minY + pad * 2),
    };
  }, [nodes]);

  const activeTrnaRegion =
    TRNA_CLOVERLEAF_REGIONS.find((r) => r.id === activeTrnaRegionId) ??
    TRNA_CLOVERLEAF_REGIONS[3];

  const isIndexInActiveTrnaRegion = (idx0: number): boolean => {
    if (mode !== 'trna') return false;
    const pos1 = idx0 + 1;
    if (activeTrnaRegion.id === 'acceptor') {
      return (pos1 >= 1 && pos1 <= 7) || (pos1 >= 66 && pos1 <= 72);
    }
    return (
      pos1 >= activeTrnaRegion.range1Based[0] &&
      pos1 <= activeTrnaRegion.range1Based[1]
    );
  };

  const selectedNode =
    selectedBaseIdx !== null && nodes[selectedBaseIdx] ? nodes[selectedBaseIdx] : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            2D RNA Secondary-Structure Folding (Hairpins &amp; tRNA Cloverleaf)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Single-stranded RNA folds back on itself via intramolecular A–U, G–C, and G–U wobble
            base pairing—bridging 1D sequence letters to 3D structure.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0"
          role="group"
          aria-label="RNA 2D folding mode"
        >
          <button
            type="button"
            onClick={() => {
              setMode('mrna');
              setSelectedBaseIdx(null);
            }}
            aria-pressed={mode === 'mrna'}
            className={`min-h-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
              mode === 'mrna'
                ? 'bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Fold current mRNA
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('trna');
              setSelectedBaseIdx(null);
            }}
            aria-pressed={mode === 'trna'}
            className={`min-h-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
              mode === 'trna'
                ? 'bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            tRNA Cloverleaf (1EHZ)
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Base pairs formed
          </dt>
          <dd className="text-base font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50 mt-0.5">
            {structure.pairs.length} bp
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {structure.pairedBaseCount} / {structure.sequence.length} nt paired
          </p>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Pair breakdown
          </dt>
          <dd className="text-sm font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50 mt-0.5">
            {structure.gcPairCount} G–C · {structure.auPairCount} A–U
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {structure.guWobbleCount} G–U wobble pairs
          </p>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Est. fold stability
          </dt>
          <dd className="text-base font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-300 mt-0.5">
            {structure.estimatedDeltaGKcal.toFixed(1)} kcal/mol
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Simplified pairing estimate
          </p>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Unpaired loops
          </dt>
          <dd className="text-base font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50 mt-0.5">
            {structure.unpairedBaseCount} nt
          </dd>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Exposed for ribosomes/proteins
          </p>
        </div>
      </dl>

      {/* Main 2-column layout: Interactive 2D SVG canvas + Inspector/Region Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3 flex flex-col justify-between">
          <svg
            viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
            className="w-full h-[280px] sm:h-[340px]"
            role="img"
            aria-label={
              mode === 'trna'
                ? '2D cloverleaf secondary structure of yeast phenylalanine tRNA'
                : '2D folded secondary structure of current mRNA strand'
            }
          >
            {/* Phosphodiester backbone connecting consecutive bases */}
            {nodes.length > 1 && (
              <polyline
                fill="none"
                stroke="#94a3b8"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={nodes.map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`).join(' ')}
              />
            )}

            {/* Hydrogen-bond base-pair rungs */}
            {structure.pairs.map((p) => {
              const a = nodes[p.i];
              const b = nodes[p.j];
              if (!a || !b) return null;
              const stroke =
                p.pairType === 'GC'
                  ? '#059669'
                  : p.pairType === 'AU'
                    ? '#0284c7'
                    : '#d97706';
              return (
                <line
                  key={`${p.i}-${p.j}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={stroke}
                  strokeWidth={p.pairType === 'GC' ? 3 : 2}
                  strokeDasharray={p.pairType === 'GU' ? '3 2.5' : undefined}
                  opacity={0.85}
                />
              );
            })}

            {/* Interactive nucleotide nodes */}
            {nodes.map((node) => {
              const colors = BASE_COLORS[node.base] ?? BASE_COLORS.A;
              const isStart =
                mode === 'mrna' &&
                startIndex >= 0 &&
                node.index >= startIndex &&
                node.index < startIndex + 3;
              const isStop =
                mode === 'mrna' &&
                stopStartIndex !== null &&
                node.index >= stopStartIndex &&
                node.index < stopStartIndex + 3;
              const isTrnaHighlight = isIndexInActiveTrnaRegion(node.index);
              const isSelected =
                selectedBaseIdx === node.index ||
                (selectedNode !== null && selectedNode.partner === node.index);

              const r = mode === 'trna' ? 7.8 : 9.5;
              const ringStroke = isSelected
                ? '#0f172a'
                : isStart
                  ? '#059669'
                  : isStop
                    ? '#dc2626'
                    : isTrnaHighlight
                      ? activeTrnaRegion.color
                      : colors.stroke;

              return (
                <g
                  key={node.index}
                  onClick={() => setSelectedBaseIdx(node.index)}
                  className="cursor-pointer"
                >
                  {/* Generous invisible hit area for effortless tapping on 360px touchscreens */}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={16}
                    fill="transparent"
                  />
                  {(isStart || isStop || isTrnaHighlight || isSelected) && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={r + 3.2}
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth={isSelected ? 2.4 : 1.8}
                      opacity={0.9}
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={r}
                    fill={colors.fill}
                    stroke={colors.stroke}
                    strokeWidth="1.5"
                  />
                  <text
                    x={node.x}
                    y={node.y + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={mode === 'trna' ? '8' : '9.5'}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={colors.text}
                  >
                    {node.base}
                  </text>
                  {node.index === 0 && (
                    <text
                      x={node.x}
                      y={node.y - r - 7}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#0284c7"
                    >
                      5′
                    </text>
                  )}
                  {node.index === nodes.length - 1 && (
                    <text
                      x={node.x}
                      y={node.y + r + 11}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#0284c7"
                    >
                      3′
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                <strong className="text-emerald-700 dark:text-emerald-400">Green bar</strong> = G–C (3 H-bonds)
              </span>
              <span>
                <strong className="text-sky-700 dark:text-sky-400">Blue bar</strong> = A–U (2 H-bonds)
              </span>
              <span>
                <strong className="text-amber-700 dark:text-amber-400">Dashed</strong> = G–U wobble
              </span>
            </div>
            <span>Tap any base to inspect pairing</span>
          </div>
        </div>

        {/* Right 4-column Inspector / Cloverleaf Guide */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-3">
          {selectedNode && (
            <div className="rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 p-3 text-xs space-y-1">
              <div className="font-semibold text-sky-950 dark:text-sky-100">
                Base #{selectedNode.index + 1}: {selectedNode.base}
              </div>
              <p className="text-sky-900 dark:text-sky-200">
                {selectedNode.partner !== null
                  ? `Paired with base #${selectedNode.partner + 1} (${structure.sequence[selectedNode.partner]}) inside a helical stem.`
                  : 'Unpaired inside a single-stranded loop or overhang.'}
              </p>
            </div>
          )}

          {mode === 'trna' ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Tap a tRNA cloverleaf arm to highlight:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TRNA_CLOVERLEAF_REGIONS.map((region) => {
                  const isActive = region.id === activeTrnaRegion.id;
                  return (
                    <button
                      key={region.id}
                      type="button"
                      onClick={() => setActiveTrnaRegionId(region.id)}
                      aria-pressed={isActive}
                      className={`min-h-[44px] min-w-[44px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        isActive
                          ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {region.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                {activeTrnaRegion.summary}
              </p>
              {onInspect3dTrna && (
                <button
                  type="button"
                  onClick={onInspect3dTrna}
                  className="inline-flex items-center justify-center gap-1.5 w-full min-h-[44px] px-3 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compare with 3D L-shaped tRNA (1EHZ)</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Why mRNA folding matters in cells
                </div>
                <p className="leading-relaxed">
                  Real mRNA rarely stays straight like a ruler. Tight hairpins near the{' '}
                  <strong className="font-semibold text-emerald-800 dark:text-emerald-300">
                    AUG start codon
                  </strong>{' '}
                  can slow down ribosome binding, while stem-loops elsewhere help protect mRNA from
                  degradation—one reason biotech mRNA vaccines carefully optimize codon choices.
                </p>
              </div>
              {structure.pairs.length === 0 && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg p-2.5">
                  This short strand has too few complementary bases to form a stable hairpin. Try a
                  longer gene like Beta-globin or switch to the 76-nt tRNA Cloverleaf!
                </p>
              )}
            </div>
          )}

          {/* Dot-Bracket Notation (ViennaRNA standard) */}
          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              ViennaRNA dot-bracket notation
            </div>
            <div className="font-mono text-[11px] leading-relaxed break-all text-slate-900 dark:text-slate-100 tabular-nums">
              <div>{structure.sequence}</div>
              <div className="text-sky-700 dark:text-sky-400 font-bold">
                {structure.dotBracket}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
