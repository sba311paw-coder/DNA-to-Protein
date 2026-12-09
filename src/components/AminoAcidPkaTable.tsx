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
      className="scroll-mt-24 bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span>Amino acid pKa &amp; ionization reference table</span>
          <span className="text-xs font-mono font-medium text-slate-500 tabular-nums">
            20 standard amino acids · 7 ionizable side chains
          </span>
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 border-t border-slate-200 pt-3 space-y-3">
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
                className={`min-h-[38px] px-3 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  filter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                All 20
              </button>
              <button
                type="button"
                onClick={() => setFilter('ionizable')}
                aria-pressed={filter === 'ionizable'}
                className={`min-h-[38px] px-3 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  filter === 'ionizable'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Ionizable side chains (7)
              </button>
              {uniqueInChainCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter('in-protein')}
                  aria-pressed={filter === 'in-protein'}
                  className={`min-h-[38px] px-3 text-xs font-semibold rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    filter === 'in-protein'
                      ? 'bg-sky-700 text-white border-sky-800'
                      : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  In this protein ({uniqueInChainCount})
                </button>
              )}
            </div>

            <div className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 tabular-nums">
              Polypeptide ends: N-term{' '}
              <strong className="text-slate-900">
                {POLYPEPTIDE_TERMINUS_PKA.nTerminus.toFixed(1)}
              </strong>{' '}
              · C-term{' '}
              <strong className="text-slate-900">
                {POLYPEPTIDE_TERMINUS_PKA.cTerminus.toFixed(1)}
              </strong>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            Side-chain <strong className="font-semibold text-slate-800">pK<sub>a</sub>R</strong>{' '}
            values match the EMBOSS scale used to estimate your protein&apos;s isoelectric
            point (pI) above. Highlighted blue rows appear in your current protein—tap any
            row to spotlight it on the chain.
          </p>

          {/* Responsive Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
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
              <tbody className="divide-y divide-slate-200">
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
                          ? 'bg-sky-100/90'
                          : inChain
                            ? 'bg-sky-50/55 hover:bg-sky-100/60'
                            : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${visual.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-slate-900">
                            {entry.name}
                          </span>
                          <span className="font-mono text-slate-600">
                            {entry.three} ({entry.one})
                          </span>
                          {inChain && (
                            <span className="font-mono text-[10px] font-bold text-sky-900 bg-sky-100 border border-sky-300 px-1.5 py-0.5 rounded tabular-nums">
                              ×{count}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {visual.label}
                      </td>
                      <td className="py-2 px-3 font-mono text-right text-slate-700 tabular-nums">
                        {entry.pka1.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 font-mono text-right text-slate-700 tabular-nums">
                        {entry.pka2.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 font-mono text-right tabular-nums">
                        {entry.pkaR !== null ? (
                          <span className="font-bold text-slate-950 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                            {entry.pkaR.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-right text-slate-700 tabular-nums">
                        {entry.freePi.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                        <span
                          className={
                            entry.chargeAtPh74.startsWith('-')
                              ? 'text-red-700 font-semibold'
                              : entry.chargeAtPh74.startsWith('+')
                                ? 'text-indigo-700 font-semibold'
                                : entry.chargeAtPh74.includes('+1')
                                  ? 'text-indigo-700 font-medium'
                                  : 'text-slate-600'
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
