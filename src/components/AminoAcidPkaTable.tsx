import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  AMINO_ACID_PKA_TABLE,
  POLYPEPTIDE_TERMINUS_PKA,
  type TranslatedCodon,
} from '../biology.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';

type PkaViewFilter = 'all' | 'in-protein' | 'ionizable';

interface AminoAcidPkaTableProps {
  aminoAcids: readonly TranslatedCodon[];
  isOpen: boolean;
  onToggle: () => void;
  activeQuery?: string;
  onHighlightAmino?: (threeLetter: string) => void;
}

export function AminoAcidPkaTable({
  aminoAcids,
  isOpen,
  onToggle,
  activeQuery = '',
  onHighlightAmino,
}: AminoAcidPkaTableProps) {
  const [filter, setFilter] = useState<PkaViewFilter>('all');

  const countsInChain = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of aminoAcids) {
      map.set(item.entry.one, (map.get(item.entry.one) ?? 0) + 1);
    }
    return map;
  }, [aminoAcids]);

  const uniqueInChainCount = countsInChain.size;

  const filteredEntries = useMemo(() => {
    return AMINO_ACID_PKA_TABLE.filter((entry) => {
      if (filter === 'in-protein') {
        return countsInChain.has(entry.one);
      }
      if (filter === 'ionizable') {
        return entry.pkaR !== null;
      }
      return true;
    });
  }, [filter, countsInChain]);

  return (
    <div
      id="pka-table"
      className="scroll-mt-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span>Amino acid pKa &amp; ionization reference table</span>
          <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            20 standard amino acids · 7 ionizable side chains
          </span>
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
          {/* Controls & Polypeptide Terminus pKa Reference */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter amino acid pKa table"
            >
              <button
                type="button"
                onClick={() => setFilter('all')}
                aria-pressed={filter === 'all'}
                className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  filter === 'all'
                    ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                All 20
              </button>
              <button
                type="button"
                onClick={() => setFilter('ionizable')}
                aria-pressed={filter === 'ionizable'}
                className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  filter === 'ionizable'
                    ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                Ionizable side chains (7)
              </button>
              {uniqueInChainCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter('in-protein')}
                  aria-pressed={filter === 'in-protein'}
                  className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    filter === 'in-protein'
                      ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                      : 'bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/70'
                  }`}
                >
                  In this protein ({uniqueInChainCount})
                </button>
              )}
            </div>

            <div className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 tabular-nums">
              Polypeptide ends: N-term{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {POLYPEPTIDE_TERMINUS_PKA.nTerminus.toFixed(1)}
              </strong>{' '}
              · C-term{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {POLYPEPTIDE_TERMINUS_PKA.cTerminus.toFixed(1)}
              </strong>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400">
            Side-chain <strong className="font-semibold text-slate-800 dark:text-slate-200">pK<sub>a</sub>R</strong>{' '}
            values match the EMBOSS scale used to estimate your protein&apos;s isoelectric
            point (pI) above. Highlighted blue rows appear in your current protein—tap any
            row to spotlight it on the chain.
          </p>

          {/* Stacked cards on mobile (no horizontal scrolling on 360px phones) */}
          <div className="md:hidden space-y-2">
            {filteredEntries.map((entry) => {
              const count = countsInChain.get(entry.one) ?? 0;
              const inChain = count > 0;
              const visual = AMINO_GROUP_VISUALS[entry.group];
              const isHighlighted =
                activeQuery.trim().toLowerCase() === entry.three.toLowerCase();

              return (
                <button
                  key={entry.one}
                  type="button"
                  onClick={() => onHighlightAmino?.(isHighlighted ? '' : entry.three)}
                  aria-pressed={isHighlighted}
                  className={`w-full min-h-[44px] text-left rounded-lg border p-3 space-y-2 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    isHighlighted
                      ? 'bg-sky-100/90 dark:bg-sky-950/80 border-sky-400 dark:border-sky-500'
                      : inChain
                        ? 'bg-sky-50/55 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 hover:bg-sky-100/60 dark:hover:bg-sky-950/60'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${visual.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{entry.name}</span>
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        {entry.three} ({entry.one})
                      </span>
                      {inChain && (
                        <span className="font-mono text-[10px] font-bold text-sky-900 dark:text-sky-200 bg-sky-100 dark:bg-sky-900/70 border border-sky-300 dark:border-sky-700 px-1.5 py-0.5 rounded tabular-nums">
                          ×{count}
                        </span>
                      )}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">{visual.label}</span>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    <div>
                      <dt className="inline text-slate-500 dark:text-slate-400 font-sans">pK<sub>a1</sub>: </dt>
                      <dd className="inline">{entry.pka1.toFixed(1)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-slate-500 dark:text-slate-400 font-sans">pK<sub>a2</sub>: </dt>
                      <dd className="inline">{entry.pka2.toFixed(1)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-slate-500 dark:text-slate-400 font-sans">pK<sub>a</sub>R: </dt>
                      <dd className="inline">
                        {entry.pkaR !== null ? (
                          <span className="font-bold text-slate-950 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-700 px-1 rounded">
                            {entry.pkaR.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-slate-500 dark:text-slate-400 font-sans">Free pI: </dt>
                      <dd className="inline">{entry.freePi.toFixed(2)}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="inline text-slate-500 dark:text-slate-400 font-sans">Charge (pH 7.4): </dt>
                      <dd
                        className={`inline ${
                          entry.chargeAtPh74.startsWith('-')
                            ? 'text-red-700 dark:text-red-400 font-semibold'
                            : entry.chargeAtPh74.startsWith('+')
                              ? 'text-indigo-700 dark:text-indigo-300 font-semibold'
                              : entry.chargeAtPh74.includes('+1')
                                ? 'text-indigo-700 dark:text-indigo-300 font-medium'
                                : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {entry.chargeAtPh74}
                      </dd>
                    </div>
                  </dl>
                </button>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 font-semibold">Amino acid</th>
                  <th className="py-2.5 px-3 font-semibold">Group</th>
                  <th className="py-2.5 px-3 font-semibold font-mono text-right">
                    pK<sub>a1</sub> (&alpha;-COOH)
                  </th>
                  <th className="py-2.5 px-3 font-semibold font-mono text-right">
                    pK<sub>a2</sub> (&alpha;-NH<sub>3</sub>
                    <sup>+</sup>)
                  </th>
                  <th className="py-2.5 px-3 font-semibold font-mono text-right">
                    pK<sub>a</sub>R (Side chain)
                  </th>
                  <th className="py-2.5 px-3 font-semibold font-mono text-right">
                    Free pI
                  </th>
                  <th className="py-2.5 px-3 font-semibold">Side-chain charge (pH 7.4)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredEntries.map((entry) => {
                  const count = countsInChain.get(entry.one) ?? 0;
                  const inChain = count > 0;
                  const visual = AMINO_GROUP_VISUALS[entry.group];
                  const isHighlighted =
                    activeQuery.trim().toLowerCase() === entry.three.toLowerCase();

                  return (
                    <tr
                      key={entry.one}
                      onClick={() => onHighlightAmino?.(isHighlighted ? '' : entry.three)}
                      className={`transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-sky-100/90 dark:bg-sky-950/80'
                          : inChain
                            ? 'bg-sky-50/55 dark:bg-sky-950/35 hover:bg-sky-100/60 dark:hover:bg-sky-950/60'
                            : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${visual.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {entry.name}
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-400">
                            {entry.three} ({entry.one})
                          </span>
                          {inChain && (
                            <span className="font-mono text-[10px] font-bold text-sky-900 dark:text-sky-200 bg-sky-100 dark:bg-sky-900/70 border border-sky-300 dark:border-sky-700 px-1.5 py-0.5 rounded tabular-nums">
                              ×{count}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{visual.label}</td>
                      <td className="py-3 px-3 font-mono text-right text-slate-700 dark:text-slate-300 tabular-nums">
                        {entry.pka1.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 font-mono text-right text-slate-700 dark:text-slate-300 tabular-nums">
                        {entry.pka2.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 font-mono text-right tabular-nums">
                        {entry.pkaR !== null ? (
                          <span className="font-bold text-slate-950 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-700 px-1.5 py-0.5 rounded">
                            {entry.pkaR.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-right text-slate-700 dark:text-slate-300 tabular-nums">
                        {entry.freePi.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                        <span
                          className={
                            entry.chargeAtPh74.startsWith('-')
                              ? 'text-red-700 dark:text-red-400 font-semibold'
                              : entry.chargeAtPh74.startsWith('+')
                                ? 'text-indigo-700 dark:text-indigo-300 font-semibold'
                                : entry.chargeAtPh74.includes('+1')
                                  ? 'text-indigo-700 dark:text-indigo-300 font-medium'
                                  : 'text-slate-600 dark:text-slate-400'
                          }
                        >
                          {entry.chargeAtPh74}
                        </span>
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
