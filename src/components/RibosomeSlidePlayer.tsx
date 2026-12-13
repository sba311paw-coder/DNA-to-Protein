import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { getRnaAnticodon, type TranslationResult } from '../biology.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';

type SlideSpeed = 0.5 | 1 | 2;
const SLIDE_SPEEDS: readonly SlideSpeed[] = [0.5, 1, 2] as const;

interface RibosomeSlidePlayerProps {
  translation: TranslationResult;
  onActiveAminoChange?: (aminoIndex: number | null) => void;
}

export function RibosomeSlidePlayer({
  translation,
  onActiveAminoChange,
}: RibosomeSlidePlayerProps) {
  const { codons, hasStartCodon, startIndex, mrna, leftoverBases, reachedStopCodon } =
    translation;
  const totalCodons = codons.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [isSliding, setIsSliding] = useState(false);
  const [speed, setSpeed] = useState<SlideSpeed>(1);
  const [lastDna, setLastDna] = useState(translation.dna);

  // Reset ribosome cleanly when the DNA sequence changes
  if (translation.dna !== lastDna) {
    setLastDna(translation.dna);
    setActiveIndex(0);
    setIsSliding(false);
  }

  // Clamp activeIndex defensively if codons shrink
  const safeIndex = totalCodons > 0 ? Math.min(activeIndex, totalCodons - 1) : 0;
  const currentCodon = totalCodons > 0 ? codons[safeIndex] : null;
  const isAtEnd = totalCodons > 0 && safeIndex >= totalCodons - 1;

  // Step timer while ribosome slide animation is playing
  useEffect(() => {
    if (!isSliding || totalCodons === 0) return;
    if (safeIndex >= totalCodons - 1) {
      setIsSliding(false);
      return;
    }
    const delayMs = Math.round(780 / speed);
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => Math.min(prev + 1, totalCodons - 1));
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isSliding, safeIndex, totalCodons, speed]);

  // Sync highlighted bead in 3D/2D ProteinViewer while sliding or stepping
  const onActiveAminoRef = useRef(onActiveAminoChange);
  onActiveAminoRef.current = onActiveAminoChange;

  useEffect(() => {
    if (!currentCodon) return;
    if (isSliding) {
      if (currentCodon.entry.isStop) {
        onActiveAminoRef.current?.(null);
      } else {
        onActiveAminoRef.current?.(safeIndex);
      }
    }
  }, [safeIndex, isSliding, currentCodon]);

  if (!hasStartCodon || totalCodons === 0 || !currentCodon) {
    return null;
  }

  const handlePlay = () => {
    if (isAtEnd) {
      setActiveIndex(0);
      if (!codons[0].entry.isStop) {
        onActiveAminoChange?.(0);
      }
    } else if (!currentCodon.entry.isStop) {
      onActiveAminoChange?.(safeIndex);
    }
    setIsSliding(true);
  };

  const handlePause = () => {
    setIsSliding(false);
  };

  const handleStep = () => {
    setIsSliding(false);
    if (safeIndex < totalCodons - 1) {
      const next = safeIndex + 1;
      setActiveIndex(next);
      onActiveAminoChange?.(codons[next].entry.isStop ? null : next);
    }
  };

  const handleReset = () => {
    setIsSliding(false);
    setActiveIndex(0);
    onActiveAminoChange?.(null);
  };

  const handleJumpToCodon = (idx: number) => {
    setIsSliding(false);
    setActiveIndex(idx);
    onActiveAminoChange?.(codons[idx].entry.isStop ? null : idx);
  };

  const isStart = safeIndex === 0;
  const isStop = currentCodon.entry.isStop;
  const anticodon = getRnaAnticodon(currentCodon.codon);
  const assembledAcids = codons
    .slice(0, safeIndex + 1)
    .filter((c) => !c.entry.isStop);
  const utrBases = startIndex > 0 ? mrna.slice(0, startIndex) : '';

  const largeSubunitClasses = isStop
    ? 'bg-red-700 border-red-800 text-white'
    : isStart
      ? 'bg-emerald-700 border-emerald-800 text-white'
      : 'bg-sky-700 border-sky-800 text-white';

  const smallSubunitClasses = isStop
    ? 'bg-red-100 dark:bg-red-950/80 border-red-400 dark:border-red-700 text-red-900 dark:text-red-200'
    : isStart
      ? 'bg-emerald-100 dark:bg-emerald-950/80 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
      : 'bg-sky-100 dark:bg-sky-950/80 border-sky-300 dark:border-sky-700 text-sky-900 dark:text-sky-200';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Ribosome Slide Animation (5&prime; &rarr; 3&prime;)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Watch the ribosome glide one codon (3 bases) at a time, pairing each tRNA
            anticodon to grow the peptide chain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isSliding ? (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePlay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAtEnd ? 'Replay Slide' : 'Slide Ribosome'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleStep}
            disabled={isAtEnd}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Step</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            aria-label="Reset ribosome to first AUG start codon"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <div
            className="inline-flex flex-wrap items-center p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg"
            role="group"
            aria-label="Ribosome slide speed"
          >
            {SLIDE_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                aria-pressed={speed === s}
                className={`min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  speed === s
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live ribosome decoding banner */}
      <div
        aria-live="polite"
        className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg border text-xs transition-colors duration-300 ${
          isStop
            ? 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-700 text-red-950 dark:text-red-200'
            : isStart
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200'
              : 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-950 dark:text-sky-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 font-medium min-w-0">
          <span className="font-mono font-bold tabular-nums">
            Codon {currentCodon.codonIndex} of {totalCodons}:
          </span>
          <span className="font-mono font-bold">{currentCodon.codon}</span>
          {isStop ? (
            <span>
              &rarr; <strong>Release factor binds</strong> — translation terminates and
              releases the finished chain.
            </span>
          ) : (
            <span>
              &rarr; tRNA anticodon{' '}
              <strong className="font-mono">3&prime;-{anticodon}-5&prime;</strong> delivers{' '}
              <strong>
                {currentCodon.entry.name} ({currentCodon.entry.three} /{' '}
                {currentCodon.entry.one})
              </strong>
              {isStart ? ' (Start codon)' : ''}.
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] opacity-80 tabular-nums">
          mRNA bases {currentCodon.rnaStartIndex + 1}–{currentCodon.rnaStartIndex + 3}
        </span>
      </div>

      {/* Wrapping Ribosome + mRNA Codon Grid (never scrolls horizontally on 360px phones) */}
      <div className="rounded-lg bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 space-y-3">
        {/* Track endpoints & optional 5' UTR / leftover markers */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
              5&prime; &rarr; 3&prime; mRNA reading frame
            </span>
            {utrBases && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] text-slate-500 dark:text-slate-400"
                title="5' UTR skipped before first AUG"
              >
                <span>5&prime; UTR:</span>
                <span className="break-all">{utrBases}</span>
              </span>
            )}
          </div>
          {leftoverBases && !reachedStopCodon && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 font-mono text-[11px] font-semibold text-amber-900 dark:text-amber-200"
              title="Incomplete trailing bases (fewer than 3)"
            >
              Leftover: +{leftoverBases}
            </span>
          )}
        </div>

        {/* Wrapping codon track with smooth spring-gliding Large 60S & Small 40S subunits */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-x-2 gap-y-4">
          {codons.map((c, idx) => {
            const isActive = idx === safeIndex;
            const isTranslated = idx < safeIndex;
            const isStartCodon = idx === 0;
            const isStopCodon = c.entry.isStop;

            return (
              <div
                key={`${c.codonIndex}-${c.rnaStartIndex}`}
                className="flex flex-col items-stretch min-w-0"
              >
                {/* Large 60S Ribosomal Subunit lane */}
                <div className="h-[58px] mb-1.5 flex items-end justify-center">
                  {isActive && (
                    <motion.div
                      layoutId="ribosome-large-subunit"
                      aria-hidden="true"
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 26,
                        mass: 0.9,
                      }}
                      className={`w-full h-[56px] rounded-t-[22px] rounded-b-lg border-2 shadow-md flex flex-col items-center justify-center px-1 transition-colors duration-300 ${largeSubunitClasses}`}
                    >
                      <span className="text-[9px] uppercase tracking-wider font-semibold opacity-85 leading-none">
                        {isStop ? 'Release' : 'Large 60S'}
                      </span>
                      <span className="text-[11px] font-bold leading-tight mt-0.5 truncate max-w-full">
                        {isStop
                          ? 'Stop (*)'
                          : `${currentCodon.entry.three} (${currentCodon.entry.one})`}
                      </span>
                      <span className="font-mono text-[10px] opacity-90 leading-none mt-0.5 truncate max-w-full">
                        {isStop ? 'No tRNA' : `tRNA ${anticodon}`}
                      </span>
                    </motion.div>
                  )}
                </div>

                {/* mRNA Codon Tile (always >= 44x44px) */}
                <div className="relative flex items-center">
                  <div
                    className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 bg-slate-300 dark:bg-slate-700 rounded-full"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => handleJumpToCodon(idx)}
                    aria-current={isActive ? 'step' : undefined}
                    aria-label={`Slide ribosome to codon ${c.codonIndex}: ${c.codon} (${c.entry.name})`}
                    className={`relative z-10 w-full min-w-[44px] min-h-[54px] rounded-lg border-2 px-1.5 py-1.5 flex flex-col items-center justify-center transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                      isActive
                        ? isStopCodon
                          ? 'bg-red-50 dark:bg-red-950/70 border-red-600 dark:border-red-400 ring-2 ring-red-400/50 shadow-sm scale-[1.03]'
                          : isStartCodon
                            ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-400/50 shadow-sm scale-[1.03]'
                            : 'bg-sky-50 dark:bg-sky-950/70 border-sky-600 dark:border-sky-400 ring-2 ring-sky-400/45 shadow-sm scale-[1.03]'
                        : isTranslated
                          ? isStartCodon
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100'
                          : isStopCodon
                            ? 'bg-white dark:bg-slate-900 border-red-300/80 dark:border-red-800 text-red-900 dark:text-red-300 hover:bg-red-50/50 dark:hover:bg-red-950/40'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-none tabular-nums">
                      {isStartCodon
                        ? 'C1 · START'
                        : isStopCodon
                          ? `C${c.codonIndex} · STOP`
                          : `C${c.codonIndex}`}
                    </span>
                    <span className="font-mono text-sm font-bold tracking-wider mt-1 text-slate-950 dark:text-white">
                      {c.codon}
                    </span>
                  </button>
                </div>

                {/* Small 40S Ribosomal Subunit lane */}
                <div className="h-[28px] mt-1.5 flex items-start justify-center">
                  {isActive && (
                    <motion.div
                      layoutId="ribosome-small-subunit"
                      aria-hidden="true"
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 26,
                        mass: 0.9,
                      }}
                      className={`w-full h-[26px] rounded-b-[16px] rounded-t-md border flex items-center justify-center transition-colors duration-300 ${smallSubunitClasses}`}
                    >
                      <span className="text-[10px] font-semibold tracking-tight">
                        Small 40S
                      </span>
                    </motion.div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Growing Polypeptide Chain built as ribosome slides */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          Polypeptide assembled ({assembledAcids.length} of {translation.aminoAcids.length}):
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {assembledAcids.map((item, idx) => {
            const visual = AMINO_GROUP_VISUALS[item.entry.group];
            const isNewest = idx === assembledAcids.length - 1 && !isStop;
            return (
              <motion.span
                key={`${item.codonIndex}-${item.codon}`}
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22 }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono font-semibold ${
                  visual.bgClass
                } ${visual.textClass} ${
                  isNewest
                    ? 'border-slate-900 dark:border-white ring-2 ring-sky-400/50'
                    : visual.borderClass
                }`}
              >
                {item.entry.three} ({item.entry.one})
              </motion.span>
            );
          })}
          {isStop && (
            <motion.span
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
              className="inline-flex items-center px-2 py-0.5 rounded-md border border-red-400 dark:border-red-700 bg-red-100 dark:bg-red-950/70 text-red-900 dark:text-red-200 font-semibold"
            >
              Chain released ({currentCodon.codon})
            </motion.span>
          )}
        </div>
      </div>
    </div>
  );
}
