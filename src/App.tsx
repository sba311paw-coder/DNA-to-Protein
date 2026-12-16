import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Moon,
  Sun,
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
  MAX_DNA_LENGTH,
  isSickleCellMutation,
  limitDnaInput,
  validateDnaStrand,
  type AminoAcidGroup,
  type MutationComparison,
  type PracticeScenario,
} from './biology.ts';
import { AminoAcidPkaTable } from './components/AminoAcidPkaTable.tsx';
import { AminoFilterBar, type AminoGroupFilter } from './components/AminoFilterBar.tsx';
import { BiologyGlossary } from './components/BiologyGlossary.tsx';
import { CentralDogmaCellMap } from './components/CentralDogmaCellMap.tsx';
import { GcContentMeter } from './components/GcContentMeter.tsx';
import { LabReportView } from './components/LabReportView.tsx';
import { LearnFirstPanel } from './components/LearnFirstPanel.tsx';
import { WatchItHappenPanel } from './components/WatchItHappenPanel.tsx';
import { MutationQuizSection } from './components/MutationQuizSection.tsx';
import { MutationSection } from './components/MutationSection.tsx';
import { PracticeMissions } from './components/PracticeMissions.tsx';
import { ProteinViewer, type ProteinViewMode } from './components/ProteinViewer.tsx';
import { PurinePyrimidineChart } from './components/PurinePyrimidineChart.tsx';
import { QuizSection } from './components/QuizSection.tsx';
import { RealStructureExplorer } from './components/RealStructureExplorer.tsx';
import { RestrictionSitesPanel } from './components/RestrictionSitesPanel.tsx';
import { RibosomeSlidePlayer } from './components/RibosomeSlidePlayer.tsx';
import { RnaSecondaryStructureView } from './components/RnaSecondaryStructureView.tsx';
import { TranscriptionSection } from './components/TranscriptionSection.tsx';
import { TrnaMatchingView } from './components/TrnaMatchingView.tsx';
import { getRecommendedStructureId } from './molecularStructures.ts';
import { downloadLabReportPdf } from './pdfExport.ts';
import { AMINO_GROUP_VISUALS } from './theme.ts';
import {
  playBaseChime,
  playToggleOnChime,
  primeTranscriptionAudio,
  type ChimeRole,
} from './transcriptionAudio.ts';

const RNA_BASES_ORDER = ['U', 'C', 'A', 'G'] as const;
const SOLVED_STORAGE_KEY = 'dna-to-protein-lab-solved-v1';
const THEME_STORAGE_KEY = 'dna-to-protein-lab-theme-v1';

const AMINO_COMPOSITION_GROUPS: readonly Exclude<AminoAcidGroup, 'stop'>[] = [
  'nonpolar',
  'polar',
  'acidic',
  'basic',
] as const;

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore storage/media query errors
  }
  return 'light';
}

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
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadInitialTheme());
  const isDark = theme === 'dark';
  const [rawInput, setRawInput] = useState<string>(READY_EXAMPLES[0].dna);
  const [inputWasCut, setInputWasCut] = useState(false);
  const [viewMode, setViewMode] = useState<ProteinViewMode>('3d');
  const [selectedBead, setSelectedBead] = useState<number | null>(null);
  const [showCodonTable, setShowCodonTable] = useState(false);
  const [showPkaTable, setShowPkaTable] = useState(false);
  const [aminoQuery, setAminoQuery] = useState('');
  const [aminoGroupFilter, setAminoGroupFilter] = useState<AminoGroupFilter>('all');
  const [codonTableInChainOnly, setCodonTableInChainOnly] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportedFasta, setExportedFasta] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportedPdf, setExportedPdf] = useState(false);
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
  const [activeStructureId, setActiveStructureId] = useState<string>('hbb-normal-2hhb');
  const [realViewerActivated, setRealViewerActivated] = useState(false);
  const [compareRequest, setCompareRequest] = useState<{
    pairId: 'sickle-cell-pair' | 'braf-v600e-pair';
    token: number;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const pdfTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [theme, isDark]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
      if (pdfTimerRef.current !== null) {
        window.clearTimeout(pdfTimerRef.current);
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

  const isSickleMutated = isSickleCellMutation(activeMutation);

  const recommendedProteinStructureId = useMemo(
    () =>
      getRecommendedStructureId(
        activeScenario?.id ?? activeExample?.id ?? null,
        isSickleMutated,
      ),
    [activeScenario, activeExample, isSickleMutated],
  );

  const openRealStructure = (structureId: string) => {
    setActiveStructureId(structureId);
    setRealViewerActivated(true);
    window.setTimeout(() => {
      document
        .getElementById('structures')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleCompareMutationIn3D = (
    pairId: 'sickle-cell-pair' | 'braf-v600e-pair',
  ) => {
    setCompareRequest((prev) => ({ pairId, token: (prev?.token ?? 0) + 1 }));
    setRealViewerActivated(true);
    window.setTimeout(() => {
      document
        .getElementById('structures')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleSelectScenario = (scenario: PracticeScenario) => {
    setActiveScenarioId(scenario.id);
    setRawInput(scenario.dna);
    setActiveStructureId(getRecommendedStructureId(scenario.id, false));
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

  const handleExportPdf = async () => {
    if (!translation || exportingPdf) return;
    setExportingPdf(true);
    try {
      const title = activeScenario
        ? activeScenario.title
        : activeExample
          ? activeExample.title
          : 'Custom DNA sequence';
      await downloadLabReportPdf({
        translation,
        sequenceTitle: title,
        mutationComparison: activeMutation,
      });
      setExportedPdf(true);
      if (pdfTimerRef.current !== null) {
        window.clearTimeout(pdfTimerRef.current);
      }
      pdfTimerRef.current = window.setTimeout(() => {
        setExportedPdf(false);
        pdfTimerRef.current = null;
      }, 2200);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      <a
        href="#input"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 inline-flex items-center min-h-[44px] px-4 py-2 rounded-lg bg-sky-700 text-white text-sm font-semibold shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
      >
        Skip to the lab
      </a>
      {/* Main app shell (hidden during print when Lab Report modal is open) */}
      <div className={`flex-1 flex flex-col ${showLabReport ? 'print:hidden' : ''}`}>
      {/* Top Bar: strict 3-zone single-row contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          <a
            href="#input"
            className="inline-flex items-center min-h-[44px] min-w-[44px] text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            DNA to Protein Lab
          </a>

          <nav
            aria-label="Lab sections"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#scenarios"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Scenarios
            </a>
            <a
              href="#input"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Input
            </a>
            <a
              href="#transcribe"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Transcribe
            </a>
            <a
              href="#translate"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Translate
            </a>
            <a
              href="#mutate"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Mutate
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <a
              href="#quiz"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 sm:px-4 text-sm font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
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
              className="text-3xl sm:text-4xl font-bold text-slate-950 dark:text-slate-50 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Turn a DNA strand into mRNA and a protein, then practice real mutations
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Explore guided high school and college genetics scenarios or type your own
              DNA sequence. Spot the highlighted start codon, step through transcription,
              inspect the 3D amino-acid chain, and test silent, missense, nonsense, and
              frameshift edits hands-on.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simplification note: Real eukaryotic genes also contain introns that are
              spliced out before translation, and finished proteins fold into complex 3D
              shapes.
            </p>
          </div>

          {translation && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  DNA Coding · 5&prime;&rarr;3&prime;
                </div>
                <div className="font-mono text-sm text-slate-900 dark:text-slate-100 truncate tabular-nums">
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span className="text-slate-500 dark:text-slate-500">
                          {translation.dna.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-200 font-bold px-1 rounded border border-emerald-400 dark:border-emerald-600">
                        ATG
                      </span>
                      <span>{translation.dna.slice(translation.startIndex + 3)}</span>
                    </>
                  ) : (
                    translation.dna
                  )}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {gcStats ? `${gcStats.gcPercent.toFixed(1)}% GC · ` : ''}
                  {translation.hasStartCodon
                    ? `Start ATG at #${translation.startPosition1Based}`
                    : 'No start codon (ATG)'}
                </div>
              </div>

              <div className="space-y-1 min-w-0 sm:border-l sm:border-slate-200 dark:sm:border-slate-800 sm:pl-4">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  mRNA · 5&prime;&rarr;3&prime;
                </div>
                <div className="font-mono text-sm text-slate-900 dark:text-slate-100 truncate">
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span className="text-slate-500 dark:text-slate-500">
                          {translation.mrna.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-200 font-bold px-1 rounded border border-emerald-400 dark:border-emerald-600">
                        AUG
                      </span>
                      <span>{translation.mrna.slice(translation.startIndex + 3)}</span>
                    </>
                  ) : (
                    translation.mrna
                  )}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Every T transcribed to U · {translation.codons.length} codons read
                </div>
              </div>

              <div className="space-y-1 min-w-0 sm:border-l sm:border-slate-200 dark:sm:border-slate-800 sm:pl-4">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Translated Protein
                </div>
                <div className="text-sm font-semibold text-slate-950 dark:text-slate-50 truncate">
                  {translation.hasStartCodon
                    ? formatProteinThree(translation)
                    : 'No protein made'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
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
          <LearnFirstPanel />
          <WatchItHappenPanel />
          {translation && (
            <CentralDogmaCellMap
              dnaLength={translation.dna.length}
              gcPercent={gcStats ? gcStats.gcPercent : null}
              codonCount={translation.codons.length}
              aminoAcidCount={translation.aminoAcids.length}
              recommendedProteinStructureId={recommendedProteinStructureId}
              onJumpToSection={(sectionId) => {
                document
                  .getElementById(sectionId)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onInspectStructure={openRealStructure}
            />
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
              className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
            >
              1. Enter or pick a DNA coding strand
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Enter the <strong className="font-semibold text-slate-800 dark:text-slate-200">coding strand</strong>{' '}
              from 5&prime; to 3&prime; using A, C, G, and T. Upper or lower case and
              spaces are fine. Beneath it, the app builds the matching{' '}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">template strand</strong>{' '}
              (3&prime; to 5&prime;, where A pairs with T and C pairs with G).
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-5">
            {/* 4 Ready Examples */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                          ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-600 dark:border-sky-500 text-slate-950 dark:text-slate-50'
                          : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-sm font-semibold leading-snug">
                        {ex.title}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                        {ex.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
              {activeExample && (
                <p className="text-xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-lg px-3 py-2">
                  {activeExample.hint}
                </p>
              )}
            </div>

            {/* Text input */}
            <div className="space-y-2">
              <label
                htmlFor="dna-input"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                DNA coding strand (5&prime; &rarr; 3&prime;)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="dna-input"
                  type="text"
                  value={rawInput}
                  onChange={(e) => {
                    const limited = limitDnaInput(e.target.value);
                    setInputWasCut(limited.truncated);
                    setRawInput(limited.text);
                  }}
                  spellCheck={false}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  placeholder="Example: ATGGCCTAA"
                  aria-invalid={!validation.valid}
                  aria-describedby="dna-input-help"
                  className={`flex-1 min-h-[48px] px-3.5 py-2.5 font-mono text-base tracking-wider rounded-lg border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    validation.valid
                      ? 'border-slate-300 dark:border-slate-700 focus:border-sky-600 dark:focus:border-sky-500 focus:ring-sky-600/20'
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
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-400 dark:border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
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
                      className="min-h-[48px] px-4 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div id="dna-input-help">
                {inputWasCut && (
                  <p
                    className="mb-2 text-sm font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-lg px-3.5 py-2.5"
                    role="status"
                  >
                    That was a lot of DNA! We kept the first {MAX_DNA_LENGTH.toLocaleString()} bases so
                    the lab stays fast.
                  </p>
                )}
                {!validation.valid ? (
                  <p
                    className="text-sm font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg px-3.5 py-2.5"
                    role="alert"
                  >
                    {validation.error}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {validation.cleaned.length} bases valid · Spaces ignored, lowercase
                    converted to uppercase automatically.
                  </p>
                )}
              </div>
            </div>

            {/* Annotated coding & template strands with START codon highlight */}
            {validation.valid && translation && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3.5 py-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Annotated DNA strands (Coding 5&prime;&rarr;3&prime; &amp; Template 3&prime;&rarr;5&prime;)
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {translation.hasStartCodon ? (
                      <>
                        <strong className="font-semibold text-emerald-800 dark:text-emerald-400">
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
                <div className="font-mono text-sm tracking-wider text-slate-900 dark:text-slate-100 break-all leading-relaxed">
                  <span className="text-slate-500 dark:text-slate-400 mr-2 select-none">5&prime;</span>
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span
                          title="5' UTR bases before the start codon (skipped during translation)"
                          className="text-slate-500 dark:text-slate-500"
                        >
                          {translation.dna.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <mark className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-200 font-bold px-1 py-0.5 rounded border border-emerald-500 dark:border-emerald-600">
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
                          <mark className="bg-red-100 dark:bg-red-950/80 text-red-900 dark:text-red-200 font-bold px-1 py-0.5 rounded border border-red-300 dark:border-red-700">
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
                  <span className="text-slate-500 dark:text-slate-400 ml-2 select-none">3&prime;</span>
                </div>

                {/* Template strand directly underneath with matching TAC highlight */}
                <div className="font-mono text-sm tracking-wider text-slate-700 dark:text-slate-300 break-all leading-relaxed pt-1 border-t border-slate-200/80 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 mr-2 select-none">3&prime;</span>
                  {translation.hasStartCodon ? (
                    <>
                      {translation.startIndex > 0 && (
                        <span className="text-slate-500 dark:text-slate-500">
                          {templatePreview.slice(0, translation.startIndex)}
                        </span>
                      )}
                      <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold px-1 py-0.5 rounded border border-emerald-300 dark:border-emerald-700">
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
                  <span className="text-slate-500 dark:text-slate-400 ml-2 select-none">5&prime;</span>
                </div>

                {/* Dedicated GC Content Meter + Purines vs. Pyrimidines Composition Chart */}
                {gcStats && purineStats && (
                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5 items-stretch">
                    <GcContentMeter stats={gcStats} />

                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 flex flex-col justify-center">
                      <PurinePyrimidineChart stats={purineStats} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Restriction Enzyme Cut Sites & Virtual Digest */}
          {validation.valid && translation && (
            <RestrictionSitesPanel
              dna={translation.dna}
              template={translation.template}
              activeMutation={activeMutation}
              onLoadDemo={handlePickExample}
            />
          )}

          {/* Contextual Schematic -> Real 3D bridge for Step 1 */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                Compare with real atomic structures:
              </strong>{' '}
              see a real B-DNA helix or EcoRI cutting DNA in 3D.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openRealStructure('bdna-1bna')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Real B-DNA (1BNA)</span>
              </button>
              <button
                type="button"
                onClick={() => openRealStructure('ecori-1eri')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                <span>EcoRI + DNA (1ERI)</span>
              </button>
            </div>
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

            {/* Interactive 2D RNA Secondary-Structure Folding (mRNA Hairpins & tRNA Cloverleaf) */}
            <RnaSecondaryStructureView
              mrna={translation.mrna}
              startIndex={translation.startIndex}
              stopStartIndex={translation.stopCodon?.rnaStartIndex ?? null}
              onInspect3dTrna={() => openRealStructure('trna-1ehz')}
            />

            {/* Contextual Schematic -> Real 3D bridge for Step 2 */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 -mt-6">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  Real transcription &amp; RNA structures:
                </strong>{' '}
                inspect RNA polymerase copying DNA or the true L-shaped 3D fold of tRNA.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openRealStructure('rnapol-1msw')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>RNA Polymerase (1MSW)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openRealStructure('trna-1ehz')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Real tRNA (1EHZ)</span>
                </button>
              </div>
            </div>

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
                    className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
                  >
                    3. Translation: mRNA to Protein
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    In <strong className="font-semibold text-slate-800 dark:text-slate-200">translation</strong>,
                    a ribosome reads mRNA in 3-letter groups called{' '}
                    <strong className="font-semibold text-slate-800 dark:text-slate-200">codons</strong>. It
                    begins at the first <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">AUG</span>{' '}
                    (Methionine), links matching{' '}
                    <strong className="font-semibold text-slate-800 dark:text-slate-200">amino acids</strong>{' '}
                    into a chain, and stops at{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">UAA</span>,{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">UAG</span>, or{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">UGA</span>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={exportingPdf}
                    aria-live="polite"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                  >
                    {exportedPdf ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>PDF saved</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>{exportingPdf ? 'Building PDF...' : 'Export PDF'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLabReport(true)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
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
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-400 dark:border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {exportedFasta ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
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

              {/* Expanded Translation Summary Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                {translation.hasStartCodon ? (
                  <>
                    {/* Reading-frame breakdown strip */}
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                        <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          5&prime; UTR skipped
                        </dt>
                        <dd className="text-base font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50 mt-0.5">
                          {translation.startIndex} nt
                        </dd>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Starts at base #{translation.startPosition1Based}
                        </p>
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                        <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Codons read
                        </dt>
                        <dd className="text-base font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50 mt-0.5">
                          {translation.codons.length}
                        </dd>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {translation.aminoAcids.length} amino {translation.aminoAcids.length === 1 ? 'acid' : 'acids'}
                          {translation.reachedStopCodon ? ' + 1 stop' : ''}
                        </p>
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                        <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Coding span
                        </dt>
                        <dd className="text-base font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50 mt-0.5">
                          {translation.codons.length * 3} nt
                        </dd>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          of {translation.dna.length} nt strand
                        </p>
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                        <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Termination
                        </dt>
                        <dd
                          className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                            translation.reachedStopCodon
                              ? 'text-emerald-800 dark:text-emerald-300'
                              : 'text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {translation.reachedStopCodon && translation.stopCodon
                            ? `Stop (${translation.stopCodon.codon})`
                            : 'No stop'}
                        </dd>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {translation.leftoverBases
                            ? `+${translation.leftoverBases.length} leftover (${translation.leftoverBases})`
                            : translation.reachedStopCodon
                              ? 'Complete ORF'
                              : 'Open 3′ end'}
                        </p>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="text-sm text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          Reading frame (mRNA codons):
                        </span>
                        <span className="font-mono text-slate-900 dark:text-slate-100 inline-flex flex-wrap items-center gap-1">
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
                                    ? 'bg-sky-100 dark:bg-sky-900/80 text-sky-950 dark:text-sky-100 font-bold px-1.5 py-0.5 rounded border border-sky-500 ring-2 ring-sky-400/50'
                                    : idx === 0
                                      ? `bg-emerald-100 dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-200 font-bold px-1.5 py-0.5 rounded border border-emerald-400 dark:border-emerald-600 ${isDimmed ? 'opacity-40' : ''}`
                                      : c.entry.isStop
                                        ? `bg-red-100 dark:bg-red-950/80 text-red-900 dark:text-red-200 font-bold px-1.5 py-0.5 rounded border border-red-300 dark:border-red-700 ${isDimmed ? 'opacity-40' : ''}`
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
                          <span className="font-mono text-amber-800 dark:text-amber-300 font-semibold">
                            + {translation.leftoverBases}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 mr-1.5">3-letter chain:</span>
                        {isAminoFilterActive ? (
                          <span className="font-semibold text-slate-950 dark:text-slate-50">
                            {translation.aminoAcids.map((item, idx) => {
                              const isMatch = highlightedAminoIndices.has(idx);
                              return (
                                <span key={`${item.codonIndex}-${idx}`}>
                                  {idx > 0 && (
                                    <span className="text-slate-500 dark:text-slate-500">-</span>
                                  )}
                                  <span
                                    className={
                                      isMatch
                                        ? 'bg-sky-100 dark:bg-sky-900/80 text-sky-950 dark:text-sky-100 px-1 py-0.5 rounded border border-sky-400 font-bold'
                                        : 'text-slate-500 dark:text-slate-500'
                                    }
                                  >
                                    {item.entry.three}
                                  </span>
                                </span>
                              );
                            })}
                          </span>
                        ) : (
                          <span className="font-semibold text-slate-950 dark:text-slate-50">
                            {formatProteinThree(translation)}
                          </span>
                        )}
                        <span className="text-slate-600 dark:text-slate-400">
                          {translation.reachedStopCodon
                            ? ', then stop'
                            : ', no stop codon reached'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 mr-1.5">1-letter code:</span>
                        {isAminoFilterActive ? (
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {translation.aminoAcids.map((item, idx) => {
                              const isMatch = highlightedAminoIndices.has(idx);
                              return (
                                <span
                                  key={`${item.codonIndex}-${idx}`}
                                  className={
                                    isMatch
                                      ? 'inline-block bg-sky-100 dark:bg-sky-900/80 text-sky-950 dark:text-sky-100 px-0.5 rounded font-bold ring-1 ring-sky-400'
                                      : 'text-slate-500 dark:text-slate-500'
                                  }
                                >
                                  {item.entry.one}
                                </span>
                              );
                            })}
                          </span>
                        ) : (
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {formatProteinOne(translation)}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {translation.statusMessage}
                  </p>
                )}
              </div>

              {/* Expanded Protein Properties & Chemical Composition Card */}
              {proteinProps && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Protein properties &amp; chemical composition
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Estimated for an unmodified linear chain
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Total residues
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50">
                        {proteinProps.residueCount}{' '}
                        <span className="text-sm font-sans font-medium text-slate-600 dark:text-slate-400">
                          {proteinProps.residueCount === 1 ? 'residue' : 'residues'}
                        </span>
                      </dd>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Amino acids linked in chain
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Molecular weight
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50">
                        {proteinProps.molecularWeightDa >= 1000
                          ? `${proteinProps.molecularWeightKda.toFixed(2)} kDa`
                          : `${proteinProps.molecularWeightDa.toFixed(1)} Da`}
                      </dd>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {proteinProps.molecularWeightDa >= 1000
                          ? `${proteinProps.molecularWeightDa.toFixed(1)} Da avg mass`
                          : `${proteinProps.molecularWeightKda.toFixed(3)} kDa avg mass`}
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Isoelectric point (pI)
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50">
                        pH {proteinProps.isoelectricPoint.toFixed(2)}
                      </dd>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <p>Zero net charge pH</p>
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
                          className="inline-flex items-center min-h-[44px] min-w-[44px] px-2 -ml-2 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 underline underline-offset-2 rounded-md focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          View pKa table
                        </button>
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Net charge (pH 7.4)
                      </dt>
                      <dd
                        className={`text-xl font-bold font-mono tabular-nums ${
                          proteinProps.netChargeAtPh74 > 0.25
                            ? 'text-indigo-700 dark:text-indigo-400'
                            : proteinProps.netChargeAtPh74 < -0.25
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-slate-950 dark:text-slate-50'
                        }`}
                      >
                        {proteinProps.netChargeAtPh74 > 0 ? '+' : ''}
                        {proteinProps.netChargeAtPh74.toFixed(2)}
                      </dd>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {proteinProps.netChargeAtPh74 > 0.25
                          ? 'Net positive at cell pH'
                          : proteinProps.netChargeAtPh74 < -0.25
                            ? 'Net negative at cell pH'
                            : 'Near neutral at cell pH'}
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Hydrophobic / Charged
                      </dt>
                      <dd className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-slate-50">
                        {proteinProps.hydrophobicPercent.toFixed(0)}%{' '}
                        <span className="text-sm font-sans font-medium text-slate-600 dark:text-slate-400">
                          nonpolar
                        </span>
                      </dd>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {proteinProps.chargedPercent.toFixed(0)}% charged ({proteinProps.chargedCount}{' '}
                        {proteinProps.chargedCount === 1 ? 'residue' : 'residues'})
                      </p>
                    </div>
                  </dl>

                  {/* Interactive Amino Acid Chemical Group Breakdown */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Chemical group composition (tap a group to spotlight)
                      </span>
                      {aminoGroupFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setAminoGroupFilter('all')}
                          className="inline-flex items-center min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline rounded-md focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          Clear spotlight
                        </button>
                      )}
                    </div>

                    {/* Stacked proportional bar */}
                    <div
                      className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex"
                      aria-label="Amino acid chemical group proportions"
                    >
                      {AMINO_COMPOSITION_GROUPS.map((group) => {
                        const count = proteinProps.groupCounts[group];
                        if (count === 0) return null;
                        const pct = (count / proteinProps.residueCount) * 100;
                        const visual = AMINO_GROUP_VISUALS[group];
                        return (
                          <div
                            key={group}
                            className={`h-full ${visual.bgClass} transition-[width] duration-300 ease-out`}
                            style={{ width: `${pct}%` }}
                            title={`${visual.label}: ${count} (${pct.toFixed(0)}%)`}
                          />
                        );
                      })}
                    </div>

                    {/* 4 interactive group filter buttons */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {AMINO_COMPOSITION_GROUPS.map((group) => {
                        const count = proteinProps.groupCounts[group];
                        const pct =
                          proteinProps.residueCount > 0
                            ? (count / proteinProps.residueCount) * 100
                            : 0;
                        const visual = AMINO_GROUP_VISUALS[group];
                        const isActive = aminoGroupFilter === group;

                        return (
                          <button
                            key={group}
                            type="button"
                            onClick={() =>
                              setAminoGroupFilter((prev) =>
                                prev === group ? 'all' : group,
                              )
                            }
                            aria-pressed={isActive}
                            className={`flex items-center justify-between gap-2 min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                              isActive
                                ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-600 dark:border-sky-500 ring-1 ring-sky-500/40'
                                : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-3 h-3 rounded-full shrink-0 ${visual.bgClass}`}
                                aria-hidden="true"
                              />
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {visual.label}
                              </span>
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                              {count}{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                ({pct.toFixed(0)}%)
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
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

              {/* 3D Beads / Real 3D Fold / 2D Protein Viewer */}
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
                isDark={isDark}
                matchedStructureId={recommendedProteinStructureId}
                hasMatchedCrystal={Boolean(
                  activeScenario ||
                    activeExample?.id === 'beta-globin' ||
                    activeExample?.id === 'sickle-cell',
                )}
              />

              {/* Contextual Schematic -> Real 3D bridge for Step 3 */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    Ready to zoom from beads to real atoms?
                  </strong>{' '}
                  Inspect the ribosomal decoding center or the real folded protein structure.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openRealStructure('ribosome-1ibm')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>30S Ribosome (1IBM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openRealStructure(recommendedProteinStructureId)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                  >
                    <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Inspect matching real protein</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Standard 64-Codon Table with Search & Filter */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCodonTable((v) => !v)}
                  aria-expanded={showCodonTable}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span>Standard 64-codon table reference</span>
                    {(isAminoFilterActive || codonTableInChainOnly) && (
                      <span className="text-xs font-mono font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-2 py-0.5 rounded tabular-nums">
                        {matchingTableCodonsCount} / 64 shown
                      </span>
                    )}
                  </span>
                  {showCodonTable ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                </button>

                {showCodonTable && (
                  <div className="px-4 pb-4 border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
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

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tap any codon below to spotlight all matching amino acids in the
                      protein chain above. Codons in blue appear in your current strand.
                    </p>

                    {matchingTableCodonsCount === 0 ? (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-400">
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
                              className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50/50 dark:bg-slate-950/50 space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 pb-1">
                                <span>Starts with {first}</span>
                                <span className="font-mono font-normal text-slate-500 dark:text-slate-500 tabular-nums">
                                  {matchingKeys.length}
                                </span>
                              </div>
                              {matchingKeys.length === 0 ? (
                                <p className="text-xs text-slate-500 dark:text-slate-500 py-2">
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
                                            ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-400 font-bold'
                                            : isActiveCodon
                                              ? 'bg-sky-100 dark:bg-sky-950/70 text-sky-950 dark:text-sky-200 border-sky-300 dark:border-sky-700 font-semibold hover:bg-sky-200/80 dark:hover:bg-sky-900/70'
                                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-transparent hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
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
              onCompareIn3D={handleCompareMutationIn3D}
            />

            {/* Real Atomic 3D Structures (RCSB PDB & AlphaFold DB via 3Dmol.js) */}
            <RealStructureExplorer
              activeStructureId={activeStructureId}
              onSelectStructureId={setActiveStructureId}
              isViewerActivated={realViewerActivated}
              onActivateViewer={() => setRealViewerActivated(true)}
              activeDna={translation.dna}
              aminoAcids={translation.aminoAcids}
              selectedBeadIndex={selectedBead}
              onSelectBeadIndex={setSelectedBead}
              activeScenarioId={activeScenario?.id ?? activeExample?.id ?? null}
              isSickleMutated={isSickleMutated}
              isDark={isDark}
              externalComparePairId={compareRequest?.pairId ?? null}
              externalCompareTrigger={compareRequest?.token ?? 0}
            />
          </>
        )}

        {/* Free Offline Student Biology Glossary & Study Guide */}
        <BiologyGlossary
          onJumpToSection={(sectionId) => {
            document
              .getElementById(sectionId)
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />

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

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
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
