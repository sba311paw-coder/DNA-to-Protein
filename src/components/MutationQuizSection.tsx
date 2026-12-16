import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  Lightbulb,
  RotateCcw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import {
  MUTATION_QUIZ_CHALLENGES,
  compareMutation,
  formatProteinThree,
  generateRandomMutationChallenge,
  type MutationComparison,
  type MutationQuizChallenge,
  type MutationQuizClass,
} from '../biology.ts';
import { BASE_STYLES, MUTATION_STYLES } from '../theme.ts';

interface MutationQuizSectionProps {
  onLoadInLab: (dna: string) => void;
}

interface QuizOptionMeta {
  value: MutationQuizClass;
  label: string;
  cue: string;
}

const QUIZ_OPTIONS: readonly QuizOptionMeta[] = [
  {
    value: 'silent',
    label: 'Silent',
    cue: 'Same amino acid sequence',
  },
  {
    value: 'missense',
    label: 'Missense',
    cue: 'Changes one amino acid',
  },
  {
    value: 'nonsense',
    label: 'Nonsense',
    cue: 'Introduces an early Stop codon',
  },
  {
    value: 'frameshift',
    label: 'Frameshift',
    cue: 'Shifts downstream 3-letter codons',
  },
] as const;

interface AttemptRecord {
  picked: MutationQuizClass;
  correct: boolean;
}

function getHintText(
  challenge: MutationQuizChallenge,
  comparison: MutationComparison,
): string {
  const { operation } = challenge;
  if (operation.type === 'insert' || operation.type === 'delete') {
    const action = operation.type === 'insert' ? 'added' : 'removed';
    return `1 base was ${action}. Because 1 is not a multiple of 3, every downstream 3-letter codon shifts how bases are grouped.`;
  }

  const codonIdx = Math.floor(operation.index / 3);
  const origCodon = comparison.original.mrna.slice(codonIdx * 3, codonIdx * 3 + 3);
  const mutCodon = comparison.mutated.mrna.slice(codonIdx * 3, codonIdx * 3 + 3);
  return `Look up mRNA codon #${codonIdx + 1} (${origCodon} → ${mutCodon}) in the Codon Table above. Check whether it encodes the same amino acid, a different amino acid, or a Stop signal.`;
}

function splitTriplets(seq: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < seq.length; i += 3) {
    out.push(seq.slice(i, i + 3));
  }
  return out;
}

interface BaseStripProps {
  sequence: string;
  highlightIndex: number | null;
  highlightMode: 'substitute-orig' | 'substitute-mut' | 'delete' | 'insert';
  isRna?: boolean;
}

function BaseStrip({
  sequence,
  highlightIndex,
  highlightMode,
  isRna = false,
}: BaseStripProps) {
  const triplets = splitTriplets(sequence);

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-xs sm:text-sm">
      {triplets.map((triplet, codonIdx) => {
        const startIdx = codonIdx * 3;
        const codonAffected =
          highlightIndex !== null &&
          (highlightMode === 'insert' || highlightMode === 'delete'
            ? startIdx + triplet.length > highlightIndex
            : highlightIndex >= startIdx && highlightIndex < startIdx + 3);

        return (
          <span
            key={codonIdx}
            className={`inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 border ${
              codonAffected
                ? highlightMode === 'insert' || highlightMode === 'delete'
                  ? 'border-purple-300 dark:border-purple-700 bg-purple-50/70 dark:bg-purple-950/50'
                  : 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60'
            }`}
          >
            {triplet.split('').map((base, offset) => {
              const idx = startIdx + offset;
              const isExact = highlightIndex === idx;
              const style = BASE_STYLES[base] ?? {
                bg: 'bg-slate-100 dark:bg-slate-800',
                text: 'text-slate-800 dark:text-slate-200',
                border: 'border-slate-300 dark:border-slate-700',
                name: base,
              };

              let exactClasses = `${style.bg} ${style.text} ${style.border}`;
              if (isExact) {
                if (highlightMode === 'delete') {
                  exactClasses =
                    'bg-red-100 dark:bg-red-950 text-red-900 dark:text-red-200 border-red-500 ring-2 ring-red-300 dark:ring-red-700 line-through font-bold';
                } else if (highlightMode === 'insert') {
                  exactClasses =
                    'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-300 dark:ring-purple-700 font-bold';
                } else if (highlightMode === 'substitute-mut') {
                  exactClasses =
                    'bg-amber-500 text-white border-amber-700 ring-2 ring-amber-300 dark:ring-amber-700 font-bold';
                } else {
                  exactClasses =
                    'bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-200 border-amber-500 ring-2 ring-amber-300 dark:ring-amber-700 font-bold';
                }
              }

              return (
                <span
                  key={idx}
                  title={`${isRna ? 'mRNA' : 'DNA'} base #${idx + 1}: ${style.name}`}
                  className={`inline-flex items-center justify-center w-6 h-6 rounded border text-xs font-semibold ${exactClasses}`}
                >
                  {base}
                </span>
              );
            })}
          </span>
        );
      })}
    </div>
  );
}

export function MutationQuizSection({ onLoadInLab }: MutationQuizSectionProps) {
  const [curatedIndex, setCuratedIndex] = useState(0);
  const [randomChallenge, setRandomChallenge] =
    useState<MutationQuizChallenge | null>(null);
  const [attempts, setAttempts] = useState<Record<string, AttemptRecord>>({});
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const activeChallenge: MutationQuizChallenge =
    randomChallenge ?? MUTATION_QUIZ_CHALLENGES[curatedIndex];

  const comparison = useMemo(
    () => compareMutation(activeChallenge.dna, activeChallenge.operation),
    [activeChallenge],
  );

  const expectedClass = comparison.classification as MutationQuizClass;
  const activeAttempt = attempts[activeChallenge.id];
  const isAnswered = activeAttempt !== undefined;

  const totalAttempted = Object.keys(attempts).length;
  const totalCorrect = Object.values(attempts).filter((a) => a.correct).length;

  const handleAnswer = (picked: MutationQuizClass) => {
    if (isAnswered) return;
    const isCorrect = picked === expectedClass;
    setAttempts((prev) => ({
      ...prev,
      [activeChallenge.id]: { picked, correct: isCorrect },
    }));
    setStreak((prev) => (isCorrect ? prev + 1 : 0));
  };

  const handleSelectCurated = (idx: number) => {
    setRandomChallenge(null);
    setCuratedIndex(idx);
    setShowHint(false);
  };

  const handleNext = () => {
    setShowHint(false);
    if (randomChallenge) {
      setRandomChallenge(generateRandomMutationChallenge(randomChallenge.id));
      return;
    }
    const nextIdx = (curatedIndex + 1) % MUTATION_QUIZ_CHALLENGES.length;
    setCuratedIndex(nextIdx);
  };

  const handleRandomCase = () => {
    setShowHint(false);
    const next = generateRandomMutationChallenge(activeChallenge.id);
    // Clear previous attempt if the random pool picks a previously answered ID
    setAttempts((prev) => {
      if (!(next.id in prev)) return prev;
      const copy = { ...prev };
      delete copy[next.id];
      return copy;
    });
    setRandomChallenge(next);
  };

  const handleResetQuiz = () => {
    setAttempts({});
    setStreak(0);
    setRandomChallenge(null);
    setCuratedIndex(0);
    setShowHint(false);
  };

  const origHighlightIdx =
    activeChallenge.operation.type === 'insert'
      ? null
      : activeChallenge.operation.index;
  const mutHighlightIdx =
    activeChallenge.operation.type === 'delete'
      ? null
      : activeChallenge.operation.index;

  const origHighlightMode =
    activeChallenge.operation.type === 'delete'
      ? 'delete'
      : 'substitute-orig';
  const mutHighlightMode =
    activeChallenge.operation.type === 'insert'
      ? 'insert'
      : 'substitute-mut';

  const expectedStyle = MUTATION_STYLES[expectedClass];
  const expectedMeta = QUIZ_OPTIONS.find((o) => o.value === expectedClass);

  return (
    <section
      id="mutation-quiz"
      aria-labelledby="mutation-quiz-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="mutation-quiz-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            Mutation Diagnosis Quiz
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect the DNA &amp; mRNA change below and diagnose whether the mutation is{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">silent</strong>,{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">missense</strong>,{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">nonsense</strong>, or{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">frameshift</strong> before
            revealing the translated protein.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg tabular-nums">
            Score: {totalCorrect}/{totalAttempted}
          </span>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg tabular-nums">
              <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>{streak} streak</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleRandomCase}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-700 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Shuffle className="w-4 h-4" aria-hidden="true" />
            <span>Random case</span>
          </button>
          {totalAttempted > 0 && (
            <button
              type="button"
              onClick={handleResetQuiz}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Case Stepper */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Mutation quiz cases"
      >
        {MUTATION_QUIZ_CHALLENGES.map((item, idx) => {
          const rec = attempts[item.id];
          const isCurrent = !randomChallenge && curatedIndex === idx;

          let stateClass =
            'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
          if (isCurrent) {
            stateClass =
              'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500 font-semibold';
          } else if (rec?.correct) {
            stateClass =
              'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/50';
          } else if (rec && !rec.correct) {
            stateClass =
              'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50';
          }

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => handleSelectCurated(idx)}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm rounded-lg border transition-colors tabular-nums focus-visible:outline-2 focus-visible:outline-sky-600 ${stateClass}`}
            >
              <span>Case {idx + 1}</span>
              {rec?.correct && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${isCurrent ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'}`}
                  aria-hidden="true"
                />
              )}
              {rec && !rec.correct && (
                <XCircle
                  className={`w-3.5 h-3.5 ${isCurrent ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'}`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}

        {randomChallenge && (
          <span className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-semibold rounded-lg border bg-sky-700 text-white border-sky-800">
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Random Case</span>
          </span>
        )}
      </div>

      {/* Active Challenge Card */}
      <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {randomChallenge
                ? 'Bonus random challenge'
                : `Case ${curatedIndex + 1} of ${MUTATION_QUIZ_CHALLENGES.length}`}
            </p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {activeChallenge.title}
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
              <strong className="font-semibold text-slate-900 dark:text-slate-100">Edit applied:</strong>{' '}
              {activeChallenge.editDescription}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            aria-expanded={showHint}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              showHint
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{showHint ? 'Hide hint' : 'Show hint'}</span>
          </button>
        </div>

        {showHint && (
          <div className="rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-sm text-amber-950 dark:text-amber-100 leading-relaxed">
            <strong className="font-semibold">Hint: </strong>
            {getHintText(activeChallenge, comparison)}
          </div>
        )}

        {/* Original vs Mutated DNA & mRNA comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Original Sequence
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {comparison.originalDna.length} bases
              </span>
            </div>

            <div className="space-y-2">
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Coding DNA (5&apos;→3&apos;)
                </p>
                <BaseStrip
                  sequence={comparison.originalDna}
                  highlightIndex={origHighlightIdx}
                  highlightMode={origHighlightMode}
                />
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  mRNA codons (5&apos;→3&apos;)
                </p>
                <BaseStrip
                  sequence={comparison.original.mrna}
                  highlightIndex={origHighlightIdx}
                  highlightMode={origHighlightMode}
                  isRna
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Mutated Sequence
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {comparison.mutatedDna.length} bases
              </span>
            </div>

            <div className="space-y-2">
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Coding DNA (5&apos;→3&apos;)
                </p>
                <BaseStrip
                  sequence={comparison.mutatedDna}
                  highlightIndex={mutHighlightIdx}
                  highlightMode={mutHighlightMode}
                />
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  mRNA codons (5&apos;→3&apos;)
                </p>
                <BaseStrip
                  sequence={comparison.mutated.mrna}
                  highlightIndex={mutHighlightIdx}
                  highlightMode={mutHighlightMode}
                  isRna
                />
              </div>
            </div>
          </div>
        </div>

        {/* 4 Diagnosis Choices */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            What type of mutation is this?
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {QUIZ_OPTIONS.map((opt) => {
              const style = MUTATION_STYLES[opt.value];
              const isPicked = activeAttempt?.picked === opt.value;
              const isCorrectChoice = opt.value === expectedClass;

              let cardClasses =
                'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-400 dark:hover:border-slate-600';
              if (isAnswered) {
                if (isCorrectChoice) {
                  cardClasses =
                    'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 border-emerald-500 ring-1 ring-emerald-400';
                } else if (isPicked) {
                  cardClasses = 'bg-red-50 dark:bg-red-950/50 text-red-950 dark:text-red-100 border-red-400 dark:border-red-700';
                } else {
                  cardClasses =
                    'bg-slate-50/70 dark:bg-slate-950/50 text-slate-600 dark:text-slate-500 border-slate-200 dark:border-slate-800';
                }
              }

              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleAnswer(opt.value)}
                  aria-pressed={isPicked}
                  className={`flex items-start gap-3 min-h-[56px] p-3 text-left rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 disabled:cursor-default ${cardClasses}`}
                >
                  <span
                    className={`w-7 h-7 rounded-md border font-mono text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 ${style.bg} ${style.text} ${style.border}`}
                    aria-hidden="true"
                  >
                    {style.symbol}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">
                      {opt.label}
                    </span>
                    <span className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      {opt.cue}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Post-answer Protein Reveal & Explanation */}
        <AnimatePresence mode="wait">
          {isAnswered && (
            <motion.div
              key={activeChallenge.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22 }}
              className="space-y-4 pt-1"
            >
              <div
                role="status"
                className={`rounded-xl border p-4 space-y-3 ${
                  activeAttempt.correct
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                    : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {activeAttempt.correct ? (
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-5 h-5 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">
                        {activeAttempt.correct
                          ? 'Correct diagnosis!'
                          : `Not quite — this is a ${expectedMeta?.label ?? expectedClass} mutation.`}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${expectedStyle.bg} ${expectedStyle.text} ${expectedStyle.border}`}
                      >
                        <span aria-hidden="true">{expectedStyle.symbol}</span>
                        <span>{expectedMeta?.label ?? expectedClass}</span>
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{comparison.summary}</p>
                    {comparison.sickleCellNote && (
                      <p className="text-xs leading-relaxed bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200">
                        {comparison.sickleCellNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Before vs. After Protein Reveal */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Original Protein ({comparison.original.aminoAcids.length}{' '}
                      {comparison.original.aminoAcids.length === 1 ? 'aa' : 'aa'})
                    </p>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 break-words">
                      {formatProteinThree(comparison.original)}
                      {comparison.original.reachedStopCodon &&
                        comparison.original.stopCodon && (
                          <span className="text-slate-500 dark:text-slate-400 font-normal">
                            {' '}
                            → Stop ({comparison.original.stopCodon.codon})
                          </span>
                        )}
                    </p>
                  </div>

                  <div className="rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Mutated Protein ({comparison.mutated.aminoAcids.length}{' '}
                      {comparison.mutated.aminoAcids.length === 1 ? 'aa' : 'aa'})
                    </p>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 break-words">
                      {formatProteinThree(comparison.mutated)}
                      {comparison.mutated.reachedStopCodon &&
                      comparison.mutated.stopCodon ? (
                        <span className="text-red-700 dark:text-red-400 font-semibold">
                          {' '}
                          → Stop ({comparison.mutated.stopCodon.codon})
                        </span>
                      ) : (
                        <span className="text-purple-700 dark:text-purple-300 font-normal">
                          {' '}
                          (no stop codon reached
                          {comparison.mutated.leftoverBases
                            ? `, +${comparison.mutated.leftoverBases} leftover`
                            : ''}
                          )
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onLoadInLab(activeChallenge.dna)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  <span>Load sequence in 3D Lab</span>
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-slate-900 dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <span>
                    {randomChallenge
                      ? 'Next random case'
                      : curatedIndex < MUTATION_QUIZ_CHALLENGES.length - 1
                        ? `Next case (Case ${curatedIndex + 2})`
                        : 'Back to Case 1'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </article>
    </section>
  );
}
