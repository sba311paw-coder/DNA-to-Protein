import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, RotateCcw } from 'lucide-react';
import {
  BETA_GLOBIN_START,
  DNA_BASES,
  compareMutation,
  formatProteinThree,
  type DnaBase,
  type MutationComparison,
  type MutationOperation,
  type PracticeScenario,
  type TranslationResult,
} from '../biology.ts';
import { AMINO_GROUP_VISUALS, BASE_STYLES, MUTATION_STYLES } from '../theme.ts';

interface MutationSectionProps {
  dna: string;
  originalTranslation: TranslationResult;
  activeScenario?: PracticeScenario | null;
  isScenarioSolvedNow?: boolean;
  onComparisonChange?: (comparison: MutationComparison | null) => void;
  onOpenReport?: () => void;
}

type EditTool = 'substitute' | 'insert' | 'delete';

function ProteinCompareChain({
  title,
  dna,
  result,
  highlightBaseIndex,
  diffStartIndex,
  otherResult,
}: {
  title: string;
  dna: string;
  result: TranslationResult;
  highlightBaseIndex?: number;
  diffStartIndex: number;
  otherResult: TranslationResult;
}) {
  const proteinText = formatProteinThree(result);

  return (
    <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900">{title}</h4>
        <span className="text-xs text-slate-600 tabular-nums">
          {result.hasStartCodon
            ? `${result.aminoAcids.length} amino ${result.aminoAcids.length === 1 ? 'acid' : 'acids'}`
            : 'No protein'}
        </span>
      </div>

      {/* DNA line */}
      <div className="font-mono text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 break-all leading-relaxed">
        <span className="text-slate-500 mr-1.5 select-none">5&prime;</span>
        {dna.split('').map((ch, idx) => (
          <span
            key={idx}
            className={
              highlightBaseIndex === idx
                ? 'bg-amber-200 text-slate-950 font-bold px-0.5 rounded'
                : 'text-slate-800'
            }
          >
            {ch}
          </span>
        ))}
        <span className="text-slate-500 ml-1.5 select-none">3&prime;</span>
      </div>

      {/* Codon breakdown */}
      {result.hasStartCodon ? (
        <div className="text-xs font-mono text-slate-700 leading-relaxed">
          <span className="font-sans font-medium text-slate-600 mr-1.5">mRNA codons:</span>
          {result.codons.map((c) => c.codon).join(' ')}
          {result.leftoverBases ? (
            <span className="text-amber-800 font-semibold">
              {' '}
              + {result.leftoverBases}
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-xs font-medium text-slate-700">{result.statusMessage}</p>
      )}

      {/* Protein bead strip */}
      {result.hasStartCodon && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {result.aminoAcids.map((item, idx) => {
            const visual = AMINO_GROUP_VISUALS[item.entry.group];
            const otherAa = otherResult.aminoAcids[idx];
            const isDifferent =
              diffStartIndex !== -1 &&
              (!otherAa || otherAa.entry.three !== item.entry.three);
            return (
              <div
                key={`${item.codonIndex}-${item.codon}-${idx}`}
                className={`inline-flex flex-col items-center justify-center min-w-[54px] px-2 py-1.5 rounded-lg border text-center ${
                  visual.bgClass
                } ${visual.textClass} ${
                  isDifferent
                    ? 'ring-2 ring-offset-1 ring-slate-900 border-slate-950'
                    : visual.borderClass
                }`}
              >
                <span className="text-xs font-bold leading-none">
                  {item.entry.three} ({item.entry.one})
                </span>
                <span className="font-mono text-[10px] opacity-90 mt-0.5">
                  {item.codon}
                </span>
              </div>
            );
          })}

          {result.reachedStopCodon && result.stopCodon ? (
            <div className="inline-flex flex-col items-center justify-center min-w-[50px] px-2 py-1.5 rounded-lg border border-red-600 bg-slate-800 text-white text-center">
              <span className="text-xs font-bold leading-none">Stop</span>
              <span className="font-mono text-[10px] text-red-200 mt-0.5">
                {result.stopCodon.codon}
              </span>
            </div>
          ) : (
            <span className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-2 py-1">
              No stop codon reached
            </span>
          )}
        </div>
      )}

      {/* Plain text summary line */}
      <p className="text-xs text-slate-700">
        {result.hasStartCodon ? (
          <>
            <span className="font-semibold text-slate-900">{proteinText}</span>
            {result.reachedStopCodon
              ? `, then stop (${result.stopCodon?.codon}).`
              : ', no stop codon reached.'}
          </>
        ) : (
          'No amino-acid chain made.'
        )}
      </p>
    </div>
  );
}

export function MutationSection({
  dna,
  originalTranslation,
  activeScenario,
  isScenarioSolvedNow = false,
  onComparisonChange,
  onOpenReport,
}: MutationSectionProps) {
  const [tool, setTool] = useState<EditTool>('substitute');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [operation, setOperation] = useState<MutationOperation | null>(null);

  // Reset active mutation when the user switches to a different base DNA strand
  const [lastDna, setLastDna] = useState(dna);
  if (dna !== lastDna) {
    setLastDna(dna);
    setSelectedSlot(null);
    setOperation(null);
  }

  const comparison: MutationComparison | null = useMemo(() => {
    if (!operation) return null;
    try {
      return compareMutation(dna, operation);
    } catch {
      return null;
    }
  }, [dna, operation]);

  useEffect(() => {
    onComparisonChange?.(comparison);
  }, [comparison, onComparisonChange]);

  const handleBaseTap = (index: number) => {
    if (tool === 'delete') {
      if (dna.length <= 1) return;
      setSelectedSlot(index);
      setOperation({ type: 'delete', index });
      return;
    }
    setSelectedSlot(index);
  };

  const handlePickBase = (newBase: DnaBase) => {
    if (selectedSlot === null) return;
    if (tool === 'substitute') {
      setOperation({ type: 'substitute', index: selectedSlot, newBase });
    } else if (tool === 'insert') {
      // Insert right AFTER the tapped base (so tapping base 3 'G' in ATG inserts after ATG, i.e. index 3!)
      setOperation({ type: 'insert', index: selectedSlot + 1, newBase });
    }
  };

  const handleInsertAtStart = (newBase: DnaBase) => {
    setSelectedSlot(-1);
    setOperation({ type: 'insert', index: 0, newBase });
  };

  const handleReset = () => {
    setSelectedSlot(null);
    setOperation(null);
  };

  const handleTrySickleCell = () => {
    setTool('substitute');
    setSelectedSlot(19);
    setOperation({ type: 'substitute', index: 19, newBase: 'T' });
  };

  const startIdx = originalTranslation.startIndex;

  return (
    <section
      id="mutate"
      aria-labelledby="mutate-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="mutate-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
          >
            4. Mutation Mode: Test One Edit
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            A <strong className="font-semibold text-slate-800">mutation</strong> is a
            change in the DNA letter sequence. Pick an edit mode below, tap a letter on
            the strand, and compare the original and mutated proteins side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {dna === BETA_GLOBIN_START && (
            <button
              type="button"
              onClick={handleTrySickleCell}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2 text-xs font-semibold text-left sm:text-center text-sky-900 bg-sky-50 border border-sky-300 rounded-lg hover:bg-sky-100 transition-colors sm:whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              Try Sickle Cell edit (Codon 7 GAG &rarr; GTG)
            </button>
          )}
          {operation && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset mutation</span>
            </button>
          )}
        </div>
      </div>

      {/* Plain-language glossary of the 4 mutation types */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600">
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
          <span className="font-semibold text-slate-900">Silent:</span> DNA changes, but
          the protein stays identical.
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
          <span className="font-semibold text-slate-900">Missense:</span> One amino acid
          changes to a different one.
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
          <span className="font-semibold text-slate-900">Nonsense:</span> An amino-acid
          codon becomes an early stop codon.
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
          <span className="font-semibold text-slate-900">Frameshift:</span> Adding or
          deleting 1 base shifts all codons after it.
        </div>
      </div>

      {/* Active practice mission live tracker inside Mutation Mode */}
      {activeScenario && activeScenario.dna === dna && (
        <div
          className={`rounded-xl border px-4 py-3.5 space-y-2 transition-colors ${
            isScenarioSolvedNow
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : 'bg-sky-50/70 border-sky-300 text-slate-900'
          }`}
          role="status"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold">
              {isScenarioSolvedNow ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Mission complete: {activeScenario.title}</span>
                </span>
              ) : (
                `Active practice mission: ${activeScenario.title}`
              )}
            </span>
            <span className="text-slate-600">{activeScenario.standards}</span>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed">
            {isScenarioSolvedNow
              ? activeScenario.modernBiologyNote
              : activeScenario.missionPrompt}
          </p>
        </div>
      )}

      {/* Interactive tap-to-mutate workbench */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        {/* Mode segmented buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Mutation edit type"
          >
            {(
              [
                { id: 'substitute', label: 'Change 1 letter' },
                { id: 'insert', label: 'Insert 1 letter' },
                { id: 'delete', label: 'Delete 1 letter' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTool(opt.id);
                  setSelectedSlot(null);
                  setOperation(null);
                }}
                className={`min-h-[44px] px-3.5 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  tool === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-600">
            {tool === 'substitute' && 'Tap any DNA letter below, then pick its replacement.'}
            {tool === 'insert' &&
              'Tap any DNA letter to insert a new letter right after it (or tap "Before #1").'}
            {tool === 'delete' && 'Tap any DNA letter below to delete it from the strand.'}
          </p>
        </div>

        {/* Tappable DNA bases (all >= 44x44px touch targets) */}
        <div className="flex flex-wrap items-end gap-1.5 pt-1">
          {tool === 'insert' && (
            <button
              type="button"
              onClick={() => setSelectedSlot(-1)}
              className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                selectedSlot === -1
                  ? 'bg-sky-700 text-white border-sky-800'
                  : 'bg-slate-50 text-slate-700 border-dashed border-slate-300 hover:bg-slate-100'
              }`}
            >
              + Before #1
            </button>
          )}

          {dna.split('').map((base, idx) => {
            const style = BASE_STYLES[base];
            const isSelected = selectedSlot === idx;
            const inStartCodon =
              startIdx !== -1 && idx >= startIdx && idx < startIdx + 3;
            const isBeforeStart = startIdx !== -1 && idx < startIdx;
            const codonNum =
              startIdx !== -1 && idx >= startIdx
                ? Math.floor((idx - startIdx) / 3) + 1
                : null;
            const isCodonStart =
              startIdx !== -1 && idx >= startIdx && (idx - startIdx) % 3 === 0;

            return (
              <div key={idx} className="flex flex-col items-center">
                <span
                  className={`text-[10px] font-mono h-4 leading-4 tabular-nums ${
                    isCodonStart && codonNum === 1
                      ? 'text-emerald-800 font-bold'
                      : isBeforeStart && idx === 0
                        ? 'text-slate-400'
                        : 'text-slate-500'
                  }`}
                >
                  {isCodonStart && codonNum === 1
                    ? 'START'
                    : isCodonStart && codonNum !== null
                      ? `C${codonNum}`
                      : isBeforeStart && idx === 0
                        ? "5'UTR"
                        : ''}
                </span>
                <button
                  type="button"
                  onClick={() => handleBaseTap(idx)}
                  className={`min-w-[44px] min-h-[44px] flex flex-col items-center justify-center rounded-lg border font-mono transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-sky-500/40'
                      : inStartCodon
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-500 ring-1 ring-emerald-400/50 hover:bg-emerald-200/80'
                        : isBeforeStart
                          ? `${style.bg} ${style.text} ${style.border} opacity-65 hover:opacity-100`
                          : `${style.bg} ${style.text} ${style.border} hover:brightness-95`
                  }`}
                  aria-label={`Base ${idx + 1}: ${base}${inStartCodon ? ', start codon ATG' : codonNum ? `, codon ${codonNum}` : ', before start codon'}`}
                  aria-pressed={isSelected}
                >
                  <span className="text-sm font-bold leading-none">{base}</span>
                  <span
                    className={`text-[10px] tabular-nums mt-0.5 ${
                      isSelected
                        ? 'text-slate-300'
                        : inStartCodon
                          ? 'text-emerald-800 font-semibold'
                          : 'text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Base picker bar for Substitute or Insert */}
        {selectedSlot !== null && tool !== 'delete' && (
          <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-xs sm:text-sm font-medium text-slate-800">
              {tool === 'substitute'
                ? `Replace base #${selectedSlot + 1} (${dna[selectedSlot]}) with:`
                : selectedSlot === -1
                  ? 'Insert before base #1:'
                  : `Insert one letter right after base #${selectedSlot + 1} (${dna[selectedSlot]}):`}
            </span>
            <div className="flex items-center gap-2">
              {DNA_BASES.map((letter) => {
                const isSameSub =
                  tool === 'substitute' && dna[selectedSlot] === letter;
                const style = BASE_STYLES[letter];
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() =>
                      selectedSlot === -1
                        ? handleInsertAtStart(letter)
                        : handlePickBase(letter)
                    }
                    className={`min-w-[44px] min-h-[44px] rounded-lg border font-mono text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      isSameSub
                        ? 'bg-slate-100 text-slate-400 border-slate-200'
                        : `${style.bg} ${style.text} ${style.border} hover:brightness-95`
                    }`}
                    aria-label={
                      tool === 'substitute'
                        ? `Change to ${letter}`
                        : `Insert ${letter}`
                    }
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Comparison result */}
        {comparison && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            {/* Classification banner */}
            <div
              className={`rounded-xl border px-4 py-3.5 space-y-1.5 ${
                MUTATION_STYLES[comparison.classification].bg
              } ${MUTATION_STYLES[comparison.classification].border} ${
                MUTATION_STYLES[comparison.classification].text
              }`}
              role="status"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-bold" aria-hidden="true">
                    {MUTATION_STYLES[comparison.classification].symbol}
                  </span>
                  <span className="text-base font-bold">
                    Result: {comparison.label}
                  </span>
                </div>
                {onOpenReport && (
                  <button
                    type="button"
                    onClick={onOpenReport}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-xs font-semibold text-slate-900 bg-white/90 border border-slate-300 rounded-lg hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add to Lab Report</span>
                  </button>
                )}
              </div>
              <p className="text-sm leading-relaxed">{comparison.summary}</p>
              {comparison.sickleCellNote && (
                <p className="text-sm font-medium pt-1 border-t border-amber-300/60">
                  {comparison.sickleCellNote}
                </p>
              )}
            </div>

            {/* Side-by-side Old and New Protein */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ProteinCompareChain
                title="Original protein"
                dna={comparison.originalDna}
                result={comparison.original}
                highlightBaseIndex={
                  comparison.operation.type === 'substitute' ||
                  comparison.operation.type === 'delete'
                    ? comparison.operation.index
                    : undefined
                }
                diffStartIndex={comparison.firstDiffAminoAcidIndex}
                otherResult={comparison.mutated}
              />

              <ProteinCompareChain
                title="Mutated protein"
                dna={comparison.mutatedDna}
                result={comparison.mutated}
                highlightBaseIndex={
                  comparison.operation.type === 'substitute' ||
                  comparison.operation.type === 'insert'
                    ? comparison.operation.index
                    : undefined
                }
                diffStartIndex={comparison.firstDiffAminoAcidIndex}
                otherResult={comparison.original}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
