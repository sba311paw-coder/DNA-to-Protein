import {
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  StepForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TranslationResult } from '../biology.ts';
import { BASE_STYLES } from '../theme.ts';

export type PlaybackSpeed = 0.5 | 1 | 2;

const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [0.5, 1, 2] as const;

interface TranscriptionSectionProps {
  translation: TranslationResult;
  transcribedCount: number;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;
  soundEnabled: boolean;
  onPlaybackSpeedChange: (speed: PlaybackSpeed) => void;
  onToggleSound: () => void;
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
  playbackSpeed,
  soundEnabled,
  onPlaybackSpeedChange,
  onToggleSound,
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

  const activeIdx = transcribedCount > 0 ? transcribedCount - 1 : -1;
  const activeCoding = activeIdx >= 0 ? dna[activeIdx] : '';
  const activeTemplate = activeIdx >= 0 ? template[activeIdx] : '';
  const activeMrna = activeIdx >= 0 ? mrna[activeIdx] : '';
  const activeIsTU = activeCoding === 'T';
  const activeInStart =
    activeIdx >= 0 && startIndex !== -1 && activeIdx >= startIndex && activeIdx < startIndex + 3;
  const activeInStop =
    activeIdx >= 0 && stopStart !== -1 && activeIdx >= stopStart && activeIdx < stopStart + 3;
  const showActiveSpotlight = activeIdx >= 0 && (isPlaying || !isComplete);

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
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            2. Transcription: DNA to mRNA
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            In <strong className="font-semibold text-slate-800 dark:text-slate-200">transcription</strong>, the
            cell copies a gene into <strong className="font-semibold text-slate-800 dark:text-slate-200">mRNA</strong>{' '}
            (messenger RNA) using the template strand as a guide. The finished mRNA
            matches the 5&prime;&rarr;3&prime; coding strand, except every{' '}
            <span className="font-mono font-semibold text-amber-800 dark:text-amber-300">T</span> (thymine)
            becomes <span className="font-mono font-semibold text-orange-800 dark:text-orange-300">U</span>{' '}
            (uracil).
          </p>
        </div>

        {/* Playback controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isPlaying ? (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Pause className="w-4 h-4" aria-hidden="true" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{isComplete ? 'Replay' : 'Play'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStep}
            disabled={isComplete}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <StepForward className="w-4 h-4" aria-hidden="true" />
            <span>Step</span>
          </button>

          {!isComplete && (
            <button
              type="button"
              onClick={onShowAll}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
              <span>Finish</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-sm font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            aria-label="Reset transcription to base 0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={
              soundEnabled
                ? 'Mute transcription base chimes'
                : 'Enable transcription base chimes'
            }
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              soundEnabled
                ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border-sky-400 dark:border-sky-600 hover:bg-sky-100 dark:hover:bg-sky-900/70'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-sky-700 dark:text-sky-300" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'Chime: On' : 'Chime: Off'}</span>
          </button>

          <div
            className="inline-flex items-center p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg"
            role="group"
            aria-label="Transcription playback speed"
          >
            {PLAYBACK_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => onPlaybackSpeedChange(speed)}
                aria-pressed={playbackSpeed === speed}
                className={`min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  playbackSpeed === speed
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress readout */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
            Transcribed {transcribedCount} of {total} bases
          </span>
          <span>
            {translation.hasStartCodon
              ? `First start codon (AUG) begins at base ${startPosition1Based}`
              : 'No start codon (ATG / AUG) in this strand'}
          </span>
        </div>

        {/* Live RNA polymerase step readout */}
        {showActiveSpotlight && (
          <div
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors duration-300 ${
              activeInStart
                ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200'
                : activeInStop
                  ? 'bg-red-50/90 dark:bg-red-950/60 border-red-300 dark:border-red-700 text-red-950 dark:text-red-200'
                  : activeIsTU
                    ? 'bg-orange-50/90 dark:bg-orange-950/60 border-orange-300 dark:border-orange-700 text-orange-950 dark:text-orange-200'
                    : 'bg-sky-50/90 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-950 dark:text-sky-200'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 font-medium">
              <span className="font-semibold">RNA Polymerase</span>
              <span className="font-mono tabular-nums">Base #{activeIdx + 1}:</span>
              <span className="font-mono">
                Template <strong className="font-bold">{activeTemplate}</strong> &rarr; mRNA{' '}
                <strong className="font-bold">{activeMrna}</strong>
              </span>
              {activeIsTU && (
                <span className="font-mono font-semibold text-orange-800 dark:text-orange-300">
                  (RNA uses U where DNA has T)
                </span>
              )}
            </div>
            <span className="font-semibold">
              {activeInStart
                ? 'Reading Start Codon (AUG)'
                : activeInStop
                  ? `Reading Stop Codon (${stopCodon?.codon})`
                  : isPlaying
                    ? `Playing at ${playbackSpeed}x`
                    : 'Paused'}
            </span>
          </div>
        )}

        {/* Smooth progress bar with glowing RNA polymerase leading tip */}
        <div
          className="relative h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={transcribedCount}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Transcription progress"
        >
          <div
            className={`relative h-full bg-gradient-to-r from-sky-600 via-sky-500 to-cyan-400 transition-[width] duration-300 ease-out rounded-full ${
              showActiveSpotlight
                ? 'shadow-[0_0_14px_rgba(14,165,233,0.75)]'
                : ''
            }`}
            style={{ width: `${total > 0 ? (transcribedCount / total) * 100 : 0}%` }}
          >
            {isPlaying && (
              <span
                className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent rnap-progress-sheen pointer-events-none"
                aria-hidden="true"
              />
            )}
          </div>
        </div>

        {/* Wrapping base-by-base alignment grid (never overflows horizontally) */}
        <div className="flex flex-wrap gap-y-4 gap-x-1.5 pt-2">
          {dna.split('').map((codingBase, idx) => {
            const templateBase = template[idx];
            const mrnaBase = mrna[idx];
            const isRevealed = idx < transcribedCount;
            const isCurrent = idx === activeIdx && transcribedCount > 0;
            const isActiveBubble = isCurrent && showActiveSpotlight;
            const distanceBehind = showActiveSpotlight ? activeIdx - idx : -1;
            const isNextTemplate = showActiveSpotlight && idx === activeIdx + 1;
            const isTU = codingBase === 'T';
            const inStartCodon =
              startIndex !== -1 && idx >= startIndex && idx < startIndex + 3;
            const isStartFirst = startIndex !== -1 && idx === startIndex;
            const isBeforeStart = startIndex !== -1 && idx < startIndex;
            const inStopCodon =
              stopStart !== -1 && idx >= stopStart && idx < stopStart + 3;
            const isStopFirst = stopStart !== -1 && idx === stopStart;
            const codingStyle = BASE_STYLES[codingBase];
            const templateStyle = BASE_STYLES[templateBase];
            const mrnaStyle = BASE_STYLES[mrnaBase];

            const glowRgb = inStartCodon
              ? '16, 185, 129'
              : inStopCodon
                ? '239, 68, 68'
                : isTU
                  ? '249, 115, 22'
                  : '14, 165, 233';

            const activeCardClass = inStartCodon
              ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-950/75 -translate-y-1.5 scale-[1.08] z-10 rnap-active-bubble'
              : inStopCodon
                ? 'border-red-500 dark:border-red-400 bg-red-50 dark:bg-red-950/75 -translate-y-1.5 scale-[1.08] z-10 rnap-active-bubble'
                : isTU
                  ? 'border-orange-500 dark:border-orange-400 bg-orange-50/95 dark:bg-orange-950/75 -translate-y-1.5 scale-[1.08] z-10 rnap-active-bubble'
                  : 'border-sky-500 dark:border-sky-400 bg-sky-50 dark:bg-sky-950/75 -translate-y-1.5 scale-[1.08] z-10 rnap-active-bubble';

            const wakeCardClass =
              distanceBehind === 1
                ? 'border-sky-400 dark:border-sky-500 bg-sky-50/70 dark:bg-sky-950/50 shadow-[0_0_16px_-2px_rgba(14,165,233,0.42)] -translate-y-0.5 scale-[1.03]'
                : distanceBehind === 2
                  ? 'border-sky-300/90 dark:border-sky-600/80 bg-sky-50/40 dark:bg-sky-950/30 shadow-[0_0_10px_-2px_rgba(14,165,233,0.24)] scale-[1.01]'
                  : distanceBehind === 3
                    ? 'border-sky-200 dark:border-sky-800/80 bg-sky-50/20 dark:bg-sky-950/20'
                    : isNextTemplate
                      ? 'border-sky-300/80 dark:border-sky-700/80 border-dashed bg-sky-50/30 dark:bg-sky-950/25'
                      : null;

            const idleCardClass =
              wakeCardClass ??
              (inStartCodon
                ? 'border-emerald-500 dark:border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50 ring-1 ring-emerald-400/40'
                : inStopCodon && isRevealed
                  ? 'border-red-400 dark:border-red-700 bg-red-50/60 dark:bg-red-950/40'
                  : isBeforeStart
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/30 opacity-65'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40');

            return (
              <div key={idx} className="flex flex-col items-center">
                {/* Codon role / live RNA polymerase indicator above tile */}
                <span
                  className={`text-[10px] font-semibold tracking-tight h-4 leading-4 transition-colors duration-200 ${
                    isActiveBubble
                      ? inStartCodon
                        ? 'font-mono font-bold text-emerald-700 dark:text-emerald-300'
                        : inStopCodon
                          ? 'font-mono font-bold text-red-700 dark:text-red-300'
                          : isTU
                            ? 'font-mono font-bold text-orange-700 dark:text-orange-300'
                            : 'font-mono font-bold text-sky-700 dark:text-sky-300'
                      : isStartFirst
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : isStopFirst
                          ? 'text-red-700 dark:text-red-400'
                          : isBeforeStart && idx === 0
                            ? 'text-slate-500 dark:text-slate-500'
                            : 'text-transparent select-none'
                  }`}
                >
                  {isActiveBubble
                    ? 'RNAP'
                    : isStartFirst
                      ? 'START'
                      : isStopFirst
                        ? 'STOP'
                        : isBeforeStart && idx === 0
                          ? "5'UTR"
                          : '·'}
                </span>

                <div
                  style={
                    isActiveBubble
                      ? ({ '--rnap-glow-rgb': glowRgb } as Record<string, string>)
                      : undefined
                  }
                  className={`relative flex flex-col items-center w-[42px] sm:w-[46px] rounded-lg py-1.5 px-1 border transition-all duration-300 ease-out will-change-transform ${
                    isActiveBubble
                      ? activeCardClass
                      : isCurrent && isComplete
                        ? inStartCodon
                          ? 'border-emerald-500 dark:border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50'
                          : inStopCodon
                            ? 'border-red-400 dark:border-red-700 bg-red-50/60 dark:bg-red-950/40'
                            : 'border-sky-300 dark:border-sky-700 bg-sky-50/40 dark:bg-sky-950/30'
                        : idleCardClass
                  }`}
                >
                  <span
                    className={`text-[10px] font-mono tabular-nums mb-1 transition-colors duration-200 ${
                      isActiveBubble
                        ? 'text-sky-900 dark:text-sky-200 font-bold'
                        : inStartCodon
                          ? 'text-emerald-800 dark:text-emerald-300 font-semibold'
                          : 'text-slate-500 dark:text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </span>

                  {/* Coding strand base */}
                  <span
                    title={`Coding strand (5'->3') base ${idx + 1}: ${codingBase}${inStartCodon ? ' (Start codon ATG)' : ''}`}
                    className={`w-7 h-7 flex items-center justify-center rounded font-mono text-xs font-semibold border transition-transform duration-300 ease-out ${
                      isActiveBubble ? 'scale-105' : 'scale-100'
                    } ${
                      inStartCodon
                        ? 'bg-emerald-600 text-white border-emerald-700 font-bold'
                        : `${codingStyle.bg} ${codingStyle.text} ${codingStyle.border}`
                    }`}
                  >
                    {codingBase}
                  </span>

                  {/* Template strand base (actively scanned by RNA polymerase) */}
                  <span
                    title={`Template strand (3'->5') base ${idx + 1}: ${templateBase}`}
                    className={`w-7 h-6 mt-1 flex items-center justify-center rounded font-mono text-[11px] font-medium border transition-all duration-300 ease-out ${
                      isActiveBubble
                        ? 'opacity-100 scale-110 font-bold rnap-template-active'
                        : distanceBehind === 1
                          ? 'opacity-100 scale-105 ring-1 ring-sky-400/50'
                          : isNextTemplate
                            ? 'opacity-95 ring-1 ring-sky-300/60 dark:ring-sky-600/60'
                            : 'opacity-85 scale-100'
                    } ${templateStyle.bg} ${templateStyle.text} ${templateStyle.border}`}
                  >
                    {templateBase}
                  </span>

                  {/* Arrow / T->U indicator */}
                  <span
                    className={`text-[10px] font-mono my-0.5 leading-none transition-all duration-300 ease-out ${
                      isActiveBubble
                        ? isTU
                          ? 'text-orange-700 dark:text-orange-300 font-bold rnap-bond-pulse'
                          : inStartCodon
                            ? 'text-emerald-700 dark:text-emerald-300 font-bold rnap-bond-pulse'
                            : inStopCodon
                              ? 'text-red-700 dark:text-red-300 font-bold rnap-bond-pulse'
                              : 'text-sky-700 dark:text-sky-300 font-bold rnap-bond-pulse'
                        : isRevealed && isTU
                          ? 'text-orange-700 dark:text-orange-300 font-semibold'
                          : inStartCodon
                            ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                            : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  >
                    {isRevealed ? (isTU ? 'T→U' : '↓') : '·'}
                  </span>

                  {/* mRNA base */}
                  <span
                    title={
                      isRevealed
                        ? `mRNA (5'->3') base ${idx + 1}: ${mrnaBase}${inStartCodon ? ' (Start codon AUG)' : ''}`
                        : 'Not transcribed yet'
                    }
                    className={`w-7 h-7 flex items-center justify-center rounded font-mono text-xs font-bold border transition-all duration-300 ease-out ${
                      isRevealed
                        ? `opacity-100 ${
                            isActiveBubble
                              ? 'rnap-mrna-pop ring-2 ring-offset-1 dark:ring-offset-slate-900 shadow-[0_0_12px_rgba(var(--rnap-glow-rgb,14,165,233),0.55)]'
                              : distanceBehind === 1
                                ? 'scale-105 shadow-[0_0_8px_rgba(14,165,233,0.3)]'
                                : 'scale-100'
                          } ${
                            inStartCodon
                              ? `bg-emerald-700 text-white border-emerald-800 ${isActiveBubble ? 'ring-emerald-400' : ''}`
                              : `${mrnaStyle.bg} ${mrnaStyle.text} ${mrnaStyle.border} ${
                                  isActiveBubble
                                    ? isTU
                                      ? 'ring-orange-400'
                                      : inStopCodon
                                        ? 'ring-red-400'
                                        : 'ring-sky-400'
                                    : ''
                                }`
                          }`
                        : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-600 border-dashed border-slate-300 dark:border-slate-700 opacity-65 scale-90'
                    }`}
                  >
                    {isRevealed ? mrnaBase : '–'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Row key */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <span>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">Top row:</strong> DNA coding
            strand (5&prime;&rarr;3&prime;)
          </span>
          <span>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">Middle row:</strong> DNA
            template strand (3&prime;&rarr;5&prime;)
          </span>
          <span>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">Bottom row:</strong> mRNA
            (5&prime;&rarr;3&prime;)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
            <strong className="font-semibold text-emerald-900 dark:text-emerald-300">Start codon (ATG &rarr; AUG)</strong>
          </span>
        </div>

        {/* Grouped mRNA codons summary with highlighted start codon & glowing active tip */}
        {transcribedCount > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-slate-800 dark:text-slate-200">mRNA (5&prime;&rarr;3&prime;):</span>
            <span className="font-mono text-slate-900 dark:text-slate-100 break-all tracking-wide">
              {mrna
                .slice(0, transcribedCount)
                .split('')
                .map((base, idx) => {
                  const isTip = idx === activeIdx && showActiveSpotlight;
                  const isWakeTip =
                    showActiveSpotlight && idx >= activeIdx - 2 && idx < activeIdx;
                  const inStart =
                    startIndex !== -1 && idx >= startIndex && idx < startIndex + 3;
                  const beforeStart = startIndex !== -1 && idx < startIndex;
                  const isStartOpen = inStart && idx === startIndex;
                  const isStartClose =
                    inStart && idx === Math.min(startIndex + 2, transcribedCount - 1);

                  return (
                    <span
                      key={idx}
                      className={`inline-block transition-all duration-300 ${
                        isTip
                          ? base === 'U'
                            ? 'bg-orange-200 dark:bg-orange-900 text-orange-950 dark:text-orange-100 font-bold px-0.5 rounded ring-1 ring-orange-400 shadow-[0_0_10px_rgba(249,115,22,0.55)] scale-110'
                            : 'bg-sky-200 dark:bg-sky-900 text-sky-950 dark:text-sky-100 font-bold px-0.5 rounded ring-1 ring-sky-400 shadow-[0_0_10px_rgba(14,165,233,0.55)] scale-110'
                          : isWakeTip
                            ? 'bg-sky-100/80 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 font-semibold rounded'
                            : inStart
                              ? `bg-emerald-100 dark:bg-emerald-900/70 text-emerald-950 dark:text-emerald-200 font-bold border-y border-emerald-400 dark:border-emerald-600 ${
                                  isStartOpen ? 'pl-1 rounded-l border-l' : ''
                                } ${isStartClose ? 'pr-1 rounded-r border-r' : ''}`
                              : beforeStart
                                ? 'text-slate-500 dark:text-slate-500'
                                : ''
                      }`}
                    >
                      {base}
                    </span>
                  );
                })}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

