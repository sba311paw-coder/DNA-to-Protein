import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Atom,
  Columns2,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Search,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { TranslatedCodon } from '../biology.ts';
import {
  CUSTOM_LOOKUP_SUGGESTIONS,
  MOLECULAR_STRUCTURES,
  MUTATION_COMPARISON_PAIRS,
  STRUCTURE_STAGES,
  buildMolstarEmbedUrl,
  buildOfflineBdnaPdb,
  buildOfflinePeptidePdb,
  getStructureById,
  getStructuresByStage,
  mapLabCodonToStructureResidue,
  normalizeExternalStructureId,
  type ColorLens,
  type MolecularStructureEntry,
  type RepresentationStyle,
  type StructureStageId,
  type ViewerEngine,
} from '../molecularStructures.ts';
import type { InspectedAtomInfo } from './RealStructureCanvas.tsx';
import { UniProtDomainPanel } from './UniProtDomainPanel.tsx';

const RealStructureCanvas = lazy(() => import('./RealStructureCanvas.tsx'));

export interface RealStructureExplorerProps {
  activeStructureId: string;
  onSelectStructureId: (id: string) => void;
  /** True once user explicitly opens or requests a live 3D structure (keeps initial load zero-network). */
  isViewerActivated: boolean;
  onActivateViewer: () => void;
  /** Current cleaned DNA coding strand for building an offline atomic B-DNA double helix. */
  activeDna: string;
  /** Currently translated amino acids from Step 3 for 1D <-> 3D codon sync & custom folding. */
  aminoAcids: TranslatedCodon[];
  /** Currently selected bead index (0-based) from Step 3. */
  selectedBeadIndex: number | null;
  onSelectBeadIndex: (index: number | null) => void;
  /** Current active scenario ID (used to show matching badge & quick jump). */
  activeScenarioId: string | null;
  isSickleMutated: boolean;
  isDark: boolean;
  /** Optional external request to open Side-by-Side 3D Compare on a specific mutation pair. */
  externalComparePairId?: string | null;
  externalCompareTrigger?: number;
}

const COLOR_LENS_OPTIONS: readonly {
  id: ColorLens;
  label: string;
  legend: string;
}[] = [
  {
    id: 'molecule',
    label: 'By molecule',
    legend: 'Distinguishes DNA, mRNA/tRNA, rRNA, and protein chains (heme in red).',
  },
  {
    id: 'hydrophobicity',
    label: 'Hydrophobicity',
    legend: 'Orange/amber = hydrophobic (water-avoiding) · Blue = hydrophilic (water-loving).',
  },
  {
    id: 'polarity',
    label: 'Charge & polarity',
    legend: 'Matches lab beads: Amber nonpolar · Teal polar · Rose acidic (−) · Indigo basic (+).',
  },
  {
    id: 'secondary',
    label: 'Secondary fold',
    legend: 'Rose = alpha-helices · Blue = beta-sheets · Slate = loops · Amber/Blue = RNA/DNA.',
  },
] as const;

const REPRESENTATION_OPTIONS: readonly {
  id: RepresentationStyle;
  label: string;
}[] = [
  { id: 'cartoon', label: 'Ribbon' },
  { id: 'stick', label: 'All-atom' },
  { id: 'surface', label: 'Surface' },
] as const;

export function RealStructureExplorer({
  activeStructureId,
  onSelectStructureId,
  isViewerActivated,
  onActivateViewer,
  activeDna,
  aminoAcids,
  selectedBeadIndex,
  onSelectBeadIndex,
  activeScenarioId,
  isSickleMutated,
  isDark,
  externalComparePairId,
  externalCompareTrigger = 0,
}: RealStructureExplorerProps) {
  const [customEntry, setCustomEntry] = useState<MolecularStructureEntry | null>(null);
  const [lookupSource, setLookupSource] = useState<'rcsb' | 'alphafold'>('rcsb');
  const [lookupInput, setLookupInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showCustomLookup, setShowCustomLookup] = useState(false);

  // Zero-Data / Offline 3D Mode: 0 KB external downloads (great for school firewalls & metered mobile data)
  const [zeroDataMode, setZeroDataMode] = useState(false);

  // Side-by-side Normal vs. Mutant 3D comparison state
  const [compareMode, setCompareMode] = useState(false);
  const [comparePairId, setComparePairId] = useState<string>(
    MUTATION_COMPARISON_PAIRS[0].id,
  );
  const [compareLens, setCompareLens] = useState<ColorLens>('hydrophobicity');
  const [compareStyle, setCompareStyle] = useState<RepresentationStyle>('cartoon');

  // Engine toggle: 3Dmol.js (Fast WebGL) vs Mol* (BinaryCIF streaming for huge ribosomes)
  const [viewerEngine, setViewerEngine] = useState<ViewerEngine>('3dmol');

  const curatedStructure = useMemo(
    () => getStructureById(activeStructureId) ?? MOLECULAR_STRUCTURES[0],
    [activeStructureId],
  );

  const activeStructure = customEntry ?? curatedStructure;
  const activeStage: StructureStageId = activeStructure.stage;
  const stageEntries = useMemo(
    () => getStructuresByStage(activeStage),
    [activeStage],
  );

  const [checkpointId, setCheckpointId] = useState<string>(
    activeStructure.checkpoints[0]?.id ?? '',
  );
  const [colorLens, setColorLens] = useState<ColorLens>(activeStructure.defaultLens);
  const [representation, setRepresentation] = useState<RepresentationStyle>(
    activeStructure.defaultStyle,
  );
  const [autoSpin, setAutoSpin] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [inspectedAtom, setInspectedAtom] = useState<InspectedAtomInfo | null>(null);
  const [syncWithLabBead, setSyncWithLabBead] = useState(true);
  const [manualFocusResidue, setManualFocusResidue] = useState<{
    chain: string;
    resi: number;
    label: string;
  } | null>(null);

  const translatedOneLetter = useMemo(
    () => aminoAcids.map((a) => a.entry.one).join(''),
    [aminoAcids],
  );

  // Sync defaults cleanly when the active structure changes
  useEffect(() => {
    setCheckpointId(activeStructure.checkpoints[0]?.id ?? '');
    setColorLens(activeStructure.defaultLens);
    setRepresentation(activeStructure.defaultStyle);
    setViewerEngine(zeroDataMode ? '3dmol' : (activeStructure.preferredEngine ?? '3dmol'));
    setInspectedAtom(null);
    setManualFocusResidue(null);
  }, [
    activeStructure.id,
    activeStructure.pdbId,
    activeStructure.defaultLens,
    activeStructure.defaultStyle,
    activeStructure.preferredEngine,
    activeStructure.checkpoints,
    zeroDataMode,
  ]);

  // Honor external requests (e.g. from Step 4 Mutation Mode) to open Side-by-Side 3D Compare
  useEffect(() => {
    if (!externalCompareTrigger || !externalComparePairId) return;
    const found = MUTATION_COMPARISON_PAIRS.find((p) => p.id === externalComparePairId);
    if (!found) return;
    setComparePairId(found.id);
    setCompareLens(found.defaultLens);
    setCompareMode(true);
    onActivateViewer();
  }, [externalComparePairId, externalCompareTrigger, onActivateViewer]);

  const activeCheckpoint = useMemo(
    () =>
      activeStructure.checkpoints.find((c) => c.id === checkpointId) ??
      activeStructure.checkpoints[0] ??
      null,
    [activeStructure, checkpointId],
  );

  // Synchronized 1D <-> 3D codon mapping when viewing a linked protein scenario
  const canMapLabCodons = useMemo(() => {
    if (!activeStructure.codonMapping || !activeStructure.linkedScenarioIds) return false;
    if (!activeScenarioId) {
      return (
        activeStructure.id === 'hbb-normal-2hhb' ||
        activeStructure.id === 'hbb-sickle-2hbs'
      );
    }
    return activeStructure.linkedScenarioIds.includes(activeScenarioId);
  }, [activeStructure, activeScenarioId]);

  const syncedResidue = useMemo(() => {
    if (manualFocusResidue) return manualFocusResidue;
    if (!syncWithLabBead || !canMapLabCodons || selectedBeadIndex === null) {
      return null;
    }
    const amino = aminoAcids[selectedBeadIndex];
    if (!amino) return null;
    const mapped = mapLabCodonToStructureResidue(activeStructure, amino.codonIndex);
    if (!mapped) return null;
    return {
      chain: mapped.chain,
      resi: mapped.resi,
      label: `Lab #${amino.codonIndex} → ${amino.entry.three}${mapped.resi}`,
    };
  }, [
    manualFocusResidue,
    syncWithLabBead,
    canMapLabCodons,
    selectedBeadIndex,
    aminoAcids,
    activeStructure,
  ]);

  const canUseMolstar = activeStructure.source === 'rcsb';

  const handleSelectStage = (stage: StructureStageId) => {
    setCustomEntry(null);
    setCompareMode(false);
    const list = getStructuresByStage(stage);
    if (list.length > 0) {
      onSelectStructureId(list[0].id);
    }
  };

  const handleSelectCurated = (id: string) => {
    setCustomEntry(null);
    setCompareMode(false);
    onSelectStructureId(id);
    onActivateViewer();
  };

  const handleSelectCheckpoint = (id: string) => {
    setCheckpointId(id);
    setSyncWithLabBead(false);
    setManualFocusResidue(null);
    const cp = activeStructure.checkpoints.find((item) => item.id === id);
    if (cp?.recommendedLens) setColorLens(cp.recommendedLens);
    if (cp?.recommendedStyle) setRepresentation(cp.recommendedStyle);
    onActivateViewer();
  };

  const handleOpenMyDna3D = () => {
    const cleanDna = activeDna.slice(0, 48);
    const pdb = buildOfflineBdnaPdb(cleanDna);
    const entry: MolecularStructureEntry = {
      id: `inline-dna-${cleanDna}`,
      stage: 'dna',
      title: `Your Typed DNA Strand in 3D (${cleanDna.length} bp B-DNA)`,
      shortTitle: 'My DNA (Offline)',
      source: 'inline',
      pdbId: 'CUSTOM-DNA',
      fileFormat: 'pdb',
      inlinePdbData: pdb,
      dnaChains: ['A', 'B'],
      organism: 'Built offline from your Step 1 DNA sequence',
      methodSummary: 'Ideal B-DNA · 3.38 Å rise · 36° twist',
      summary:
        'A real-geometry atomic double helix generated directly from your current coding strand (chain A) and complementary template strand (chain B). Works 100% offline.',
      labConnection:
        'Green = G–C base pairs (3 H-bonds), Blue = A–T base pairs (2 H-bonds). Tap any nucleotide atom to read its base and position.',
      defaultLens: 'molecule',
      defaultStyle: 'stick',
      checkpoints: [
        {
          id: `inline-dna-all-${cleanDna}`,
          label: '1. Full custom helix',
          title: 'Your exact coding & template strands',
          explanation:
            'Two antiparallel sugar-phosphate backbones spiral around your exact base sequence.',
          recommendedLens: 'molecule',
          recommendedStyle: 'stick',
        },
      ],
      resources: {
        pdb101Url: 'https://pdb101.rcsb.org/motm/23',
      },
    };
    setCompareMode(false);
    setCustomEntry(entry);
    onActivateViewer();
  };

  const handleFoldMyProtein = (mode: 'esmfold' | 'alpha' | 'beta') => {
    const seq = translatedOneLetter;
    if (!seq) return;
    const isEsm = mode === 'esmfold';
    const entry: MolecularStructureEntry = {
      id: isEsm ? `esmfold-${seq}` : `inline-pep-${mode}-${seq}`,
      stage: 'proteins',
      title: isEsm
        ? `ESMFold 3D Prediction of Your Protein (${seq.length} aa)`
        : `Your Translated Chain (${seq.length} aa · ${mode === 'alpha' ? 'α-Helix' : 'β-Strand'} Offline)`,
      shortTitle: isEsm ? 'My Protein (ESMFold)' : `My Protein (${mode === 'alpha' ? 'α-Helix' : 'β-Strand'})`,
      source: isEsm ? 'esmfold' : 'inline',
      pdbId: isEsm ? 'ESMFOLD' : mode === 'alpha' ? 'ALPHA-3D' : 'BETA-3D',
      fileFormat: 'pdb',
      esmSequence: isEsm ? seq : undefined,
      inlinePdbData: isEsm ? undefined : buildOfflinePeptidePdb(seq, mode),
      proteinChains: ['A'],
      organism: isEsm
        ? 'Meta ESM Atlas / ESMFold (with instant offline fallback)'
        : 'Generated 100% offline from your Step 3 amino-acid chain',
      methodSummary: isEsm
        ? 'AI Fold Prediction (ESM-2)'
        : mode === 'alpha'
          ? 'Ideal α-Helix · 3.6 res/turn'
          : 'Extended β-Strand · 3.3 Å/res',
      summary: isEsm
        ? `Predicted atomic 3D backbone for ${seq} using ESMFold—or our built-in offline atomic alpha-helix if your chain is short or offline.`
        : `Atomic N–Cα–C–O–Cβ backbone built directly from your translated peptide (${seq}). Switch between Hydrophobicity and Charge & Polarity lenses to inspect side-chain chemistry.`,
      labConnection:
        'Connects directly to your live Step 3 protein properties, pI, and pKa table.',
      defaultLens: 'polarity',
      defaultStyle: 'cartoon',
      checkpoints: [
        {
          id: `custom-pep-${mode}-${seq}`,
          label: '1. Full custom peptide',
          title: 'Inspect your translated sequence in 3D',
          explanation:
            'Toggle Ribbon, All-atom, or Surface views and try the Charge & Polarity or Hydrophobicity color lens.',
          recommendedLens: 'polarity',
          recommendedStyle: 'cartoon',
        },
      ],
      resources: {
        alphafoldUrl: 'https://alphafold.ebi.ac.uk/',
      },
    };
    setCompareMode(false);
    setCustomEntry(entry);
    onActivateViewer();
  };

  const handleLoadCustom = (source: 'rcsb' | 'alphafold', rawId: string) => {
    const normalized = normalizeExternalStructureId(source, rawId);
    if (!normalized.valid) {
      setLookupError(normalized.error);
      return;
    }
    setLookupError(null);
    const id = normalized.id;
    const entry: MolecularStructureEntry = {
      id: `custom-${source}-${id}`,
      stage: 'proteins',
      title:
        source === 'rcsb'
          ? `Custom RCSB PDB Entry (${id})`
          : `AlphaFold Predicted Structure (${id})`,
      shortTitle: id,
      source,
      pdbId: id,
      uniprotId: source === 'alphafold' ? id : undefined,
      fileFormat: 'pdb',
      organism: source === 'rcsb' ? 'RCSB Protein Data Bank' : 'AlphaFold DB (EBI)',
      methodSummary:
        source === 'rcsb' ? 'Experimental PDB / mmCIF' : 'AlphaFold AI Prediction',
      summary:
        source === 'rcsb'
          ? `Live atomic structure downloaded from the RCSB Protein Data Bank (${id}). Drag to rotate, switch color lenses, or click any atom to inspect its residue.`
          : `Full-length predicted 3D protein structure downloaded from the EBI AlphaFold Database for UniProt ${id}.`,
      labConnection:
        'Explore how real chains fold using the Hydrophobicity, Charge & Polarity, and Secondary Fold lenses.',
      defaultLens: 'secondary',
      defaultStyle: 'cartoon',
      checkpoints: [
        {
          id: `custom-overview-${id}`,
          label: '1. Full structure',
          title: 'Interactive 3D view',
          explanation:
            'Drag to rotate, scroll or pinch to zoom, and tap any part of the molecule to read its chain and amino-acid residue.',
        },
      ],
      resources:
        source === 'rcsb'
          ? {
              rcsbUrl: `https://www.rcsb.org/structure/${id}`,
              molstarUrl: `https://www.rcsb.org/3d-view/${id}`,
            }
          : {
              alphafoldUrl: `https://alphafold.ebi.ac.uk/entry/${id}`,
              uniprotUrl: `https://www.uniprot.org/uniprotkb/${id}`,
            },
    };
    setCompareMode(false);
    setCustomEntry(entry);
    onActivateViewer();
  };

  const activeLensInfo =
    COLOR_LENS_OPTIONS.find((item) => item.id === colorLens) ?? COLOR_LENS_OPTIONS[0];

  const activeComparePair =
    MUTATION_COMPARISON_PAIRS.find((p) => p.id === comparePairId) ??
    MUTATION_COMPARISON_PAIRS[0];
  const compareNormalEntry = getStructureById(activeComparePair.normalId)!;
  const compareMutantEntry = getStructureById(activeComparePair.mutantId)!;
  const compareNormalCheckpoint =
    compareNormalEntry.checkpoints.find(
      (c) => c.id === activeComparePair.normalCheckpointId,
    ) ?? compareNormalEntry.checkpoints[0];
  const compareMutantCheckpoint =
    compareMutantEntry.checkpoints.find(
      (c) => c.id === activeComparePair.mutantCheckpointId,
    ) ?? compareMutantEntry.checkpoints[0];

  return (
    <section
      id="structures"
      aria-labelledby="structures-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="structures-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            Real 3D Molecular Structures (RCSB PDB, Mol*, AlphaFold &amp; ESMFold)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Bridge the simplified bead-and-letter model to real atomic coordinates from open
            science databases—or generate an offline atomic 3D helix directly from your own DNA
            and protein sequences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !zeroDataMode;
              setZeroDataMode(next);
              if (next) {
                setViewerEngine('3dmol');
                onActivateViewer();
              }
            }}
            aria-pressed={zeroDataMode}
            title="Switch between live RCSB/AlphaFold downloads and instant 0 KB offline 3D models"
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              zeroDataMode
                ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-500'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {zeroDataMode ? (
              <WifiOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Wifi className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            )}
            <span>{zeroDataMode ? 'Offline 3D: On (0 KB)' : 'Offline 3D (0 KB)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !compareMode;
              setCompareMode(next);
              if (next) {
                setCompareLens(activeComparePair.defaultLens);
                onActivateViewer();
              }
            }}
            aria-pressed={compareMode}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              compareMode
                ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Columns2 className="w-4 h-4" aria-hidden="true" />
            <span>Side-by-side 3D compare</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCustomLookup((prev) => !prev)}
            aria-expanded={showCustomLookup}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{showCustomLookup ? 'Hide PDB / AlphaFold' : 'Any PDB / AlphaFold'}</span>
          </button>
        </div>
      </div>

      {zeroDataMode && (
        <div
          className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950 dark:text-emerald-100"
          role="status"
        >
          <span>
            <strong>Zero-Data Offline 3D active:</strong> all 12 curated molecules, guided tours,
            custom DNA/protein models, and side-by-side comparisons run locally on your device using{' '}
            <strong>0 KB</strong> of internet data.
          </span>
          <button
            type="button"
            onClick={() => setZeroDataMode(false)}
            className="min-h-[44px] px-3 font-semibold text-emerald-900 dark:text-emerald-200 underline hover:no-underline rounded-md focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            Switch back to live PDB
          </button>
        </div>
      )}

      {/* Custom Student Sequence Atomic Builders (100% Offline B-DNA + ESMFold/Offline Peptide) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="text-xs text-slate-600 dark:text-slate-400">
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            Build 3D atoms from your current lab strand:
          </strong>{' '}
          turn your own DNA or translated protein into an atomic 3D model.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenMyDna3D}
            disabled={activeDna.length === 0}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/60 disabled:opacity-45 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Atom className="w-3.5 h-3.5" aria-hidden="true" />
            <span>My DNA in 3D (Offline)</span>
          </button>

          <button
            type="button"
            onClick={() => handleFoldMyProtein('esmfold')}
            disabled={translatedOneLetter.length === 0}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-700 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 disabled:opacity-45 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <Atom className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fold My Protein (ESMFold)</span>
          </button>

          <button
            type="button"
            onClick={() => handleFoldMyProtein('alpha')}
            disabled={translatedOneLetter.length === 0}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            α-Helix (Offline)
          </button>

          <button
            type="button"
            onClick={() => handleFoldMyProtein('beta')}
            disabled={translatedOneLetter.length === 0}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            β-Strand (Offline)
          </button>
        </div>
      </div>

      {/* Optional Custom RCSB PDB & AlphaFold DB Lookup Drawer */}
      {showCustomLookup && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Fetch any open-science 3D structure
            </h3>
            <div
              className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
              role="group"
              aria-label="Structure database source"
            >
              <button
                type="button"
                onClick={() => {
                  setLookupSource('rcsb');
                  setLookupError(null);
                }}
                aria-pressed={lookupSource === 'rcsb'}
                className={`min-h-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  lookupSource === 'rcsb'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                RCSB PDB
              </button>
              <button
                type="button"
                onClick={() => {
                  setLookupSource('alphafold');
                  setLookupError(null);
                }}
                aria-pressed={lookupSource === 'alphafold'}
                className={`min-h-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  lookupSource === 'alphafold'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                AlphaFold DB
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLoadCustom(lookupSource, lookupInput);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <label htmlFor="custom-structure-id" className="sr-only">
              {lookupSource === 'rcsb' ? '4-character PDB ID' : 'UniProt accession'}
            </label>
            <input
              id="custom-structure-id"
              type="text"
              value={lookupInput}
              onChange={(e) => {
                setLookupInput(e.target.value);
                setLookupError(null);
              }}
              placeholder={
                lookupSource === 'rcsb'
                  ? '4-character PDB ID (e.g., 1GFL, 1UBQ, 4OO8)'
                  : 'UniProt ID (e.g., P68871, P04637, P13569)'
              }
              className="flex-1 min-h-[44px] px-3.5 py-2 font-mono text-sm uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-600"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-sm font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Load structure
            </button>
          </form>

          {lookupError && (
            <p className="text-xs font-semibold text-red-700 dark:text-red-300" role="alert">
              {lookupError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Quick examples:
            </span>
            {CUSTOM_LOOKUP_SUGGESTIONS.map((item) => (
              <button
                key={`${item.source}-${item.id}`}
                type="button"
                onClick={() => {
                  setLookupSource(item.source);
                  setLookupInput(item.id);
                  handleLoadCustom(item.source, item.id);
                }}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Side-by-Side Normal vs. Mutant 3D Comparison Mode */}
      {compareMode ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {MUTATION_COMPARISON_PAIRS.map((pair) => (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => {
                    setComparePairId(pair.id);
                    setCompareLens(pair.defaultLens);
                  }}
                  aria-pressed={pair.id === activeComparePair.id}
                  className={`min-h-[44px] px-3.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    pair.id === activeComparePair.id
                      ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pair.title}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1" role="group" aria-label="Comparison color lens">
                {(['hydrophobicity', 'polarity', 'molecule'] as const).map((lens) => (
                  <button
                    key={lens}
                    type="button"
                    onClick={() => setCompareLens(lens)}
                    aria-pressed={compareLens === lens}
                    className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      compareLens === lens
                        ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-950 dark:text-sky-200 border-sky-500'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lens === 'hydrophobicity'
                      ? 'Hydrophobicity'
                      : lens === 'polarity'
                        ? 'Polarity'
                        : 'Molecule'}
                  </button>
                ))}
              </div>
              <div className="inline-flex items-center gap-1" role="group" aria-label="Comparison style">
                {(['cartoon', 'surface'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setCompareStyle(style)}
                    aria-pressed={compareStyle === style}
                    className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      compareStyle === style
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {style === 'cartoon' ? 'Ribbon' : 'Surface'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="px-4 py-3 bg-sky-50/70 dark:bg-sky-950/40 border-b border-slate-200 dark:border-slate-800 text-xs text-sky-950 dark:text-sky-100 leading-relaxed">
            <strong>{activeComparePair.subtitle}:</strong> {activeComparePair.chemistryContrast}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="flex flex-col">
              <div className="px-4 py-2.5 bg-emerald-50/60 dark:bg-emerald-950/30 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    Normal (Wild-Type) · {compareNormalEntry.pdbId}
                  </span>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {compareNormalCheckpoint.title}
                  </p>
                </div>
              </div>
              <Suspense
                fallback={
                  <div className="h-[280px] sm:h-[320px] flex items-center justify-center text-xs text-slate-500">
                    Loading wild-type 3D structure…
                  </div>
                }
              >
                <RealStructureCanvas
                  compact
                  offlineOnly={zeroDataMode}
                  structure={compareNormalEntry}
                  checkpoint={compareNormalCheckpoint}
                  syncedResidue={null}
                  colorLens={compareLens}
                  representation={compareStyle}
                  autoSpin={false}
                  isDark={isDark}
                  resetSignal={0}
                  onInspectAtom={() => {}}
                />
              </Suspense>
            </div>

            <div className="flex flex-col">
              <div className="px-4 py-2.5 bg-rose-50/60 dark:bg-rose-950/30 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-rose-900 dark:text-rose-300">
                    Mutated Variant · {compareMutantEntry.pdbId}
                  </span>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {compareMutantCheckpoint.title}
                  </p>
                </div>
              </div>
              <Suspense
                fallback={
                  <div className="h-[280px] sm:h-[320px] flex items-center justify-center text-xs text-slate-500">
                    Loading mutant 3D structure…
                  </div>
                }
              >
                <RealStructureCanvas
                  compact
                  offlineOnly={zeroDataMode}
                  structure={compareMutantEntry}
                  checkpoint={compareMutantCheckpoint}
                  syncedResidue={null}
                  colorLens={compareLens}
                  representation={compareStyle}
                  autoSpin={false}
                  isDark={isDark}
                  resetSignal={0}
                  onInspectAtom={() => {}}
                />
              </Suspense>
            </div>
          </div>

          <UniProtDomainPanel uniprotId={compareNormalEntry.uniprotId} />
        </div>
      ) : (
        /* Main 4-Stage Progressive Real-Structure Workbench */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Stage Tabs */}
          <div
            className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60"
            role="tablist"
            aria-label="Molecular biology stages"
          >
            {STRUCTURE_STAGES.map((stage) => {
              const isActive = !customEntry && activeStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectStage(stage.id)}
                  className={`min-h-[52px] px-3.5 py-2.5 text-left border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-sky-600 ${
                    isActive
                      ? 'border-sky-600 dark:border-sky-400 bg-white dark:bg-slate-900 text-slate-950 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                    {stage.stepLabel}
                  </div>
                  <div className="text-sm font-semibold leading-tight mt-0.5">
                    {stage.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Molecule Picker Bar inside active stage */}
          {!customEntry && (
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {stageEntries.map((item) => {
                  const isSelected = activeStructure.id === item.id;
                  const isHbSAlert = item.id === 'hbb-sickle-2hbs' && isSickleMutated;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectCurated(item.id)}
                      aria-pressed={isSelected}
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        isSelected
                          ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                          : isHbSAlert
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border-amber-400 dark:border-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{item.shortTitle}</span>
                      <span className="font-mono text-[11px] opacity-80">
                        ({item.pdbId})
                      </span>
                    </button>
                  );
                })}
              </div>

              {canUseMolstar && !zeroDataMode && (
                <div
                  className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                  role="group"
                  aria-label="3D Viewer engine"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setViewerEngine('3dmol');
                      onActivateViewer();
                    }}
                    aria-pressed={viewerEngine === '3dmol'}
                    className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      viewerEngine === '3dmol'
                        ? 'bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    3Dmol.js
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewerEngine('molstar');
                      onActivateViewer();
                    }}
                    aria-pressed={viewerEngine === 'molstar'}
                    className={`min-h-[44px] px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      viewerEngine === 'molstar'
                        ? 'bg-white dark:bg-slate-700 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    Mol* (BinaryCIF)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Two-Zone Sandbox Layout: 3D Stage (left/top) + Guided Molecular Tour Deck (right/bottom) */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left 7 columns: Interactive 3D Stage & Visual Lenses */}
            <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
              {/* Compact Viewer Controls Strip (for 3Dmol.js mode) */}
              {viewerEngine === '3dmol' && (
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="inline-flex flex-wrap items-center gap-1"
                    role="group"
                    aria-label="Molecular representation"
                  >
                    {REPRESENTATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setRepresentation(opt.id);
                          onActivateViewer();
                        }}
                        aria-pressed={representation === opt.id}
                        className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                          representation === opt.id
                            ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white border-slate-400 dark:border-slate-600 shadow-xs'
                            : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoSpin((prev) => !prev);
                        onActivateViewer();
                      }}
                      aria-pressed={autoSpin}
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        autoSpin
                          ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border-sky-400 dark:border-sky-600 font-semibold'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{autoSpin ? 'Spin: On' : 'Spin'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSyncWithLabBead(false);
                        setManualFocusResidue(null);
                        setResetSignal((n) => n + 1);
                        onActivateViewer();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>
              )}

              {/* 3D Stage: On-Demand Gate -> 3Dmol.js OR Mol* BinaryCIF Embed */}
              {!isViewerActivated ? (
                <div className="w-full h-[340px] sm:h-[420px] flex flex-col items-center justify-center gap-4 px-6 text-center bg-slate-50 dark:bg-slate-950">
                  <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-700 dark:text-sky-300">
                    <Atom className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Ready to inspect {activeStructure.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Load live experimental atomic coordinates from open science databases, or
                      open the instant 0 KB offline 3D model if you are on limited data or school
                      Wi-Fi.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={onActivateViewer}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-5 text-sm font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                    >
                      <Atom className="w-4 h-4" aria-hidden="true" />
                      <span>Load live 3D ({activeStructure.pdbId})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZeroDataMode(true);
                        setViewerEngine('3dmol');
                        onActivateViewer();
                      }}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-4 text-sm font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <WifiOff className="w-4 h-4" aria-hidden="true" />
                      <span>Open Offline 3D (0 KB)</span>
                    </button>
                  </div>
                </div>
              ) : viewerEngine === 'molstar' && canUseMolstar && !zeroDataMode ? (
                <div className="relative w-full h-[360px] sm:h-[440px] bg-slate-950">
                  <iframe
                    src={buildMolstarEmbedUrl(activeStructure.pdbId)}
                    title={`Mol* BinaryCIF 3D viewer for ${activeStructure.title}`}
                    className="w-full h-full border-0"
                    loading="lazy"
                    allowFullScreen
                  />
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="w-full h-[340px] sm:h-[420px] flex flex-col items-center justify-center gap-2 px-4 text-center bg-slate-50 dark:bg-slate-950">
                      <div className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-sky-600 animate-spin" />
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Loading 3Dmol.js molecular engine…
                      </p>
                    </div>
                  }
                >
                  <RealStructureCanvas
                    offlineOnly={zeroDataMode}
                    structure={activeStructure}
                    checkpoint={activeCheckpoint}
                    syncedResidue={syncedResidue}
                    colorLens={colorLens}
                    representation={representation}
                    autoSpin={autoSpin}
                    isDark={isDark}
                    resetSignal={resetSignal}
                    onInspectAtom={setInspectedAtom}
                  />
                </Suspense>
              )}

              {/* Color Lens Selector + Atom Inspector Footer */}
              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
                {viewerEngine === '3dmol' ? (
                  <>
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="group"
                      aria-label="Color lens"
                    >
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mr-1">
                        Color lens:
                      </span>
                      {COLOR_LENS_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setColorLens(opt.id);
                            onActivateViewer();
                          }}
                          aria-pressed={colorLens === opt.id}
                          className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                            colorLens === opt.id
                              ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-950 dark:text-sky-200 border-sky-500 dark:border-sky-500'
                              : 'bg-slate-50 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {activeLensInfo.legend}
                    </p>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      {inspectedAtom ? (
                        <span className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          Inspected atom:{' '}
                          <strong>
                            {inspectedAtom.resn} {inspectedAtom.resi}
                          </strong>{' '}
                          · Chain {inspectedAtom.chain} · Atom {inspectedAtom.atom} (
                          {inspectedAtom.elem})
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Drag to rotate · Scroll/pinch to zoom · Tap any atom to inspect its chain
                          &amp; residue.
                        </span>
                      )}
                      {inspectedAtom && (
                        <button
                          type="button"
                          onClick={() => setInspectedAtom(null)}
                          className="min-h-[44px] min-w-[44px] px-2 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline rounded-md focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Running <strong className="font-semibold text-slate-900 dark:text-slate-100">Mol* BinaryCIF</strong>{' '}
                      (ideal for 200,000-atom complexes like the Human 80S Ribosome). Use the wrench
                      icon in the top-right of the Mol* canvas to open advanced chain/surface controls.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Blocked on school Wi-Fi or slow?
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewerEngine('3dmol')}
                        className="inline-flex items-center justify-center min-h-[44px] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                      >
                        Switch to 3Dmol.js
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setZeroDataMode(true);
                          setViewerEngine('3dmol');
                          onActivateViewer();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                      >
                        <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open Offline 3D (0 KB)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 columns: Guided Molecular Tour & Open-Science Concept Deck */}
            <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-5 bg-white dark:bg-slate-900">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                      {activeStructure.source === 'alphafold'
                        ? 'AlphaFold'
                        : activeStructure.source === 'esmfold'
                          ? 'ESMFold'
                          : activeStructure.source === 'inline'
                            ? 'Offline 3D'
                            : 'PDB'}{' '}
                      {activeStructure.pdbId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeStructure.methodSummary}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeStructure.organism}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-slate-50 leading-snug">
                    {activeStructure.title}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {activeStructure.summary}
                  </p>
                  <p className="text-xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-lg px-3 py-2 leading-relaxed">
                    {activeStructure.labConnection}
                  </p>
                </div>

                {/* Guided Molecular Tour Checkpoints */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Guided molecular tour (tap a stop to focus camera):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                    {activeStructure.checkpoints.map((cp) => {
                      const isActive = !syncedResidue && activeCheckpoint?.id === cp.id;
                      return (
                        <button
                          key={cp.id}
                          type="button"
                          onClick={() => {
                            if (viewerEngine !== '3dmol' && activeStructure.preferredEngine !== 'molstar') {
                              setViewerEngine('3dmol');
                            }
                            handleSelectCheckpoint(cp.id);
                          }}
                          aria-pressed={isActive}
                          className={`min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                            isActive
                              ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-600 dark:border-sky-500 text-slate-950 dark:text-white'
                              : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold leading-snug">{cp.label}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {cp.explanation}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Synchronized 1D <-> 3D Codon-to-Residue Bridge */}
                {canMapLabCodons && activeStructure.codonMapping && aminoAcids.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Sync with Step 3 amino-acid chain
                      </span>
                      {syncedResidue && (
                        <button
                          type="button"
                          onClick={() => {
                            setSyncWithLabBead(false);
                            setManualFocusResidue(null);
                            onSelectBeadIndex(null);
                          }}
                          className="min-h-[44px] min-w-[44px] px-2 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline rounded-md focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          Reset focus
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {activeStructure.codonMapping.numberingNote}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {aminoAcids.map((item, idx) => {
                        const mapped = mapLabCodonToStructureResidue(
                          activeStructure,
                          item.codonIndex,
                        );
                        if (!mapped) return null;
                        const isSelected =
                          !manualFocusResidue && syncWithLabBead && selectedBeadIndex === idx;
                        return (
                          <button
                            key={`${item.codonIndex}-${item.codon}`}
                            type="button"
                            onClick={() => {
                              setViewerEngine('3dmol');
                              setManualFocusResidue(null);
                              setSyncWithLabBead(true);
                              onSelectBeadIndex(idx);
                              onActivateViewer();
                            }}
                            aria-pressed={isSelected}
                            className={`min-h-[44px] min-w-[44px] px-2.5 text-xs font-mono font-semibold rounded-lg border transition-colors tabular-nums focus-visible:outline-2 focus-visible:outline-sky-600 ${
                              isSelected
                                ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-400'
                                : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {item.entry.three}
                            {mapped.resi}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Open-Science Resources Footer */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Open-science resources for {activeStructure.shortTitle}:
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeStructure.resources.rcsbUrl && (
                    <a
                      href={activeStructure.resources.rcsbUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <span>RCSB PDB</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {activeStructure.resources.molstarUrl && (
                    <a
                      href={activeStructure.resources.molstarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <span>Open in Mol*</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {activeStructure.resources.pdb101Url && (
                    <a
                      href={activeStructure.resources.pdb101Url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <span>PDB-101 Article</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {activeStructure.resources.uniprotUrl && (
                    <a
                      href={activeStructure.resources.uniprotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <span>UniProt</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {activeStructure.resources.alphafoldUrl && (
                    <a
                      href={activeStructure.resources.alphafoldUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <span>AlphaFold DB</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* UniProt Protein Domain Bar & ClinVar Pathogenic Variants */}
          <UniProtDomainPanel
            uniprotId={activeStructure.uniprotId}
            onFocusVariant={(chain, resi, label) => {
              setViewerEngine('3dmol');
              setManualFocusResidue({ chain, resi, label });
              onActivateViewer();
            }}
          />
        </div>
      )}
    </section>
  );
}
