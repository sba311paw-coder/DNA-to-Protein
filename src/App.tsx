import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
} from 'lucide-react';
import {
  CODON_TABLE,
  PRACTICE_SCENARIOS,
  READY_EXAMPLES,
  calculateGcContent,
  calculateProteinProperties,
  calculatePurinePyrimidineStats,
  formatFastaExport,
  formatProteinOne,
  formatProteinThree,
  getTemplateStrand,
  isScenarioSolved,
  matchesCodonFilter,
  translateDna,
  validateDnaStrand,
  type MutationComparison,
  type PracticeScenario,
} from './biology.ts';
import { AminoAcidPkaTable } from './components/AminoAcidPkaTable.tsx';
import { AminoFilterBar, type AminoGroupFilter } from './components/AminoFilterBar.tsx';
import { LabReportView } from './components/LabReportView.tsx';
import { MutationQuizSection } from './components/MutationQuizSection.tsx';
import { MutationSection } from './components/MutationSection.tsx';
import { PracticeMissions } from './components/PracticeMissions.tsx';
import { ProteinViewer } from './components/ProteinViewer.tsx';
import { PurinePyrimidineChart } from './components/PurinePyrimidineChart.tsx';
import { QuizSection } from './components/QuizSection.tsx';
import { RibosomeSlidePlayer } from './components/RibosomeSlidePlayer.tsx';
import { TranscriptionSection } from './components/TranscriptionSection.tsx';
import { TrnaMatchingView } from './components/TrnaMatchingView.tsx';
import {
  playBaseChime,
  playToggleOnChime,
  primeTranscriptionAudio,
  type ChimeRole,
} from './transcriptionAudio.ts';

const RNA_BASES_ORDER = ['U', 'C', 'A', 'G'] as const;
const SOLVED_STORAGE_KEY = 'dna-to-protein-lab-solved-v1';

function loadSolvedScenarioIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(SOLVED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((item): item is string => typeof item === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export default function App() {
  const [rawInput, setRawInput] = useState<string>(READY_EXAMPLES[0].dna);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedBead, setSelectedBead] = useState<number | null>(null);
  const [showCodonTable, setShowCodonTable] = useState(false);
  const [showPkaTable, setShowPkaTable] = useState(false);
  const [aminoQuery, setAminoQuery] = useState('');
  const [aminoGroupFilter, setAminoGroupFilter] = useState<AminoGroupFilter>('all');
  const [codonTableInChainOnly, setCodonTableInChainOnly] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportedFasta, setExportedFasta] = useState(false);
  const [showLabReport, setShowLabReport] = useState(false);
  const [activeMutation, setActiveMutation] = useState<MutationComparison | null>(
    null,
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    PRACTICE_SCENARIOS[0].id,
  );
  const [solvedScenarioIds, setSolvedScenarioIds] = useState<Set<string>>(() =>
    loadSolvedScenarioIds(),
  );
  const copyTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
    };
  }, []);

  const validation = useMemo(() => validateDnaStrand(rawInput), [rawInput]);

  const translation = useMemo(() => {
    if (!validation.valid) return null;
    return translateDna(validation.cleaned);
  }, [validation]);

  const proteinProps = useMemo(() => {
    if (!translation || !translation.hasStartCodon) return null;
    return calculateProteinProperties(translation.aminoAcids);
  }, [translation]);

  const gcStats = useMemo(() => {
    if (!translation) return null;
    return calculateGcContent(translation.dna);
  }, [translation]);

  const purineStats = useMemo(() => {
    if (!translation) return null;
    return calculatePurinePyrimidineStats(translation.dna);
  }, [translation]);

  const isAminoFilterActive =
    aminoQuery.trim().length > 0 || aminoGroupFilter !== 'all';

  const highlightedAminoIndices = useMemo(() => {
    const matched = new Set<number>();
    if (!translation || !isAminoFilterActive) return matched;
    translation.aminoAcids.forEach((item, idx) => {
      if (matchesCodonFilter(item.entry, aminoQuery, aminoGroupFilter)) {
        matched.add(idx);
      }
    });
    return matched;
  }, [translation, isAminoFilterActive, aminoQuery, aminoGroupFilter]);

  const highlightStop = useMemo(() => {
    if (!translation || !isAminoFilterActive || !translation.stopCodon) {
      return false;
    }
    return matchesCodonFilter(
      translation.stopCodon.entry,
      aminoQuery,
      aminoGroupFilter,
    );
  }, [translation, isAminoFilterActive, aminoQuery, aminoGroupFilter]);

  const activeCodonSet = useMemo(() => {
    const set = new Set<string>();
    if (translation) {
      for (const c of translation.codons) {
        set.add(c.codon);
      }
    }
    return set;
  }, [translation]);

  const matchingTableCodonsCount = useMemo(() => {
    let count = 0;
    for (const entry of Object.values(CODON_TABLE)) {
      if (codonTableInChainOnly && !activeCodonSet.has(entry.codon)) {
        continue;
      }
      if (matchesCodonFilter(entry, aminoQuery, aminoGroupFilter)) {
        count += 1;
      }
    }
    return count;
  }, [aminoQuery, aminoGroupFilter, codonTableInChainOnly, activeCodonSet]);

  // Step-by-step transcription playback state
  const [transcribedCount, setTranscribedCount] = useState<number>(
    READY_EXAMPLES[0].dna.length,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(1);
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Sync transcription count cleanly whenever valid DNA changes
  const activeDna = validation.valid ? validation.cleaned : '';
  const [lastValidDna, setLastValidDna] = useState<string>(activeDna);
  if (activeDna !== lastValidDna) {
    setLastValidDna(activeDna);
    setTranscribedCount(activeDna.length);
    setIsPlaying(false);
    setSelectedBead(null);
    setActiveMutation(null);
    setAminoQuery('');
    setAminoGroupFilter('all');
  }

  const triggerChimeForBase = (baseIndex: number) => {
    if (!soundEnabled || !translation) return;
    if (baseIndex < 0 || baseIndex >= translation.mrna.length) return;

    const mrnaBase = translation.mrna[baseIndex];
    const dnaBase = translation.dna[baseIndex];
    const isStartComplete =
      translation.startIndex !== -1 && baseIndex === translation.startIndex + 2;
    const isStopComplete =
      translation.stopCodon !== null &&
      baseIndex === translation.stopCodon.rnaStartIndex + 2;

    const role: ChimeRole = isStartComplete
      ? 'start'
      : isStopComplete
        ? 'stop'
        : dnaBase === 'T'
          ? 'tu'
          : 'normal';

    playBaseChime(mrnaBase, role, playbackSpeed);
  };

  useEffect(() => {
    if (!isPlaying || !translation) return;
    if (transcribedCount >= translation.dna.length) {
      setIsPlaying(false);
      return;
    }
    const stepDelayMs = Math.round(280 / playbackSpeed);
    const nextBaseIndex = transcribedCount;
    const timer = window.setTimeout(() => {
      if (soundEnabled) {
        const mrnaBase = translation.mrna[nextBaseIndex];
        const dnaBase = translation.dna[nextBaseIndex];
        const isStartComplete =
          translation.startIndex !== -1 &&
          nextBaseIndex === translation.startIndex + 2;
        const isStopComplete =
          translation.stopCodon !== null &&
          nextBaseIndex === translation.stopCodon.rnaStartIndex + 2;
        const role: ChimeRole = isStartComplete
          ? 'start'
          : isStopComplete
            ? 'stop'
            : dnaBase === 'T'
              ? 'tu'
              : 'normal';
        playBaseChime(mrnaBase, role, playbackSpeed);
      }
      setTranscribedCount((c) => Math.min(c + 1, translation.dna.length));
    }, stepDelayMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, transcribedCount, translation, playbackSpeed, soundEnabled]);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playToggleOnChime();
      }
      return next;
    });
  };

  const handlePlay = () => {
    if (!translation) return;
    if (soundEnabled) {
      primeTranscriptionAudio();
    }
    if (transcribedCount >= translation.dna.length || transcribedCount === 0) {
      setTranscribedCount(1);
      triggerChimeForBase(0);
    }
    setIsPlaying(true);
  };

  const handlePause = () => setIsPlaying(false);

  const handleStep = () => {
    if (!translation) return;
    setIsPlaying(false);
    if (transcribedCount < translation.dna.length) {
      if (soundEnabled) {
        primeTranscriptionAudio();
      }
      triggerChimeForBase(transcribedCount);
      setTranscribedCount((c) => Math.min(c + 1, translation.dna.length));
    }
  };

  const handleResetTranscription = () => {
    setIsPlaying(false);
    setTranscribedCount(0);
  };

  const handleShowAllTranscription = () => {
    if (!translation) return;
    setIsPlaying(false);
    setTranscribedCount(translation.dna.length);
  };

  const handlePickExample = (dna: string) => {
    setRawInput(dna);
  };

  const handleCopyDna = async () => {
    const textToCopy = validation.valid ? validation.cleaned : rawInput.trim();
    if (!textToCopy) return;

    let didCopy = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy) {
      const helper = document.createElement('textarea');
      helper.value = textToCopy;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        didCopy = document.execCommand('copy');
      } finally {
        document.body.removeChild(helper);
      }
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  const templatePreview = validation.valid
    ? getTemplateStrand(validation.cleaned)
    : '';

  const activeExample = READY_EXAMPLES.find(
    (ex) => validation.valid && ex.dna === validation.cleaned,
  );

  const activeScenario = useMemo(() => {
    if (!activeScenarioId) return null;
    const found = PRACTICE_SCENARIOS.find((s) => s.id === activeScenarioId) ?? null;
    if (!found || !validation.valid || validation.cleaned !== found.dna) {
      return null;
    }
    return found;
  }, [activeScenarioId, validation]);

  const isActiveScenarioSolvedNow = useMemo(() => {
    if (!activeScenario) return false;
    return isScenarioSolved(activeScenario, activeMutation);
  }, [activeScenario, activeMutation]);

  useEffect(() => {
    if (!activeScenario || !isActiveScenarioSolvedNow) return;
    setSolvedScenarioIds((prev) => {
      if (prev.has(activeScenario.id)) return prev;
      const next = new Set(prev);
      next.add(activeScenario.id);
      try {
        window.localStorage.setItem(
          SOLVED_STORAGE_KEY,
          JSON.stringify(Array.from(next)),
        );
      } catch {
        // Ignore storage quota errors in restricted browsing modes
      }
      return next;
    });
  }, [activeScenario, isActiveScenarioSolvedNow]);

  const handleSelectScenario = (scenario: PracticeScenario) => {
    setActiveScenarioId(scenario.id);
    setRawInput(scenario.dna);
  };

  const handleExportFasta = () => {
    if (!translation) return;
    const label = activeScenario
      ? activeScenario.id
      : activeExample
        ? activeExample.id
        : 'custom_sequence';
    const fastaText = formatFastaExport(translation, label);
    const blob = new Blob([fastaText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${label}.fasta`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setExportedFasta(true);
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
    }
    exportTimerRef.current = window.setTimeout(() => {
      setExportedFasta(false);
      exportTimerRef.current = null;
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Main app shell (hidden during print when Lab Report modal is open) */}
      <div className={`flex-1 flex flex-col ${showLabReport ? 'print:hidden' : ''}`}>
      {/* Top Bar: strict 3-zone single-row contract */}
      <header className="sticky top-0 z-30 bg-white/95 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <a
            href="#input"
            className="inline-flex items-center min-h-[44px] min-w-[44px] text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DNA to Protein Lab
          </a>

          <nav
            aria-label="Lab sections"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#scenarios"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Scenarios
            </a>
            <a
              href="#input"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Input
            </a>
            <a
              href="#transcribe"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Transcribe
            </a>
            <a
              href="#translate"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Translate
            </a>
            <a
              href="#mutate"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mutate
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#quiz"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3.5 sm:px-4 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Quick Check
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
        {/* Intro + Live Central Dogma Pipeline */}
        <section className="space-y-6">
          <div className="max-w-3xl space-y-2.5">
            <h1
              className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Turn a DNA strand into mRNA and a protein, then practice real mutations
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Explore guided high school and college genetics scenarios or type your own
              DNA sequence. Spot the highlighted start codon, step through transcription,
              inspect the 3D amino-acid chain, and test silent, missense, nonsense, and
              frameshift edits hands-on.
            </p>
            <p className="text-xs text-slate-500">
              Simplification note: Real eukaryotic genes also contain introns that are
              spliced out before translation, and finished proteins fold into complex 3D
              shapes.
            </p>
          </div>

          {translation && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-xl p-4">
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-semibold text-slate-500">
                  DNA Coding · 5&prime;&rarr;3&prime;
                </div>
                <div className="font-mono text-sm text-slate-900 truncate tabular-nums">
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span className="text-slate-400">
                          {translation.dna.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <span className="bg-emerald-100 text-emerald-950 font-bold px-1 rounded border border-emerald-400">
                        ATG
                      </span>
                      <span>{translation.dna.slice(translation.startIndex + 3)}</span>
                    </>
                  ) : (
                    translation.dna
                  )}
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {gcStats ? `${gcStats.gcPercent.toFixed(1)}% GC · ` : ''}
                  {translation.hasStartCodon
                    ? `Start ATG at #${translation.startPosition1Based}`
                    : 'No start codon (ATG)'}
                </div>
              </div>

              <div className="space-y-1 min-w-0 sm:border-l sm:border-slate-200 sm:pl-4">
                <div className="text-xs font-semibold text-slate-500">
                  mRNA · 5&prime;&rarr;3&prime;
                </div>
                <div className="font-mono text-sm text-slate-900 truncate">
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span className="text-slate-400">
                          {translation.mrna.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <span className="bg-emerald-100 text-emerald-950 font-bold px-1 rounded border border-emerald-400">
                        AUG
                      </span>
                      <span>{translation.mrna.slice(translation.startIndex + 3)}</span>
                    </>
                  ) : (
                    translation.mrna
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  Every T transcribed to U · {translation.codons.length} codons read
                </div>
              </div>

              <div className="space-y-1 min-w-0 sm:border-l sm:border-slate-200 sm:pl-4">
                <div className="text-xs font-semibold text-slate-500">
                  Translated Protein
                </div>
                <div className="text-sm font-semibold text-slate-950 truncate">
                  {translation.hasStartCodon
                    ? formatProteinThree(translation)
                    : 'No protein made'}
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {translation.hasStartCodon
                    ? `${translation.aminoAcids.length} residues · ${
                        translation.reachedStopCodon
                          ? `Stop at ${translation.stopCodon?.codon}`
                          : 'No stop codon reached'
                      }`
                    : 'Add ATG to begin translation'}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Guided High School & College Practice Scenarios */}
        <PracticeMissions
          activeScenarioId={activeScenario?.id ?? null}
          solvedIds={solvedScenarioIds}
          isActiveSolvedNow={isActiveScenarioSolvedNow}
          onSelectScenario={handleSelectScenario}
        />

        {/* Step 1: DNA Input */}
        <section
          id="input"
          aria-labelledby="input-heading"
          className="scroll-mt-20 space-y-5"
        >
          <div className="max-w-2xl">
            <h2
              id="input-heading"
              className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
            >
              1. Enter or pick a DNA coding strand
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Enter the <strong className="font-semibold text-slate-800">coding strand</strong>{' '}
              from 5&prime; to 3&prime; using A, C, G, and T. Upper or lower case and
              spaces are fine. Beneath it, the app builds the matching{' '}
              <strong className="font-semibold text-slate-800">template strand</strong>{' '}
              (3&prime; to 5&prime;, where A pairs with T and C pairs with G).
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
            {/* 4 Ready Examples */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Ready examples (tap to load):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {READY_EXAMPLES.map((ex) => {
                  const isActive = validation.valid && validation.cleaned === ex.dna;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handlePickExample(ex.dna)}
                      aria-pressed={isActive}
                      className={`min-h-[44px] text-left px-3.5 py-2.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        isActive
                          ? 'bg-sky-50 border-sky-600 text-slate-950'
                          : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-sm font-semibold leading-snug">
                        {ex.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                        {ex.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
              {activeExample && (
                <p className="text-xs text-sky-900 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                  {activeExample.hint}
                </p>
              )}
            </div>

            {/* Text input */}
            <div className="space-y-2">
              <label
                htmlFor="dna-input"
                className="block text-sm font-semibold text-slate-800"
              >
                DNA coding strand (5&prime; &rarr; 3&prime;)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="dna-input"
                  type="text"
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  spellCheck={false}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  placeholder="Example: ATGGCCTAA"
                  aria-invalid={!validation.valid}
                  aria-describedby="dna-input-help"
                  className={`flex-1 min-h-[48px] px-3.5 py-2.5 font-mono text-base tracking-wider rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    validation.valid
                      ? 'border-slate-300 focus:border-sky-600 focus:ring-sky-600/20'
                      : 'border-red-500 focus:border-red-600 focus:ring-red-600/20'
                  }`}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyDna}
                    disabled={rawInput.trim().length === 0}
                    aria-live="polite"
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      copied
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copy DNA</span>
                      </>
                    )}
                  </button>
                  {rawInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawInput('');
                        setCopied(false);
                      }}
                      className="min-h-[48px] px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div id="dna-input-help">
                {!validation.valid ? (
                  <p
                    className="text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                    role="alert"
                  >
                    {validation.error}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 tabular-nums">
                    {validation.cleaned.length} bases valid · Spaces ignored, lowercase
                    converted to uppercase automatically.
                  </p>
                )}
              </div>
            </div>

            {/* Annotated coding & template strands with START codon highlight */}
            {validation.valid && translation && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    Annotated DNA strands (Coding 5&prime;&rarr;3&prime; &amp; Template 3&prime;&rarr;5&prime;)
                  </span>
                  <span className="text-slate-600">
                    {translation.hasStartCodon ? (
                      <>
                        <strong className="font-semibold text-emerald-800">
                          START (ATG)
                        </strong>{' '}
                        at base #{translation.startPosition1Based} · A&harr;T, C&harr;G
                      </>
                    ) : (
                      'No start codon (ATG) found · A↔T, C↔G'
                    )}
                  </span>
                </div>

                {/* Coding strand with highlighted ATG start codon and optional stop codon */}
                <div className="font-mono text-sm tracking-wider text-slate-900 break-all leading-relaxed">
                  <span className="text-slate-500 mr-2 select-none">5&prime;</span>
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span
                          title="5' UTR bases before the start codon (skipped during translation)"
                          className="text-slate-400"
                        >
                          {translation.dna.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <mark className="bg-emerald-100 text-emerald-950 font-bold px-1 py-0.5 rounded border border-emerald-500">
                        {translation.dna.slice(
                          translation.startIndex,
                          translation.startIndex + 3,
                        )}
                      </mark>
                      {translation.reachedStopCodon && translation.stopCodon ? (
                        <>
                          <span>
                            {translation.dna.slice(
                              translation.startIndex + 3,
                              translation.stopCodon.rnaStartIndex,
                            )}
                          </span>
                          <mark className="bg-red-100 text-red-900 font-bold px-1 py-0.5 rounded border border-red-300">
                            {translation.dna.slice(
                              translation.stopCodon.rnaStartIndex,
                              translation.stopCodon.rnaStartIndex + 3,
                            )}
                          </mark>
                          <span>
                            {translation.dna.slice(
                              translation.stopCodon.rnaStartIndex + 3,
                            )}
                          </span>
                        </>
                      ) : (
                        <span>{translation.dna.slice(translation.startIndex + 3)}</span>
                      )}
                    </>
                  ) : (
                    translation.dna
                  )}
                  <span className="text-slate-500 ml-2 select-none">3&prime;</span>
                </div>

                {/* Template strand directly underneath with matching TAC highlight */}
                <div className="font-mono text-sm tracking-wider text-slate-700 break-all leading-relaxed pt-1 border-t border-slate-200/80">
                  <span className="text-slate-500 mr-2 select-none">3&prime;</span>
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span className="text-slate-400">
                          {templatePreview.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <span className="bg-emerald-50 text-emerald-900 font-semibold px-1 py-0.5 rounded border border-emerald-300">
                        {templatePreview.slice(
                          translation.startIndex,
                          translation.startIndex + 3,
                        )}
                      </span>
                      <span>{templatePreview.slice(translation.startIndex + 3)}</span>
                    </>
                  ) : (
                    templatePreview
                  )}
                  <span className="text-slate-500 ml-2 select-none">5&prime;</span>
                </div>

                {/* GC Content Meter + Purines vs. Pyrimidines Composition Sparkline */}
                {gcStats && purineStats && (
                  <div className="pt-3 border-t border-slate-200/80 grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5 items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-800">GC Content:</span>
                          <span className="font-mono font-bold text-sky-900 tabular-nums">
                            {gcStats.gcPercent.toFixed(1)}%
                          </span>
                          <span className="text-slate-500 font-mono tabular-nums">
                            ({gcStats.gcCount} G/C · {gcStats.atCount} A/T)
                          </span>
                        </div>
                        <span className="font-semibold text-slate-700">
                          {gcStats.stabilityLabel}
                        </span>
                      </div>

                      <div
                        className="h-2 w-full rounded-full bg-amber-200 overflow-hidden flex"
                        role="meter"
                        aria-label="GC content percentage"
                        aria-valuenow={Math.round(gcStats.gcPercent)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="h-full bg-sky-600 transition-[width] duration-300 ease-out"
                          style={{ width: `${gcStats.gcPercent}%` }}
                        />
                      </div>

                      <p className="text-[11px] text-slate-600">{gcStats.bondNote}</p>
                    </div>

                    <div className="lg:border-l lg:border-slate-200/80 lg:pl-5">
                      <PurinePyrimidineChart stats={purineStats} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Steps 2, 3, and 4 require a valid DNA strand */}
        {translation && (
          <>
            {/* Step 2: Transcription */}
            <TranscriptionSection
              translation={translation}
              transcribedCount={transcribedCount}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              soundEnabled={soundEnabled}
              onPlaybackSpeedChange={setPlaybackSpeed}
              onToggleSound={handleToggleSound}
              onPlay={handlePlay}
              onPause={handlePause}
              onStep={handleStep}
              onReset={handleResetTranscription}
              onShowAll={handleShowAllTranscription}
            />

            {/* Step 3: Translation & 3D/2D Protein Viewer */}
            <section
              id="translate"
              aria-labelledby="translate-heading"
              className="scroll-mt-20 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h2
                    id="translate-heading"
                    className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
                  >
                    3. Translation: mRNA to Protein
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    In <strong className="font-semibold text-slate-800">translation</strong>,
                    a ribosome reads mRNA in 3-letter groups called{' '}
                    <strong className="font-semibold text-slate-800">codons</strong>. It
                    begins at the first <span className="font-mono font-semibold">AUG</span>{' '}
                    (Methionine), links matching{' '}
                    <strong className="font-semibold text-slate-800">amino acids</strong>{' '}
                    into a chain, and stops at{' '}
                    <span className="font-mono font-semibold">UAA</span>,{' '}
                    <span className="font-mono font-semibold">UAG</span>, or{' '}
                    <span className="font-mono font-semibold">UGA</span>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowLabReport(true)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>Lab Report</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportFasta}
                    aria-live="polite"
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      exportedFasta
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {exportedFasta ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>FASTA downloaded</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Export FASTA</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Translation summary bar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                {translation.hasStartCodon ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-sm text-slate-700 flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">
                          Starts at base {translation.startPosition1Based}:
                        </span>
                        <span className="font-mono text-slate-900 inline-flex flex-wrap items-center gap-1">
                          {translation.codons.map((c, idx) => {
                            const isMatch =
                              isAminoFilterActive &&
                              (c.entry.isStop
                                ? highlightStop
                                : highlightedAminoIndices.has(idx));
                            const isDimmed = isAminoFilterActive && !isMatch;
                            return (
                              <span
                                key={`${c.codonIndex}-${c.rnaStartIndex}`}
                                className={`transition-all ${
                                  isMatch
                                    ? 'bg-sky-100 text-sky-950 font-bold px-1.5 py-0.5 rounded border border-sky-500 ring-2 ring-sky-400/50'
                                    : idx === 0
                                      ? `bg-emerald-100 text-emerald-950 font-bold px-1.5 py-0.5 rounded border border-emerald-400 ${isDimmed ? 'opacity-40' : ''}`
                                      : c.entry.isStop
                                        ? `bg-red-100 text-red-900 font-bold px-1.5 py-0.5 rounded border border-red-300 ${isDimmed ? 'opacity-40' : ''}`
                                        : isDimmed
                                          ? 'opacity-35'
                                          : ''
                                }`}
                              >
                                {c.codon}
                              </span>
                            );
                          })}
                        </span>
                        {translation.leftoverBases && (
                          <span className="font-mono text-amber-800 font-semibold">
                            + {translation.leftoverBases}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-600">
                        {translation.reachedStopCodon
                          ? `Stop codon: ${translation.stopCodon?.codon}`
                          : 'No stop codon reached'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-slate-500 mr-1.5">3-letter chain:</span>
                        {isAminoFilterActive ? (
                          <span className="font-semibold text-slate-950">
                            {translation.aminoAcids.map((item, idx) => {
                              const isMatch = highlightedAminoIndices.has(idx);
                              return (
                                <span key={`${item.codonIndex}-${idx}`}>
                                  {idx > 0 && (
                                    <span className="text-slate-400">-</span>
                                  )}
                                  <span
                                    className={
                                      isMatch
                                        ? 'bg-sky-100 text-sky-950 px-1 py-0.5 rounded border border-sky-400 font-bold'
                                        : 'text-slate-400'
                                    }
                                  >
                                    {item.entry.three}
                                  </span>
                                </span>
                              );
                            })}
                          </span>
                        ) : (
                          <span className="font-semibold text-slate-950">
                            {formatProteinThree(translation)}
                          </span>
                        )}
                        <span className="text-slate-600">
                          {translation.reachedStopCodon
                            ? ', then stop'
                            : ', no stop codon reached'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 mr-1.5">1-letter code:</span>
                        {isAminoFilterActive ? (
                          <span className="font-mono font-semibold text-slate-900">
                            {translation.aminoAcids.map((item, idx) => {
                              const isMatch = highlightedAminoIndices.has(idx);
                              return (
                                <span
                                  key={`${item.codonIndex}-${idx}`}
                                  className={
                                    isMatch
                                      ? 'inline-block bg-sky-100 text-sky-950 px-0.5 rounded font-bold ring-1 ring-sky-400'
                                      : 'text-slate-400'
                                  }
                                >
                                  {item.entry.one}
                                </span>
                              );
                            })}
                          </span>
                        ) : (
                          <span className="font-mono font-semibold text-slate-900">
                            {formatProteinOne(translation)}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-slate-900">
                    {translation.statusMessage}
                  </p>
                )}
              </div>

              {/* Protein Properties Summary Card */}
              {proteinProps && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Protein properties
                    </h3>
                    <span className="text-xs text-slate-500">
                      Estimated for an unmodified linear chain
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600">
                        Total residues
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950">
                        {proteinProps.residueCount}{' '}
                        <span className="text-sm font-sans font-medium text-slate-600">
                          {proteinProps.residueCount === 1 ? 'residue' : 'residues'}
                        </span>
                      </dd>
                      <p className="text-xs text-slate-500">
                        Amino acids linked in the chain
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600">
                        Molecular weight
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950">
                        {proteinProps.molecularWeightDa >= 1000
                          ? `${proteinProps.molecularWeightKda.toFixed(2)} kDa`
                          : `${proteinProps.molecularWeightDa.toFixed(1)} Da`}
                      </dd>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {proteinProps.molecularWeightDa >= 1000
                          ? `${proteinProps.molecularWeightDa.toFixed(1)} Da average mass`
                          : `${proteinProps.molecularWeightKda.toFixed(3)} kDa average mass`}
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600">
                        Estimated isoelectric point (pI)
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950">
                        pH {proteinProps.isoelectricPoint.toFixed(2)}
                      </dd>
                      <div className="text-xs text-slate-500">
                        <p>pH where the chain has zero net charge</p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowPkaTable(true);
                            window.setTimeout(() => {
                              document
                                .getElementById('pka-table')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }, 50);
                          }}
                          className="inline-flex items-center min-h-[44px] min-w-[44px] px-2 -ml-2 text-xs font-semibold text-sky-700 hover:text-sky-900 underline underline-offset-2 rounded-md focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          View pKa table
                        </button>
                      </div>
                    </div>
                  </dl>
                </div>
              )}

              {/* Animated Ribosome Slide */}
              <RibosomeSlidePlayer
                translation={translation}
                onActiveAminoChange={setSelectedBead}
              />

              {/* Interactive tRNA Anticodon Matching View */}
              <TrnaMatchingView
                translation={translation}
                selectedCodonIndex={selectedBead}
                onSelectCodon={setSelectedBead}
              />

              {/* Search & Filter Bar for Protein Chain & Codon Table */}
              {translation.hasStartCodon && (
                <AminoFilterBar
                  query={aminoQuery}
                  onQueryChange={setAminoQuery}
                  groupFilter={aminoGroupFilter}
                  onGroupFilterChange={setAminoGroupFilter}
                  aminoAcids={translation.aminoAcids}
                  matchedChainCount={highlightedAminoIndices.size}
                  matchedStop={highlightStop}
                  totalChainCount={translation.aminoAcids.length}
                  inputId="protein-chain-search"
                />
              )}

              {/* 3D / 2D Protein Bead Viewer */}
              <ProteinViewer
                aminoAcids={translation.aminoAcids}
                reachedStopCodon={translation.reachedStopCodon}
                stopCodon={translation.stopCodon}
                hasStartCodon={translation.hasStartCodon}
                statusMessage={translation.statusMessage}
                leftoverBases={translation.leftoverBases}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                selectedIndex={selectedBead}
                onSelectBead={setSelectedBead}
                highlightedIndices={highlightedAminoIndices}
                highlightStop={highlightStop}
                filterActive={isAminoFilterActive}
              />

              {/* Collapsible Standard 64-Codon Table with Search & Filter */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCodonTable((v) => !v)}
                  aria-expanded={showCodonTable}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span>Standard 64-codon table reference</span>
                    {(isAminoFilterActive || codonTableInChainOnly) && (
                      <span className="text-xs font-mono font-semibold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded tabular-nums">
                        {matchingTableCodonsCount} / 64 shown
                      </span>
                    )}
                  </span>
                  {showCodonTable ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                </button>

                {showCodonTable && (
                  <div className="px-4 pb-4 border-t border-slate-200 pt-3 space-y-3">
                    <AminoFilterBar
                      compact
                      query={aminoQuery}
                      onQueryChange={setAminoQuery}
                      groupFilter={aminoGroupFilter}
                      onGroupFilterChange={setAminoGroupFilter}
                      aminoAcids={translation.aminoAcids}
                      matchedChainCount={highlightedAminoIndices.size}
                      matchedStop={highlightStop}
                      totalChainCount={translation.aminoAcids.length}
                      inChainOnly={codonTableInChainOnly}
                      onInChainOnlyChange={setCodonTableInChainOnly}
                      matchingTableCodonsCount={matchingTableCodonsCount}
                      inputId="codon-table-search"
                    />

                    <p className="text-xs text-slate-500">
                      Tap any codon below to spotlight all matching amino acids in the
                      protein chain above. Codons in blue appear in your current strand.
                    </p>

                    {matchingTableCodonsCount === 0 ? (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                        No codons match your current search and filter.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {RNA_BASES_ORDER.map((first) => {
                          const matchingKeys = RNA_BASES_ORDER.flatMap((second) =>
                            RNA_BASES_ORDER.map((third) => `${first}${second}${third}`),
                          ).filter((key) => {
                            if (codonTableInChainOnly && !activeCodonSet.has(key)) {
                              return false;
                            }
                            return matchesCodonFilter(
                              CODON_TABLE[key],
                              aminoQuery,
                              aminoGroupFilter,
                            );
                          });

                          return (
                            <div
                              key={first}
                              className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-slate-200 pb-1">
                                <span>Starts with {first}</span>
                                <span className="font-mono font-normal text-slate-400 tabular-nums">
                                  {matchingKeys.length}
                                </span>
                              </div>
                              {matchingKeys.length === 0 ? (
                                <p className="text-xs text-slate-400 py-2">
                                  No matches
                                </p>
                              ) : (
                                <div className="grid grid-cols-2 gap-1 font-mono text-xs tabular-nums">
                                  {matchingKeys.map((key) => {
                                    const entry = CODON_TABLE[key];
                                    const isActiveCodon = activeCodonSet.has(key);
                                    const targetToken = entry.isStop
                                      ? 'stop'
                                      : entry.three;
                                    const isExactFilterTarget =
                                      aminoQuery.trim().toLowerCase() ===
                                        targetToken.toLowerCase() ||
                                      aminoQuery.trim().toUpperCase().replace(/T/g, 'U') ===
                                        key;

                                    return (
                                      <button
                                        key={key}
                                        type="button"
                                        onClick={() => {
                                          if (isExactFilterTarget) {
                                            setAminoQuery('');
                                          } else {
                                            setAminoGroupFilter('all');
                                            setAminoQuery(targetToken);
                                          }
                                        }}
                                        aria-pressed={isExactFilterTarget}
                                        title={`Highlight all ${entry.name} (${entry.three}) residues in the protein chain`}
                                        className={`flex items-center justify-between min-h-[44px] min-w-[44px] px-2 py-1.5 rounded border text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                                          isExactFilterTarget
                                            ? 'bg-sky-700 text-white border-sky-800 font-bold'
                                            : isActiveCodon
                                              ? 'bg-sky-100 text-sky-950 border-sky-300 font-semibold hover:bg-sky-200/80'
                                              : 'bg-white text-slate-700 border-transparent hover:border-slate-300 hover:bg-slate-100'
                                        }`}
                                      >
                                        <span>{key}</span>
                                        <span>
                                          {entry.isStop
                                            ? 'Stop'
                                            : `${entry.three} (${entry.one})`}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Collapsible Amino Acid pKa & Ionization Reference Table */}
              <AminoAcidPkaTable
                aminoAcids={translation.aminoAcids}
                isOpen={showPkaTable}
                onToggle={() => setShowPkaTable((v) => !v)}
                activeQuery={aminoQuery}
                onHighlightAmino={(threeLetter) => {
                  setAminoGroupFilter('all');
                  setAminoQuery(threeLetter);
                }}
              />
            </section>

            {/* Step 4: Mutation Mode */}
            <MutationSection
              dna={translation.dna}
              originalTranslation={translation}
              activeScenario={activeScenario}
              isScenarioSolvedNow={isActiveScenarioSolvedNow}
              onComparisonChange={setActiveMutation}
              onOpenReport={() => setShowLabReport(true)}
            />
          </>
        )}

        {/* Interactive Mutation Diagnosis Quiz */}
        <MutationQuizSection
          onLoadInLab={(dna) => {
            setRawInput(dna);
            document
              .getElementById('input')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {/* Step 5: 5-Question Check */}
        <QuizSection />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>DNA to Protein Lab v0.1 · Standard genetic code</span>
          <span>Works without a network connection once loaded · No accounts, no tracking · MIT License</span>
        </div>
      </footer>
      </div>

      {showLabReport && translation && (
        <LabReportView
          translation={translation}
          sequenceTitle={
            activeScenario
              ? activeScenario.title
              : activeExample
                ? activeExample.title
                : 'Custom DNA sequence'
          }
          mutationComparison={activeMutation}
          onClose={() => setShowLabReport(false)}
        />
      )}
    </div>
  );
}
