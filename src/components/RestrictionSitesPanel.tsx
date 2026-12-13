import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Scissors } from 'lucide-react';
import {
  RESTRICTION_DEMO_DNA,
  RESTRICTION_ENZYMES,
  compareRestrictionSites,
  findRestrictionSites,
  simulateRestrictionDigest,
  type MutationComparison,
  type RestrictionEndType,
  type RestrictionSiteMatch,
} from '../biology.ts';

interface RestrictionSitesPanelProps {
  dna: string;
  template: string;
  activeMutation?: MutationComparison | null;
  onLoadDemo?: (demoDna: string) => void;
}

const END_TYPE_META: Record<
  RestrictionEndType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  '5-overhang': {
    label: "5' sticky overhang",
    shortLabel: "5' sticky",
    badgeClass:
      'bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-700',
  },
  '3-overhang': {
    label: "3' sticky overhang",
    shortLabel: "3' sticky",
    badgeClass:
      'bg-purple-100 dark:bg-purple-950/80 text-purple-900 dark:text-purple-200 border-purple-300 dark:border-purple-700',
  },
  blunt: {
    label: 'Blunt end (flush cut)',
    shortLabel: 'Blunt',
    badgeClass:
      'bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-amber-700',
  },
};

const FRAGMENT_BAR_COLORS = [
  'bg-sky-600 dark:bg-sky-500',
  'bg-emerald-600 dark:bg-emerald-500',
  'bg-indigo-600 dark:bg-indigo-500',
  'bg-amber-600 dark:bg-amber-500',
  'bg-rose-600 dark:bg-rose-500',
  'bg-teal-600 dark:bg-teal-500',
] as const;

export function RestrictionSitesPanel({
  dna,
  template,
  activeMutation = null,
  onLoadDemo,
}: RestrictionSitesPanelProps) {
  const [selectedSiteIdx, setSelectedSiteIdx] = useState(0);
  const [digestScope, setDigestScope] = useState<'selected' | 'all'>('selected');
  const [showEnzymeLibrary, setShowEnzymeLibrary] = useState(false);

  const sites = useMemo(() => findRestrictionSites(dna), [dna]);

  const safeIdx = sites.length > 0 ? Math.min(selectedSiteIdx, sites.length - 1) : -1;
  const activeSite: RestrictionSiteMatch | null =
    safeIdx >= 0 ? sites[safeIdx] : null;

  const digestFragments = useMemo(() => {
    if (sites.length === 0) return [];
    const targetSites =
      digestScope === 'all' ? sites : activeSite ? [activeSite] : [];
    return simulateRestrictionDigest(dna, targetSites);
  }, [dna, sites, digestScope, activeSite]);

  const hitCountByEnzyme = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sites) {
      map.set(s.enzyme.id, (map.get(s.enzyme.id) ?? 0) + 1);
    }
    return map;
  }, [sites]);

  const rflpDiff = useMemo(() => {
    if (!activeMutation || activeMutation.originalDna !== dna) return null;
    const diff = compareRestrictionSites(
      activeMutation.originalDna,
      activeMutation.mutatedDna,
    );
    if (diff.lost.length === 0 && diff.gained.length === 0) return null;
    return diff;
  }, [activeMutation, dna]);

  const isDemoLoaded = dna === RESTRICTION_DEMO_DNA;

  // Build flanking context around the active restriction site for clean duplex cut visualization
  const duplexView = useMemo(() => {
    if (!activeSite) return null;
    const flank = 3;
    const windowStart = Math.max(0, activeSite.startIndex - flank);
    const windowEnd = Math.min(dna.length, activeSite.endIndex + flank);

    const topLeft = dna.slice(windowStart, activeSite.topCutPosition);
    const topRight = dna.slice(activeSite.topCutPosition, windowEnd);
    const bottomLeft = template.slice(windowStart, activeSite.bottomCutPosition);
    const bottomRight = template.slice(activeSite.bottomCutPosition, windowEnd);

    const topLeftStart = activeSite.startIndex - windowStart;
    const topLeftCutLen = activeSite.topCutPosition - activeSite.startIndex;
    const topRightSiteLen = activeSite.endIndex - activeSite.topCutPosition;

    const bottomLeftStart = activeSite.startIndex - windowStart;
    const bottomLeftCutLen = activeSite.bottomCutPosition - activeSite.startIndex;
    const bottomRightSiteLen = activeSite.endIndex - activeSite.bottomCutPosition;

    return {
      hasLeftEllipsis: windowStart > 0,
      hasRightEllipsis: windowEnd < dna.length,
      topFlankLeft: topLeft.slice(0, topLeftStart),
      topSiteLeft: topLeft.slice(topLeftStart, topLeftStart + topLeftCutLen),
      topSiteRight: topRight.slice(0, topRightSiteLen),
      topFlankRight: topRight.slice(topRightSiteLen),
      bottomFlankLeft: bottomLeft.slice(0, bottomLeftStart),
      bottomSiteLeft: bottomLeft.slice(
        bottomLeftStart,
        bottomLeftStart + bottomLeftCutLen,
      ),
      bottomSiteRight: bottomRight.slice(0, bottomRightSiteLen),
      bottomFlankRight: bottomRight.slice(bottomRightSiteLen),
    };
  }, [activeSite, dna, template]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Scissors
              className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0"
              aria-hidden="true"
            />
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Restriction Enzyme Cut Sites
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            {sites.length > 0
              ? `${sites.length} recognition ${sites.length === 1 ? 'site' : 'sites'} matched across ${RESTRICTION_ENZYMES.length} common Type II enzymes`
              : `0 sites matched across ${RESTRICTION_ENZYMES.length} common Type II enzymes`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onLoadDemo && !isDemoLoaded && (
            <button
              type="button"
              onClick={() => onLoadDemo(RESTRICTION_DEMO_DNA)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3.5 text-xs font-semibold text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-700 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              Load cloning site demo
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowEnzymeLibrary((v) => !v)}
            aria-expanded={showEnzymeLibrary}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <span>Enzyme library ({RESTRICTION_ENZYMES.length})</span>
            {showEnzymeLibrary ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Live RFLP Mutation Callout (if an active mutation destroys or creates a site) */}
      {rflpDiff && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-100 space-y-1"
        >
          <p className="font-bold">
            ▲ RFLP change from your active mutation
          </p>
          <p className="leading-relaxed">
            {rflpDiff.lost.length > 0 && (
              <span>
                <strong>Sites destroyed:</strong>{' '}
                {rflpDiff.lost
                  .map(
                    (s) => `${s.enzyme.name} (${s.matchedSequence} at #${s.startPosition1Based})`,
                  )
                  .join(', ')}
                .{' '}
              </span>
            )}
            {rflpDiff.gained.length > 0 && (
              <span>
                <strong>New sites created:</strong>{' '}
                {rflpDiff.gained
                  .map(
                    (s) => `${s.enzyme.name} (${s.matchedSequence} at #${s.startPosition1Based})`,
                  )
                  .join(', ')}
                .
              </span>
            )}
          </p>
        </div>
      )}

      {/* Found Sites Interactive Cut Map + Duplex Cleavage View + Virtual Digest */}
      {sites.length > 0 && activeSite && duplexView ? (
        <div className="space-y-4">
          {/* Linear Cut Map along 5' -> 3' DNA */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              <span>5&prime; (bp 1)</span>
              <span>Linear DNA strand · {dna.length} bp</span>
              <span>3&prime; (bp {dna.length})</span>
            </div>

            <div
              className="relative h-5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden"
              aria-hidden="true"
            >
              {/* Recognition spans */}
              {sites.map((site, idx) => {
                const leftPct = (site.startIndex / dna.length) * 100;
                const widthPct = Math.max(
                  ((site.endIndex - site.startIndex) / dna.length) * 100,
                  2.5,
                );
                const cutPct = (site.topCutPosition / dna.length) * 100;
                const isSelected = idx === safeIdx;
                return (
                  <div key={`${site.enzyme.id}-${site.startIndex}`}>
                    <div
                      className={`absolute top-0 bottom-0 transition-opacity ${
                        isSelected
                          ? 'bg-sky-500/35 dark:bg-sky-400/35 z-10'
                          : 'bg-slate-400/25 dark:bg-slate-500/30'
                      }`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                    <div
                      className={`absolute top-0 bottom-0 w-0.5 ${
                        isSelected
                          ? 'bg-sky-700 dark:bg-sky-300 z-20'
                          : 'bg-slate-500 dark:bg-slate-400 z-10'
                      }`}
                      style={{ left: `${cutPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Interactive enzyme hit selector buttons (>= 44px height, wraps on 360px phones) */}
            <div
              className="flex flex-wrap items-center gap-2 pt-1"
              role="group"
              aria-label="Matched restriction sites"
            >
              {sites.map((site, idx) => {
                const isSelected = idx === safeIdx;
                const meta = END_TYPE_META[site.enzyme.endType];
                return (
                  <button
                    key={`${site.enzyme.id}-${site.startIndex}`}
                    type="button"
                    onClick={() => setSelectedSiteIdx(idx)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-2 min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-lg border text-xs transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-400 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">{site.enzyme.name}</span>
                    <span
                      className={`font-mono tabular-nums ${
                        isSelected
                          ? 'text-slate-300 dark:text-sky-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      bp {site.startPosition1Based} · {meta.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Site Duplex Cleavage Spotlight + Virtual Digest */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Duplex Cut Visualizer */}
            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {activeSite.enzyme.name}{' '}
                    <span className="font-mono font-semibold text-sky-800 dark:text-sky-300">
                      ({activeSite.enzyme.cutNotation})
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                    {activeSite.enzyme.organism}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${
                    END_TYPE_META[activeSite.enzyme.endType].badgeClass
                  }`}
                >
                  {END_TYPE_META[activeSite.enzyme.endType].label}
                </span>
              </div>

              {/* Double-stranded cleavage diagram */}
              <div className="rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2.5 font-mono text-xs sm:text-sm space-y-1.5 overflow-x-auto">
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <span className="text-slate-400 dark:text-slate-500 select-none w-6">
                    5&prime;
                  </span>
                  {duplexView.hasLeftEllipsis && (
                    <span className="text-slate-400 dark:text-slate-500">…</span>
                  )}
                  <span className="text-slate-500 dark:text-slate-400">
                    {duplexView.topFlankLeft}
                  </span>
                  <span className="bg-sky-100 dark:bg-sky-950/80 text-sky-950 dark:text-sky-100 font-bold px-0.5 rounded-l">
                    {duplexView.topSiteLeft}
                  </span>
                  <span
                    className="text-rose-600 dark:text-rose-400 font-bold px-0.5"
                    title={`Top-strand cleavage after base #${activeSite.topCutPosition}`}
                  >
                    ▼
                  </span>
                  <span className="bg-sky-100 dark:bg-sky-950/80 text-sky-950 dark:text-sky-100 font-bold px-0.5 rounded-r">
                    {duplexView.topSiteRight}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {duplexView.topFlankRight}
                  </span>
                  {duplexView.hasRightEllipsis && (
                    <span className="text-slate-400 dark:text-slate-500">…</span>
                  )}
                  <span className="text-slate-400 dark:text-slate-500 select-none ml-1">
                    3&prime;
                  </span>
                </div>

                <div className="flex items-center gap-1 whitespace-nowrap">
                  <span className="text-slate-400 dark:text-slate-500 select-none w-6">
                    3&prime;
                  </span>
                  {duplexView.hasLeftEllipsis && (
                    <span className="text-slate-400 dark:text-slate-500">…</span>
                  )}
                  <span className="text-slate-500 dark:text-slate-400">
                    {duplexView.bottomFlankLeft}
                  </span>
                  <span className="bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 font-bold px-0.5 rounded-l">
                    {duplexView.bottomSiteLeft}
                  </span>
                  <span
                    className="text-rose-600 dark:text-rose-400 font-bold px-0.5"
                    title={`Bottom-strand cleavage after base #${activeSite.bottomCutPosition}`}
                  >
                    ▲
                  </span>
                  <span className="bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 font-bold px-0.5 rounded-r">
                    {duplexView.bottomSiteRight}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {duplexView.bottomFlankRight}
                  </span>
                  {duplexView.hasRightEllipsis && (
                    <span className="text-slate-400 dark:text-slate-500">…</span>
                  )}
                  <span className="text-slate-400 dark:text-slate-500 select-none ml-1">
                    5&prime;
                  </span>
                </div>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 tabular-nums">
                <p>
                  Site <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{activeSite.matchedSequence}</span>{' '}
                  at bp {activeSite.startPosition1Based}–{activeSite.endIndex} · Top strand
                  cleaves after bp {activeSite.topCutPosition}
                  {activeSite.enzyme.overhangLength > 0
                    ? ` (${activeSite.enzyme.overhangLength}-nt sticky overhang)`
                    : ' (flush blunt cut)'}
                  .
                </p>
                {activeSite.enzyme.clinicalNote && (
                  <p className="text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-md px-2.5 py-1.5 leading-relaxed">
                    {activeSite.enzyme.clinicalNote}
                  </p>
                )}
              </div>
            </div>

            {/* Virtual Digest Fragment Preview */}
            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Virtual digest ({digestFragments.length}{' '}
                  {digestFragments.length === 1 ? 'piece' : 'pieces'})
                </h4>

                {sites.length > 1 && (
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800"
                    role="group"
                    aria-label="Digest enzyme scope"
                  >
                    <button
                      type="button"
                      onClick={() => setDigestScope('selected')}
                      aria-pressed={digestScope === 'selected'}
                      className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        digestScope === 'selected'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      Selected only
                    </button>
                    <button
                      type="button"
                      onClick={() => setDigestScope('all')}
                      aria-pressed={digestScope === 'all'}
                      className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        digestScope === 'all'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      All {sites.length} sites
                    </button>
                  </div>
                )}
              </div>

              {/* Proportional linear fragment bar */}
              <div
                className="flex items-center gap-1 h-4 w-full"
                aria-label="Proportional digest fragment lengths"
              >
                {digestFragments.map((frag, idx) => (
                  <div
                    key={frag.index}
                    className={`h-full rounded-sm ${
                      FRAGMENT_BAR_COLORS[idx % FRAGMENT_BAR_COLORS.length]
                    }`}
                    style={{ width: `${(frag.lengthBp / dna.length) * 100}%` }}
                    title={`Fragment ${frag.index}: ${frag.lengthBp} bp`}
                  />
                ))}
              </div>

              {/* Fragment readout list */}
              <ul className="space-y-1.5 text-xs">
                {digestFragments.map((frag, idx) => (
                  <li
                    key={frag.index}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md px-2.5 py-1.5"
                  >
                    <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          FRAGMENT_BAR_COLORS[idx % FRAGMENT_BAR_COLORS.length]
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        Fragment {frag.index}: {frag.lengthBp} bp
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                      bp {frag.startPosition1Based}–{frag.endPosition1Based}
                      {frag.leftEnzyme || frag.rightEnzyme
                        ? ` (${frag.leftEnzyme ?? "5' end"} → ${frag.rightEnzyme ?? "3' end"})`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 py-3.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 space-y-2">
          <p className="leading-relaxed">
            No recognition sites from our {RESTRICTION_ENZYMES.length}-enzyme panel appear
            in this {dna.length}-bp strand. Try typing a classic palindrome like{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              GAATTC
            </span>{' '}
            (EcoRI) or{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              GGATCC
            </span>{' '}
            (BamHI), or load the cloning site demo strand.
          </p>
        </div>
      )}

      {/* Collapsible 16-enzyme recognition table */}
      {showEnzymeLibrary && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Standard Type II palindromic &amp; diagnostic recognition sites scanned in this
            lab (<span className="font-mono">^</span> marks the top-strand cleavage point;{' '}
            <span className="font-mono">N</span> matches any base A, C, G, or T).
          </p>

          {/* Mobile stacked cards (zero horizontal scroll at 360px) */}
          <div className="sm:hidden space-y-2">
            {RESTRICTION_ENZYMES.map((enz) => {
              const count = hitCountByEnzyme.get(enz.id) ?? 0;
              return (
                <div
                  key={enz.id}
                  className={`rounded-lg border px-3 py-2 text-xs space-y-1 ${
                    count > 0
                      ? 'bg-sky-50/70 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700'
                      : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {enz.name}
                    </span>
                    <span className="font-mono font-semibold text-sky-900 dark:text-sky-300">
                      5&prime;-{enz.cutNotation}-3&prime;
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                    <span>{END_TYPE_META[enz.endType].label}</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {count} {count === 1 ? 'hit' : 'hits'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 pr-3 font-semibold">Enzyme</th>
                  <th className="py-1.5 pr-3 font-semibold">Cut site (5&prime;&rarr;3&prime;)</th>
                  <th className="py-1.5 pr-3 font-semibold">End type</th>
                  <th className="py-1.5 pr-3 font-semibold">Source organism</th>
                  <th className="py-1.5 text-right font-semibold">Hits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {RESTRICTION_ENZYMES.map((enz) => {
                  const count = hitCountByEnzyme.get(enz.id) ?? 0;
                  return (
                    <tr
                      key={enz.id}
                      className={
                        count > 0
                          ? 'bg-sky-50/60 dark:bg-sky-950/30 font-medium'
                          : ''
                      }
                    >
                      <td className="py-1.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                        {enz.name}
                      </td>
                      <td className="py-1.5 pr-3 font-mono font-semibold text-sky-900 dark:text-sky-300">
                        {enz.cutNotation}
                      </td>
                      <td className="py-1.5 pr-3 text-slate-700 dark:text-slate-300">
                        {END_TYPE_META[enz.endType].label}
                      </td>
                      <td className="py-1.5 pr-3 text-slate-500 dark:text-slate-400 italic">
                        {enz.organism}
                      </td>
                      <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {count}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
