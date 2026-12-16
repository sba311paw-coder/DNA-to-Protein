import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  getBasePairHydrogenBonds,
  getRnaAnticodon,
  type RnaBase,
  type TranslationResult,
} from '../biology.ts';
import { AMINO_GROUP_VISUALS, BASE_STYLES } from '../theme.ts';

const RNA_BASE_CHOICES: readonly RnaBase[] = ['A', 'U', 'C', 'G'] as const;

interface TrnaMatchingViewProps {
  translation: TranslationResult;
  selectedCodonIndex: number | null;
  onSelectCodon?: (aminoIndex: number | null) => void;
}

function getPairingHint(mrnaBase: string, chosenBase: string): string {
  const expected = getRnaAnticodon(mrnaBase);
  const bonds = getBasePairHydrogenBonds(mrnaBase, expected);
  return `mRNA ${mrnaBase} does not pair with ${chosenBase}. In RNA, ${mrnaBase} pairs with ${expected} (${bonds} hydrogen bonds).`;
}

export function TrnaMatchingView({
  translation,
  selectedCodonIndex,
  onSelectCodon,
}: TrnaMatchingViewProps) {
  const { codons, hasStartCodon } = translation;
  const totalCodons = codons.length;

  const [mode, setMode] = useState<'inspect' | 'practice'>('inspect');
  const [activeIdx, setActiveIdx] = useState(0);
  const [lastDna, setLastDna] = useState(translation.dna);

  // Practice mode state
  const [userAnticodon, setUserAnticodon] = useState<(RnaBase | null)[]>([
    null,
    null,
    null,
  ]);
  const [activeSlot, setActiveSlot] = useState(0);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const [stopMatched, setStopMatched] = useState(false);
  const [matchedCodonIndices, setMatchedCodonIndices] = useState<Set<number>>(
    () => new Set(),
  );

  // Reset when DNA sequence changes
  if (translation.dna !== lastDna) {
    setLastDna(translation.dna);
    setActiveIdx(0);
    setUserAnticodon([null, null, null]);
    setActiveSlot(0);
    setPracticeError(null);
    setStopMatched(false);
    setMatchedCodonIndices(new Set());
  }

  // Sync when the user clicks a bead in 3D/2D viewer or steps the ribosome slide
  useEffect(() => {
    if (
      selectedCodonIndex !== null &&
      selectedCodonIndex >= 0 &&
      selectedCodonIndex < totalCodons
    ) {
      setActiveIdx(selectedCodonIndex);
      setUserAnticodon([null, null, null]);
      setActiveSlot(0);
      setPracticeError(null);
      setStopMatched(false);
    }
  }, [selectedCodonIndex, totalCodons]);

  if (!hasStartCodon || totalCodons === 0) {
    return null;
  }

  const safeIdx = Math.min(activeIdx, totalCodons - 1);
  const current = codons[safeIdx];
  const mrnaBases = current.codon.split('');
  const expectedAnticodon = getRnaAnticodon(current.codon);
  const expectedBases = expectedAnticodon.split('');
  const isStart = safeIdx === 0;
  const isStop = current.entry.isStop;
  const groupVisual = AMINO_GROUP_VISUALS[current.entry.group];

  const isPracticeComplete = isStop
    ? stopMatched
    : userAnticodon.every((b, i) => b === expectedBases[i]);

  const selectCodonIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, totalCodons - 1));
    setActiveIdx(clamped);
    setUserAnticodon([null, null, null]);
    setActiveSlot(0);
    setPracticeError(null);
    setStopMatched(false);
    const target = codons[clamped];
    if (onSelectCodon) {
      onSelectCodon(target.entry.isStop ? null : clamped);
    }
  };

  const handleChooseBase = (chosen: RnaBase) => {
    if (isStop) {
      setPracticeError(
        `${current.codon} is a stop codon — no tRNA anticodon pairs with it. Tap "Bind Release Factor" instead.`,
      );
      return;
    }

    const slot = activeSlot;
    const targetMrnaBase = mrnaBases[slot];
    const expectedBase = expectedBases[slot];

    if (chosen !== expectedBase) {
      setPracticeError(getPairingHint(targetMrnaBase, chosen));
      return;
    }

    setPracticeError(null);
    const nextAnticodon = [...userAnticodon];
    nextAnticodon[slot] = chosen;
    setUserAnticodon(nextAnticodon);

    const nextEmpty = nextAnticodon.findIndex((b) => b === null);
    if (nextEmpty !== -1) {
      setActiveSlot(nextEmpty);
    } else {
      setMatchedCodonIndices((prev) => {
        const next = new Set(prev);
        next.add(safeIdx);
        return next;
      });
    }
  };

  const handleMatchReleaseFactor = () => {
    if (!isStop) {
      setPracticeError(
        `${current.codon} codes for ${current.entry.name} (${current.entry.three}), not a stop codon. Match its 3 tRNA anticodon bases below.`,
      );
      return;
    }
    setPracticeError(null);
    setStopMatched(true);
    setMatchedCodonIndices((prev) => {
      const next = new Set(prev);
      next.add(safeIdx);
      return next;
    });
  };

  const handleResetPracticeCodon = () => {
    setUserAnticodon([null, null, null]);
    setActiveSlot(0);
    setPracticeError(null);
    setStopMatched(false);
  };

  const showPairedState = mode === 'inspect' || isPracticeComplete;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-5 space-y-4">
      {/* Header & Mode Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            tRNA Anticodon &amp; Base-Pairing View
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Each tRNA carries one amino acid and pairs its antiparallel{' '}
            <span className="font-mono font-semibold">3&prime;&rarr;5&prime;</span>{' '}
            anticodon with the{' '}
            <span className="font-mono font-semibold">5&prime;&rarr;3&prime;</span> mRNA
            codon (A&harr;U with 2 H-bonds, G&harr;C with 3 H-bonds).
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg shrink-0 self-start sm:self-auto"
          role="group"
          aria-label="tRNA view mode"
        >
          <button
            type="button"
            onClick={() => {
              setMode('inspect');
              setPracticeError(null);
            }}
            aria-pressed={mode === 'inspect'}
            className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
              mode === 'inspect'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Inspect Pairing
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('practice');
              handleResetPracticeCodon();
            }}
            aria-pressed={mode === 'practice'}
            className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
              mode === 'practice'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Practice Match
            {matchedCodonIndices.size > 0 && (
              <span className="ml-1.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-300 tabular-nums">
                ({matchedCodonIndices.size}/{totalCodons})
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Codon Picker Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 mr-1">Select codon:</span>
        {codons.map((c, idx) => {
          const active = idx === safeIdx;
          const isMatched = matchedCodonIndices.has(idx);
          return (
            <button
              key={`${c.codonIndex}-${c.rnaStartIndex}`}
              type="button"
              onClick={() => selectCodonIndex(idx)}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-lg border font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                active
                  ? c.entry.isStop
                    ? 'bg-red-600 text-white border-red-700 font-bold'
                    : idx === 0
                      ? 'bg-emerald-700 text-white border-emerald-800 font-bold'
                      : 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500 font-bold'
                  : c.entry.isStop
                    ? 'bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-950/80'
                    : idx === 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-950/80'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <span className="opacity-80">C{c.codonIndex}</span>
              <span>{c.codon}</span>
              {isMatched && (
                <Check
                  className={`w-3 h-3 ${active ? 'text-white' : 'text-emerald-700 dark:text-emerald-400'}`}
                  aria-label="Matched"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Interactive Pairing Diagram */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4 items-stretch">
        {/* Visual Base-Pairing Stage */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-5 flex flex-col justify-between gap-4">
          {/* Top: tRNA Amino Acid Cargo OR Release Factor */}
          <div className="flex flex-col items-center">
            {isStop ? (
              <motion.div
                key={`stop-${safeIdx}-${showPairedState}`}
                initial={{ opacity: 0.6, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`w-full max-w-xs rounded-xl border-2 px-4 py-3 text-center ${
                  showPairedState
                    ? 'border-red-500 dark:border-red-600 bg-red-50 dark:bg-red-950/60 text-red-950 dark:text-red-200'
                    : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                  {showPairedState ? 'Release Factor Protein (eRF1)' : 'Incoming Factor?'}
                </div>
                <div className="text-sm font-bold mt-0.5">
                  {showPairedState
                    ? `Recognizes ${current.codon} Stop Codon`
                    : 'Choose matching tRNA bases or Release Factor'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {showPairedState
                    ? 'No tRNA carries an anticodon for UAA, UAG, or UGA. The release factor frees the finished polypeptide.'
                    : 'Check whether this codon encodes an amino acid or signals Stop.'}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key={`trna-${safeIdx}-${showPairedState}`}
                initial={{ opacity: 0.7, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col items-center"
              >
                {/* Amino acid bead carried on the 3' acceptor stem of tRNA */}
                <div
                  className={`flex flex-col items-center justify-center min-w-[148px] px-4 py-2 rounded-full border-2 shadow-xs transition-all ${
                    showPairedState
                      ? `${groupVisual.bgClass} ${groupVisual.textClass} ${groupVisual.borderClass}`
                      : 'bg-white dark:bg-slate-900 border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                    {showPairedState ? 'tRNA Cargo · Amino Acid' : 'Match Anticodon to Dock'}
                  </span>
                  <span className="text-sm font-bold leading-tight mt-0.5">
                    {showPairedState
                      ? `${current.entry.name} (${current.entry.three} / ${current.entry.one})`
                      : 'Amino acid hidden'}
                  </span>
                </div>
                {/* Acceptor stem connector */}
                <div
                  className="w-1 h-4 bg-slate-400 dark:bg-slate-600 rounded-full"
                  aria-hidden="true"
                />
              </motion.div>
            )}

            {/* Antiparallel 3-column Base Pairing Diagram */}
            <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 sm:p-4 mt-1 space-y-3">
              {/* Row 1: tRNA Anticodon (3' -> 5') */}
              <div className="grid grid-cols-[50px_1fr_18px] sm:grid-cols-[64px_1fr_24px] items-center gap-1.5 sm:gap-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 leading-tight">
                  tRNA
                  <span className="block font-mono text-[10px] text-slate-500 dark:text-slate-500">
                    3&prime; &rarr; 5&prime;
                  </span>
                </span>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {[0, 1, 2].map((pos) => {
                    const displayBase =
                      mode === 'inspect'
                        ? isStop
                          ? '×'
                          : expectedBases[pos]
                        : isStop
                          ? stopMatched
                            ? '×'
                            : '?'
                          : userAnticodon[pos];
                    const isFilled =
                      displayBase !== null &&
                      displayBase !== '?' &&
                      displayBase !== '×';
                    const isSlotFocused =
                      mode === 'practice' && !isStop && !isPracticeComplete && activeSlot === pos;
                    const baseStyle = isFilled ? BASE_STYLES[displayBase] : null;

                    return (
                      <button
                        key={pos}
                        type="button"
                        disabled={mode === 'inspect' || isStop}
                        onClick={() => {
                          if (mode === 'practice' && !isStop) {
                            setActiveSlot(pos);
                            setPracticeError(null);
                          }
                        }}
                        aria-label={`tRNA anticodon position ${pos + 1}${isFilled ? `: ${displayBase}` : ': empty'}`}
                        className={`min-h-[44px] min-w-[44px] rounded-lg border-2 font-mono text-base font-bold flex items-center justify-center transition-all ${
                          isStop
                            ? 'bg-red-50/70 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 cursor-default'
                            : isFilled && baseStyle
                              ? `${baseStyle.bg} ${baseStyle.text} ${baseStyle.border} ${
                                  isSlotFocused ? 'ring-2 ring-sky-500 ring-offset-1 dark:ring-offset-slate-900' : ''
                                }`
                              : isSlotFocused
                                ? 'bg-sky-50 dark:bg-sky-950/70 border-sky-500 text-sky-700 dark:text-sky-300 ring-2 ring-sky-400/40'
                                : 'bg-slate-50 dark:bg-slate-800 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 hover:border-slate-400 dark:hover:border-slate-500'
                        }`}
                      >
                        {displayBase ?? '?'}
                      </button>
                    );
                  })}
                </div>

                <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-500 text-right">
                  5&prime;
                </span>
              </div>

              {/* Row 2: Hydrogen Bond Connectors */}
              <div className="grid grid-cols-[50px_1fr_18px] sm:grid-cols-[64px_1fr_24px] items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
                  H-bonds
                </span>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {[0, 1, 2].map((pos) => {
                    const topBase =
                      mode === 'inspect'
                        ? isStop
                          ? ''
                          : expectedBases[pos]
                        : userAnticodon[pos] ?? '';
                    const bottomBase = mrnaBases[pos];
                    const bonds = isStop
                      ? 0
                      : getBasePairHydrogenBonds(topBase, bottomBase);

                    return (
                      <div
                        key={pos}
                        className="flex flex-col items-center justify-center py-0.5"
                      >
                        {isStop ? (
                          <span className="text-[10px] font-mono text-red-600 dark:text-red-400 font-semibold">
                            No pair
                          </span>
                        ) : bonds > 0 ? (
                          <>
                            <div
                              className="flex items-center justify-center gap-1.5 h-6"
                              aria-hidden="true"
                            >
                              {Array.from({ length: bonds }).map((_, bIdx) => (
                                <span
                                  key={bIdx}
                                  className={`w-0.5 h-full border-l-2 border-dashed ${
                                    bonds === 3
                                      ? 'border-sky-600 dark:border-sky-400'
                                      : 'border-amber-600 dark:border-amber-400'
                                  }`}
                                />
                              ))}
                            </div>
                            <span
                              className={`text-[10px] font-mono font-semibold tabular-nums ${
                                bonds === 3
                                  ? 'text-sky-800 dark:text-sky-300'
                                  : 'text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {bonds} H-bonds
                            </span>
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center h-9 text-[10px] font-mono text-slate-500 dark:text-slate-500">
                            <span>···</span>
                            <span>waiting</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <span aria-hidden="true" />
              </div>

              {/* Row 3: mRNA Codon (5' -> 3') */}
              <div className="grid grid-cols-[50px_1fr_18px] sm:grid-cols-[64px_1fr_24px] items-center gap-1.5 sm:gap-2">
                <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                  mRNA
                  <span className="block font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    5&prime; &rarr; 3&prime;
                  </span>
                </span>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {mrnaBases.map((base, pos) => {
                    const style = BASE_STYLES[base];
                    const isWobble = pos === 2;
                    return (
                      <div key={pos} className="flex flex-col items-center">
                        <div
                          className={`w-full h-11 rounded-lg border-2 font-mono text-base font-bold flex items-center justify-center ${
                            isStart
                              ? 'bg-emerald-700 text-white border-emerald-800'
                              : isStop
                                ? 'bg-red-700 text-white border-red-800'
                                : `${style.bg} ${style.text} ${style.border}`
                          }`}
                        >
                          {base}
                        </div>
                        <span
                          className={`text-[10px] font-mono mt-1 ${
                            isWobble
                              ? 'text-sky-800 dark:text-sky-300 font-semibold'
                              : 'text-slate-500 dark:text-slate-500'
                          }`}
                        >
                          {isWobble ? 'Pos 3 (wobble)' : `Pos ${pos + 1}`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-right">
                  3&prime;
                </span>
              </div>
            </div>
          </div>

          {/* Prev / Next Codon Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => selectCodonIndex(safeIdx - 1)}
              disabled={safeIdx === 0}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              Codon {current.codonIndex} / {totalCodons}
            </span>

            <button
              type="button"
              onClick={() => selectCodonIndex(safeIdx + 1)}
              disabled={safeIdx >= totalCodons - 1}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Side: Interactive Controls (Practice Mode) or Deep Biology Context (Inspect Mode) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between gap-4">
          {mode === 'practice' ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                  Hands-on Base-Pairing Drill
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                  {isStop
                    ? `What binds to mRNA codon ${current.codon}?`
                    : isPracticeComplete
                      ? `Perfect match! tRNA 3′-${expectedAnticodon}-5′ docked.`
                      : `Pick the tRNA base that pairs with mRNA position ${activeSlot + 1} (${mrnaBases[activeSlot]}):`}
                </p>
              </div>

              {/* A / U / C / G Touch Keypad */}
              <div className="grid grid-cols-4 gap-2">
                {RNA_BASE_CHOICES.map((base) => {
                  const style = BASE_STYLES[base];
                  return (
                    <button
                      key={base}
                      type="button"
                      disabled={isPracticeComplete}
                      onClick={() => handleChooseBase(base)}
                      className={`min-h-[48px] min-w-[44px] rounded-lg border-2 font-mono text-base font-bold transition-transform active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-sky-600 ${style.bg} ${style.text} ${style.border} hover:brightness-95 dark:hover:brightness-110`}
                    >
                      {base}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isPracticeComplete}
                onClick={handleMatchReleaseFactor}
                className="w-full min-h-[44px] px-3 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                No tRNA — Bind Release Factor (Stop codon)
              </button>

              {practiceError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-amber-950 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 rounded-lg px-3 py-2"
                >
                  {practiceError}
                </p>
              )}

              {isPracticeComplete && (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {isStop
                        ? `Correct! ${current.codon} triggers Release Factor termination.`
                        : `Correct! 3′-${expectedAnticodon}-5′ delivers ${current.entry.name} (${current.entry.three}).`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {safeIdx < totalCodons - 1 && (
                      <button
                        type="button"
                        onClick={() => selectCodonIndex(safeIdx + 1)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-xs font-semibold text-white bg-emerald-700 dark:bg-emerald-600 rounded-lg hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                      >
                        <span>Next codon</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetPracticeCodon}
                      className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-lg hover:bg-emerald-100 dark:hover:bg-slate-700 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retry codon</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pairing Breakdown · Codon {current.codonIndex}
                </div>
                <div className="text-base font-bold text-slate-950 dark:text-white mt-1">
                  {isStop
                    ? `Stop Codon (${current.codon})`
                    : `${current.entry.name} (${current.entry.three} / ${current.entry.one})`}
                </div>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex items-baseline justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <dt className="text-slate-600 dark:text-slate-400 font-medium">mRNA codon (5&prime;&rarr;3&prime;)</dt>
                  <dd className="font-mono font-bold text-slate-950 dark:text-white">{current.codon}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <dt className="text-slate-600 dark:text-slate-400 font-medium">
                    tRNA anticodon (3&prime;&rarr;5&prime;)
                  </dt>
                  <dd className="font-mono font-bold text-sky-900 dark:text-sky-300">
                    {isStop ? 'None (Release factor)' : expectedAnticodon}
                  </dd>
                </div>
                {!isStop && (
                  <div className="flex items-baseline justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-600 dark:text-slate-400 font-medium">Total hydrogen bonds</dt>
                    <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {mrnaBases.reduce(
                        (sum, b, i) =>
                          sum + getBasePairHydrogenBonds(b, expectedBases[i]),
                        0,
                      )}{' '}
                      H-bonds across 3 pairs
                    </dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <dt className="text-slate-600 dark:text-slate-400 font-medium">DNA coding triplet</dt>
                  <dd className="font-mono text-slate-800 dark:text-slate-200">{current.dnaCodon}</dd>
                </div>
              </dl>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-lg p-3">
                <strong className="font-semibold text-slate-800 dark:text-slate-100">Wobble rule note:</strong>{' '}
                {isStart
                  ? 'AUG is the universal start codon and pairs strictly with initiator tRNA (3′-UAC-5′) carrying Methionine.'
                  : isStop
                    ? 'Release factors mimic the shape of a tRNA inside the ribosome A-site and trigger hydrolysis to release the finished protein.'
                    : 'Positions 1 and 2 require strict Watson–Crick pairing, while Position 3 (the wobble base) allows flexible pairing—explaining why silent mutations often occur at the 3rd letter.'}
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Antiparallel fit: 5&prime;&rarr;3&prime; mRNA pairs with 3&prime;&rarr;5&prime; tRNA</span>
            {mode === 'inspect' && (
              <button
                type="button"
                onClick={() => {
                  setMode('practice');
                  handleResetPracticeCodon();
                }}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 underline underline-offset-2 rounded-lg focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                Try matching it yourself
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
