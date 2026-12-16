import { Search, X } from 'lucide-react';
import type { AminoAcidGroup, TranslatedCodon } from '../biology.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';

export type AminoGroupFilter = AminoAcidGroup | 'all';

const GROUP_OPTIONS: readonly {
  id: AminoGroupFilter;
  label: string;
  swatch?: string;
}[] = [
  { id: 'all', label: 'All' },
  { id: 'nonpolar', label: 'Nonpolar', swatch: AMINO_GROUP_VISUALS.nonpolar.swatchClass },
  { id: 'polar', label: 'Polar', swatch: AMINO_GROUP_VISUALS.polar.swatchClass },
  { id: 'acidic', label: 'Acidic (-)', swatch: AMINO_GROUP_VISUALS.acidic.swatchClass },
  { id: 'basic', label: 'Basic (+)', swatch: AMINO_GROUP_VISUALS.basic.swatchClass },
  { id: 'stop', label: 'Stop', swatch: 'bg-red-600' },
] as const;

interface AminoFilterBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  groupFilter: AminoGroupFilter;
  onGroupFilterChange: (group: AminoGroupFilter) => void;
  aminoAcids: readonly TranslatedCodon[];
  matchedChainCount: number;
  matchedStop: boolean;
  totalChainCount: number;
  inChainOnly?: boolean;
  onInChainOnlyChange?: (val: boolean) => void;
  matchingTableCodonsCount?: number;
  compact?: boolean;
  inputId?: string;
}

export function AminoFilterBar({
  query,
  onQueryChange,
  groupFilter,
  onGroupFilterChange,
  aminoAcids,
  matchedChainCount,
  matchedStop,
  totalChainCount,
  inChainOnly,
  onInChainOnlyChange,
  matchingTableCodonsCount,
  compact = false,
  inputId = 'amino-search-input',
}: AminoFilterBarProps) {
  const isFilterActive = query.trim().length > 0 || groupFilter !== 'all';

  // Unique amino acids present in the current protein chain for quick 1-tap highlighting
  const quickResidues: { three: string; one: string; count: number; group: AminoAcidGroup }[] = [];
  const seen = new Map<string, number>();
  for (const item of aminoAcids) {
    const idx = seen.get(item.entry.three);
    if (idx === undefined) {
      seen.set(item.entry.three, quickResidues.length);
      quickResidues.push({
        three: item.entry.three,
        one: item.entry.one,
        count: 1,
        group: item.entry.group,
      });
    } else {
      quickResidues[idx].count += 1;
    }
  }

  const handleClear = () => {
    onQueryChange('');
    onGroupFilterChange('all');
    if (onInChainOnlyChange) onInChainOnlyChange(false);
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 ${
        compact
          ? 'p-3.5 bg-slate-50/70 dark:bg-slate-950/60'
          : 'p-4 sm:p-5 bg-white dark:bg-slate-900'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <label htmlFor={inputId} className="sr-only">
            Search amino acids or codons to highlight across the protein chain and codon table
          </label>
          <Search
            className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search amino acid, 1-letter code, or codon (e.g. Glu, E, GAG, stop)"
            className="w-full min-h-[44px] pl-9 pr-12 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-600/20 focus-visible:ring-2 focus-visible:ring-sky-600"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search query"
              className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Optional "In current chain only" toggle (used in Codon Table) */}
        {typeof inChainOnly === 'boolean' && onInChainOnlyChange && (
          <button
            type="button"
            onClick={() => onInChainOnlyChange(!inChainOnly)}
            aria-pressed={inChainOnly}
            className={`inline-flex items-center justify-center min-h-[44px] px-3.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              inChainOnly
                ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border-sky-500 dark:border-sky-600'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            {inChainOnly ? 'In chain only: On' : 'In chain only'}
          </button>
        )}

        {(isFilterActive || inChainOnly) && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset filter</span>
          </button>
        )}
      </div>

      {/* Chemical Group Filter Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by amino acid chemical group"
        >
          {GROUP_OPTIONS.map((opt) => {
            const active = groupFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onGroupFilterChange(opt.id)}
                aria-pressed={active}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  active
                    ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {opt.swatch && (
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.swatch}`}
                    aria-hidden="true"
                  />
                )}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Match Readout */}
        <div
          aria-live="polite"
          className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums"
        >
          {typeof matchingTableCodonsCount === 'number' ? (
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{matchingTableCodonsCount}</strong> of 64
              codons shown
              {isFilterActive && totalChainCount > 0 && (
                <>
                  {' · '}
                  <strong className="text-sky-800 dark:text-sky-300">
                    {matchedChainCount}
                    {matchedStop ? ' + stop' : ''}
                  </strong>{' '}
                  in protein chain
                </>
              )}
            </span>
          ) : isFilterActive ? (
            <span>
              Highlighting{' '}
              <strong className="text-sky-800 dark:text-sky-300">
                {matchedChainCount} of {totalChainCount}
              </strong>{' '}
              {matchedChainCount === 1 ? 'residue' : 'residues'}
              {matchedStop ? ' + stop codon' : ''}
            </span>
          ) : (
            <span>Filter or tap an amino acid below to spotlight it across the chain</span>
          )}
        </div>
      </div>

      {/* Quick 1-tap chips for residues present in the current protein chain (only in main bar) */}
      {!compact && quickResidues.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">In this chain:</span>
          {quickResidues.map((res) => {
            const isChipActive =
              query.trim().toLowerCase() === res.three.toLowerCase() &&
              groupFilter === 'all';
            const swatch = AMINO_GROUP_VISUALS[res.group].swatchClass;
            return (
              <button
                key={res.three}
                type="button"
                onClick={() => {
                  if (isChipActive) {
                    onQueryChange('');
                  } else {
                    onGroupFilterChange('all');
                    onQueryChange(res.three);
                  }
                }}
                aria-pressed={isChipActive}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-mono font-semibold rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  isChipActive
                    ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isChipActive ? 'bg-sky-200' : swatch}`}
                  aria-hidden="true"
                />
                <span>
                  {res.three} ({res.one})
                </span>
                {res.count > 1 && (
                  <span
                    className={`text-[10px] ${
                      isChipActive ? 'text-sky-200' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    ×{res.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
