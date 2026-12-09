import { Pause, Play, RotateCcw, SkipForward, StepForward } from 'lucide-react';
import type { TranslationResult } from '../biology.ts';
import { BASE_STYLES } from '../theme.ts';

interface TranscriptionSectionProps {
  translation: TranslationResult;
  transcribedCount: number;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStep: () => void;
  onReset: () => void;
  onShowAll: () => void;
}

export function TranscriptionSection({
  translation,
  transcribedCount,
  isPlaying,
  onPlay,
  onPause,
  onStep,
  onReset,
  onShowAll,
}: TranscriptionSectionProps) {
  const { dna, template, mrna, startIndex, startPosition1Based, stopCodon } =
    translation;
  const total = dna.length;
  const isComplete = transcribedCount >= total;
  const stopStart = stopCodon ? stopCodon.rnaStartIndex : -1;

  return (
    <section
      id="transcribe"
      aria-labelledby="transcribe-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="transcribe-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
          >
            2. Transcription: DNA to mRNA
          </h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            In <strong className="font-semibold text-slate-800">transcription</strong>, the
            cell copies a gene into <strong className="font-semibold text-slate-800">mRNA</strong>{' '}
            (messenger RNA) using the template strand as a guide. The finished mRNA
            matches the 5&prime;&rarr;3&prime; coding strand, except every{' '}
            <span className="font-mono font-semibold text-amber-800">T</span> (thymine)
            becomes <span className="font-mono font-semibold text-orange-800">U</span>{' '}
            (uracil).
          </p>
        </div>

        {/* Playback controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isPlaying ? (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Pause className="w-4 h-4" aria-hidden="true" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{isComplete ? 'Replay' : 'Play'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStep}
            disabled={isComplete}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <StepForward className="w-4 h-4" aria-hidden="true" />
            <span>Step</span>
          </button>

          {!isComplete && (
            <button
              type="button"
              onClick={onShowAll}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
              <span>Finish</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            aria-label="Reset transcription to base 0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Progress readout */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-medium text-slate-800 tabular-nums">
            Transcribed {transcribedCount} of {total} bases
          </span>
          <span>
            {translation.hasStartCodon
              ? `First start codon (AUG) begins at base ${startPosition1Based}`
              : 'No start codon (ATG / AUG) in this strand'}
          </span>
        </div>

        {/* Progress bar */}
        <div
          className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={transcribedCount}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Transcription progress"
        >
          <div
            className="h-full bg-sky-600 transition-all duration-150"
            style={{ width: `${total > 0 ? (transcribedCount / total) * 100 : 0}%` }}
          />
        </div>

        {/* Wrapping base-by-base alignment grid (never overflows horizontally) */}
        <div className="flex flex-wrap gap-y-4 gap-x-1.5 pt-1">
          {dna.split('').map((codingBase, idx) => {
            const templateBase = template[idx];
            const mrnaBase = mrna[idx];
            const isRevealed = idx < transcribedCount;
            const isCurrent = idx === transcribedCount - 1;
            const isTU = codingBase === 'T';
            const inStartCodon =
              startIndex !== -1 && idx >= startIndex && idx < startIndex + 3;
            const inStopCodon =
              stopStart !== -1 && idx >= stopStart && idx < stopStart + 3;
            const codingStyle = BASE_STYLES[codingBase];
            const templateStyle = BASE_STYLES[templateBase];
            const mrnaStyle = BASE_STYLES[mrnaBase];

            return (
              <div
                key={idx}
                className={`flex flex-col items-center w-[42px] sm:w-[46px] rounded-lg py-1.5 px-1 border transition-colors ${
                  isCurrent
                    ? 'border-sky-600 bg-sky-50/70'
                    : inStartCodon && isRevealed
                      ? 'border-emerald-300 bg-emerald-50/35'
                      : inStopCodon && isRevealed
                        ? 'border-red-300 bg-red-50/35'
                        : 'border-slate-200/80 bg-slate-50/40'
                }`}
              >
                <span className="text-[10px] font-mono text-slate-400 tabular-nums mb-1">
                  {idx + 1}
                </span>

                {/* Coding strand base */}
                <span
                  title={`Coding strand (5'->3') base ${idx + 1}: ${codingBase}`}
                  className={`w-7 h-7 flex items-center justify-center rounded font-mono text-xs font-semibold border ${codingStyle.bg} ${codingStyle.text} ${codingStyle.border}`}
                >
                  {codingBase}
                </span>

                {/* Template strand base */}
                <span
                  title={`Template strand (3'->5') base ${idx + 1}: ${templateBase}`}
                  className={`w-7 h-6 mt-1 flex items-center justify-center rounded font-mono text-[11px] font-medium border opacity-85 ${templateStyle.bg} ${templateStyle.text} ${templateStyle.border}`}
                >
                  {templateBase}
                </span>

                {/* Arrow / T->U indicator */}
                <span
                  className={`text-[10px] font-mono my-0.5 leading-none ${
                    isRevealed && isTU
                      ? 'text-orange-700 font-semibold'
                      : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                >
                  {isRevealed ? (isTU ? 'T→U' : '↓') : '·'}
                </span>

                {/* mRNA base */}
                <span
                  title={
                    isRevealed
                      ? `mRNA (5'->3') base ${idx + 1}: ${mrnaBase}`
                      : 'Not transcribed yet'
                  }
                  className={`w-7 h-7 flex items-center justify-center rounded font-mono text-xs font-bold border transition-opacity ${
                    isRevealed
                      ? `${mrnaStyle.bg} ${mrnaStyle.text} ${mrnaStyle.border}`
                      : 'bg-white text-slate-300 border-dashed border-slate-300'
                  }`}
                >
                  {isRevealed ? mrnaBase : '–'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Row key */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
          <span>
            <strong className="font-semibold text-slate-800">Top row:</strong> DNA coding
            strand (5&prime;&rarr;3&prime;)
          </span>
          <span>
            <strong className="font-semibold text-slate-800">Middle row:</strong> DNA
            template strand (3&prime;&rarr;5&prime;)
          </span>
          <span>
            <strong className="font-semibold text-slate-800">Bottom row:</strong> mRNA
            (5&prime;&rarr;3&prime;)
          </span>
        </div>

        {/* Grouped mRNA codons summary */}
        {transcribedCount > 0 && (
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-slate-800">mRNA (5&prime;&rarr;3&prime;):</span>
            <span className="font-mono text-slate-900 break-all">
              {mrna.slice(0, transcribedCount)}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
