import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Atom, Maximize2, Minimize2, RefreshCw, RotateCcw } from 'lucide-react';
import type { TranslatedCodon } from '../biology.ts';
import {
  buildOfflinePeptidePdb,
  getStructureById,
  mapLabCodonToStructureResidue,
  type ColorLens,
  type MolecularStructureEntry,
  type RepresentationStyle,
} from '../molecularStructures.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';
import type { InspectedAtomInfo } from './RealStructureCanvas.tsx';

const ProteinViewer3D = lazy(() => import('./ProteinViewer3D.tsx'));
const RealStructureCanvas = lazy(() => import('./RealStructureCanvas.tsx'));

export type ProteinViewMode = '3d' | 'real-fold' | '2d';
type RealFoldMode = 'alpha' | 'beta' | 'esmfold' | 'crystal';

export interface ProteinViewerProps {
  aminoAcids: TranslatedCodon[];
  reachedStopCodon: boolean;
  stopCodon: TranslatedCodon | null;
  hasStartCodon: boolean;
  statusMessage: string;
  leftoverBases: string;
  viewMode: ProteinViewMode;
  onViewModeChange: (mode: ProteinViewMode) => void;
  selectedIndex: number | null;
  onSelectBead: (index: number | null) => void;
  changedIndices?: ReadonlySet<number>;
  highlightedIndices?: ReadonlySet<number>;
  highlightStop?: boolean;
  filterActive?: boolean;
  compact?: boolean;
  title?: string;
  isDark?: boolean;
  /** Optional curated PDB structure ID matching the currently loaded biological gene/example. */
  matchedStructureId?: string | null;
  /** True when the current DNA matches a curated gene/scenario with a real crystal PDB counterpart. */
  hasMatchedCrystal?: boolean;
}

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      return { supported: false, isSoftwareGl: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export function ProteinViewer({
  aminoAcids,
  reachedStopCodon,
  stopCodon,
  hasStartCodon,
  statusMessage,
  leftoverBases,
  viewMode,
  onViewModeChange,
  selectedIndex,
  onSelectBead,
  changedIndices,
  highlightedIndices,
  highlightStop = false,
  filterActive = false,
  compact = false,
  title = 'Protein chain',
  isDark = false,
  matchedStructureId = null,
  hasMatchedCrystal = false,
}: ProteinViewerProps) {
  const stageSentinelRef = useRef<HTMLDivElement | null>(null);
  const webglInfo = useMemo(() => detectWebGLSupport(), []);
  const [webglUnavailable, setWebglUnavailable] = useState(!webglInfo.supported);
  const [autoRotate, setAutoRotate] = useState(false);
  const [isFolded, setIsFolded] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [shouldLoad3D, setShouldLoad3D] = useState(false);

  // Real 3D Atomic Fold tab controls
  const [realFoldMode, setRealFoldMode] = useState<RealFoldMode>('alpha');
  const [realRep, setRealRep] = useState<RepresentationStyle>('cartoon');
  const [realLens, setRealLens] = useState<ColorLens>('polarity');
  const [inspectedAtom, setInspectedAtom] = useState<InspectedAtomInfo | null>(null);

  // Note: 'real-fold' stays accessible even without WebGL because RealStructureCanvas provides a clean 2D study fallback.
  const effectiveMode: ProteinViewMode =
    viewMode === '3d' && webglUnavailable ? '2d' : viewMode;

  const matchedCrystal = useMemo(() => {
    if (!hasMatchedCrystal || !matchedStructureId) return null;
    return getStructureById(matchedStructureId) ?? null;
  }, [hasMatchedCrystal, matchedStructureId]);

  // If the student switches to a custom sequence without a matching crystal PDB, leave 'crystal' mode cleanly
  useEffect(() => {
    if (realFoldMode === 'crystal' && !matchedCrystal) {
      setRealFoldMode('alpha');
    }
  }, [realFoldMode, matchedCrystal]);

  const oneLetterSeq = useMemo(
    () => aminoAcids.map((a) => a.entry.one).join(''),
    [aminoAcids],
  );

  // Build the active atomic structure entry for the Real 3D Fold tab
  const realFoldStructure: MolecularStructureEntry | null = useMemo(() => {
    if (!hasStartCodon || oneLetterSeq.length === 0) return null;

    if (realFoldMode === 'crystal' && matchedCrystal) {
      return matchedCrystal;
    }

    if (realFoldMode === 'esmfold') {
      return {
        id: `step3-esmfold-${oneLetterSeq}`,
        stage: 'proteins',
        title: `AI 3D Fold of Your Chain (${oneLetterSeq.length} aa)`,
        shortTitle: 'Your Protein (ESMFold)',
        source: 'esmfold',
        pdbId: 'ESMFOLD',
        fileFormat: 'pdb',
        esmSequence: oneLetterSeq,
        proteinChains: ['A'],
        organism: 'Meta ESMFold (with instant offline α-helix fallback)',
        methodSummary: 'ESM-2 AI Fold Prediction',
        summary: `Predicted 3D atomic fold for your exact translated sequence (${oneLetterSeq}).`,
        labConnection: 'Colors match the chemical groups of your translated amino acids.',
        defaultLens: 'polarity',
        defaultStyle: 'cartoon',
        checkpoints: [],
        resources: {},
      };
    }

    const conf = realFoldMode === 'beta' ? 'beta' : 'alpha';
    return {
      id: `step3-inline-${conf}-${oneLetterSeq}`,
      stage: 'proteins',
      title: `Your Translated Protein (${oneLetterSeq.length} aa · ${conf === 'alpha' ? 'α-Helix' : 'β-Strand'})`,
      shortTitle: conf === 'alpha' ? 'α-Helix (Offline)' : 'β-Strand (Offline)',
      source: 'inline',
      pdbId: conf === 'alpha' ? 'ALPHA-3D' : 'BETA-3D',
      fileFormat: 'pdb',
      inlinePdbData: buildOfflinePeptidePdb(oneLetterSeq, conf, 'A', 1),
      proteinChains: ['A'],
      organism: 'Built 100% offline from your Step 3 sequence',
      methodSummary:
        conf === 'alpha' ? 'Ideal α-Helix · 3.6 res/turn' : 'Extended β-Strand · 3.3 Å/res',
      summary: `Real atomic N–Cα–C–O–Cβ backbone folded from your translated sequence (${oneLetterSeq}).`,
      labConnection: 'Switch between Ribbon, All-atom, and Surface or tap any residue to inspect.',
      defaultLens: 'polarity',
      defaultStyle: 'cartoon',
      checkpoints: [],
      resources: {},
    };
  }, [hasStartCodon, oneLetterSeq, realFoldMode, matchedCrystal]);

  // Defer downloading the Three.js bundle until the 3D bead stage nears the viewport
  useEffect(() => {
    if (effectiveMode !== '3d' || !hasStartCodon || shouldLoad3D) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoad3D(true);
      return;
    }
    const el = stageSentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoad3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [effectiveMode, hasStartCodon, shouldLoad3D]);

  const selectedAmino =
    selectedIndex !== null && aminoAcids[selectedIndex]
      ? aminoAcids[selectedIndex]
      : null;

  const syncedRealResidue = useMemo(() => {
    if (!selectedAmino || !realFoldStructure) return null;
    if (realFoldMode === 'crystal' && matchedCrystal) {
      const mapped = mapLabCodonToStructureResidue(
        matchedCrystal,
        selectedAmino.codonIndex,
      );
      if (!mapped) return null;
      return {
        chain: mapped.chain,
        resi: mapped.resi,
        label: `#${selectedAmino.codonIndex} → ${selectedAmino.entry.three}${mapped.resi}`,
      };
    }
    return {
      chain: 'A',
      resi: (selectedIndex ?? 0) + 1,
      label: `#${selectedAmino.codonIndex} ${selectedAmino.entry.three} (${selectedAmino.codon})`,
    };
  }, [selectedAmino, selectedIndex, realFoldStructure, realFoldMode, matchedCrystal]);

  const stageHeightClass = compact
    ? 'h-[260px] sm:h-[300px]'
    : 'h-[300px] sm:h-[360px]';

  const handleInspectRealAtom = (info: InspectedAtomInfo | null) => {
    setInspectedAtom(info);
    if (!info) return;
    if (realFoldMode !== 'crystal' && info.resi >= 1 && info.resi <= aminoAcids.length) {
      onSelectBead(info.resi - 1);
    }
  };

  return (
    <div
      ref={stageSentinelRef}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {hasStartCodon
              ? `${aminoAcids.length} amino ${aminoAcids.length === 1 ? 'acid' : 'acids'} · ${statusMessage}`
              : statusMessage}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {effectiveMode !== 'real-fold' && aminoAcids.length >= 2 && (
            <button
              type="button"
              onClick={() => setIsFolded((prev) => !prev)}
              aria-pressed={isFolded}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                isFolded
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-200 border-emerald-500 dark:border-emerald-600'
                  : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {isFolded ? (
                <Maximize2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              )}
              <span>{isFolded ? 'Unfold chain' : 'Fold chain'}</span>
            </button>
          )}

          {(effectiveMode === '3d' || effectiveMode === 'real-fold') && aminoAcids.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                aria-pressed={autoRotate}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  autoRotate
                    ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border-sky-400 dark:border-sky-600 font-semibold'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{autoRotate ? 'Auto-rotate: On' : 'Auto-rotate'}</span>
              </button>

              <button
                type="button"
                onClick={() => setResetSignal((n) => n + 1)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                aria-label="Reset 3D camera view"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset view</span>
              </button>
            </>
          )}

          <div
            className="inline-flex flex-wrap items-center p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg"
            role="tablist"
            aria-label="Protein view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === '3d'}
              onClick={() => {
                if (!webglUnavailable) {
                  setShouldLoad3D(true);
                  onViewModeChange('3d');
                }
              }}
              disabled={webglUnavailable}
              className={`min-h-[44px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === '3d'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              } ${webglUnavailable ? 'opacity-45 cursor-not-allowed' : ''}`}
            >
              3D Beads
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'real-fold'}
              onClick={() => onViewModeChange('real-fold')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === 'real-fold'
                  ? 'bg-white dark:bg-slate-700 text-sky-900 dark:text-sky-200 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Atom className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Real 3D Fold</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === '2d'}
              onClick={() => onViewModeChange('2d')}
              className={`min-h-[44px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === '2d'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              2D View
            </button>
          </div>
        </div>
      </div>

      {/* Stage */}
      {!hasStartCodon ? (
        <div className="px-6 py-12 text-center bg-slate-50/50 dark:bg-slate-950/60">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No start codon (ATG) found.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Translation starts at the first AUG codon in mRNA (ATG in the DNA coding
            strand). Add ATG to build a protein chain.
          </p>
        </div>
      ) : effectiveMode === 'real-fold' && realFoldStructure ? (
        <div className="bg-slate-50 dark:bg-slate-950">
          {/* Real 3D Atomic Fold sub-controls */}
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Atomic 3D fold model"
            >
              <button
                type="button"
                onClick={() => {
                  setRealFoldMode('alpha');
                  setInspectedAtom(null);
                }}
                aria-pressed={realFoldMode === 'alpha'}
                className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  realFoldMode === 'alpha'
                    ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                α-Helix (Offline)
              </button>
              <button
                type="button"
                onClick={() => {
                  setRealFoldMode('beta');
                  setInspectedAtom(null);
                }}
                aria-pressed={realFoldMode === 'beta'}
                className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  realFoldMode === 'beta'
                    ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                β-Strand (Offline)
              </button>
              <button
                type="button"
                onClick={() => {
                  setRealFoldMode('esmfold');
                  setInspectedAtom(null);
                }}
                aria-pressed={realFoldMode === 'esmfold'}
                className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  realFoldMode === 'esmfold'
                    ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                AI Fold (ESMFold)
              </button>
              {matchedCrystal && (
                <button
                  type="button"
                  onClick={() => {
                    setRealFoldMode('crystal');
                    setInspectedAtom(null);
                  }}
                  aria-pressed={realFoldMode === 'crystal'}
                  className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    realFoldMode === 'crystal'
                      ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-500'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  }`}
                >
                  Real PDB ({matchedCrystal.pdbId})
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className="inline-flex items-center gap-1"
                role="group"
                aria-label="Atomic style"
              >
                {(
                  [
                    { id: 'cartoon', label: 'Ribbon' },
                    { id: 'stick', label: 'All-atom' },
                    { id: 'surface', label: 'Surface' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRealRep(opt.id)}
                    aria-pressed={realRep === opt.id}
                    className={`min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      realRep === opt.id
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div
                className="inline-flex items-center gap-1"
                role="group"
                aria-label="Atomic color lens"
              >
                {(
                  [
                    { id: 'polarity', label: 'Polarity' },
                    { id: 'hydrophobicity', label: 'Hydrophobicity' },
                    { id: 'secondary', label: 'Helix/Sheet' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRealLens(opt.id)}
                    aria-pressed={realLens === opt.id}
                    className={`min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      realLens === opt.id
                        ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-950 dark:text-sky-200 border-sky-500'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Suspense
            fallback={
              <div
                className={`w-full ${stageHeightClass} flex flex-col items-center justify-center gap-2 px-4 text-center bg-slate-50 dark:bg-slate-950`}
                role="status"
              >
                <div className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-sky-600 animate-spin" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Loading atomic 3D fold engine…
                </p>
              </div>
            }
          >
            <RealStructureCanvas
              compact={compact}
              structure={realFoldStructure}
              checkpoint={
                realFoldMode === 'crystal' && matchedCrystal
                  ? (matchedCrystal.checkpoints[0] ?? null)
                  : null
              }
              syncedResidue={syncedRealResidue}
              colorLens={realLens}
              representation={realRep}
              autoSpin={autoRotate}
              isDark={isDark}
              resetSignal={resetSignal}
              onInspectAtom={handleInspectRealAtom}
            />
          </Suspense>

          {/* Compact residue tap strip to spotlight any amino acid directly on the 3D atomic fold */}
          {aminoAcids.length > 0 && (
            <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {realFoldStructure.shortTitle}:
                  </strong>{' '}
                  {realFoldMode === 'crystal'
                    ? `${realFoldStructure.methodSummary} · Tap a residue below or click any atom in 3D`
                    : 'Drag to rotate · Pinch/scroll to zoom · Tap any atom or residue below to zoom in'}
                </span>
                {inspectedAtom && (
                  <span className="font-mono text-sky-800 dark:text-sky-300 font-semibold tabular-nums">
                    Atom: {inspectedAtom.resn} {inspectedAtom.resi} ({inspectedAtom.atom})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {aminoAcids.map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  const visual = AMINO_GROUP_VISUALS[item.entry.group];
                  return (
                    <button
                      key={`${item.codonIndex}-${item.codon}-${idx}`}
                      type="button"
                      onClick={() => onSelectBead(isSelected ? null : idx)}
                      aria-pressed={isSelected}
                      className={`inline-flex items-center gap-1 min-h-[44px] min-w-[44px] px-2.5 text-xs font-mono font-semibold rounded-lg border transition-colors tabular-nums focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        isSelected
                          ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${visual.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span>
                        {item.entry.three}
                        {item.codonIndex}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : effectiveMode === '3d' ? (
        <div className="relative bg-slate-100 dark:bg-slate-950">
          {shouldLoad3D ? (
            <Suspense
              fallback={
                <div
                  className={`w-full ${stageHeightClass} flex flex-col items-center justify-center gap-3 px-4 text-center bg-slate-100 dark:bg-slate-950`}
                  role="status"
                >
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Loading 3D protein viewer…
                  </p>
                  <button
                    type="button"
                    onClick={() => onViewModeChange('2d')}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    Use fast 2D View instead
                  </button>
                </div>
              }
            >
              <ProteinViewer3D
                aminoAcids={aminoAcids}
                reachedStopCodon={reachedStopCodon}
                stopCodon={stopCodon}
                selectedIndex={selectedIndex}
                onSelectBead={onSelectBead}
                changedIndices={changedIndices}
                highlightedIndices={highlightedIndices}
                highlightStop={highlightStop}
                filterActive={filterActive}
                compact={compact}
                autoRotate={autoRotate}
                isFolded={isFolded}
                isDark={isDark}
                resetSignal={resetSignal}
                isSoftwareGl={webglInfo.isSoftwareGl}
                onWebglUnavailable={() => setWebglUnavailable(true)}
              />
            </Suspense>
          ) : (
            <div
              className={`w-full ${stageHeightClass} flex flex-col items-center justify-center gap-3 px-4 text-center bg-slate-100 dark:bg-slate-950`}
            >
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                3D viewer loads automatically when scrolled into view.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShouldLoad3D(true)}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  Load 3D Beads now
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('real-fold')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-700 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Real 3D Fold</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('2d')}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  Switch to 2D View
                </button>
              </div>
            </div>
          )}
          <p className="px-4 py-2 text-xs text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isFolded
                ? 'Simplified 3D fold: hydrophobic (nonpolar) beads tuck inward while polar & charged beads face outward toward water.'
                : 'Drag to rotate · Pinch or scroll to zoom · Tap any bead to inspect'}
            </span>
            <span>Switch to Real 3D Fold or 2D View anytime</span>
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-6 bg-slate-50/60 dark:bg-slate-950/70 space-y-3">
          {webglUnavailable && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Showing fast 2D view because WebGL 3D is unavailable on this browser.
            </p>
          )}
          {isFolded && (
            <p className="text-xs text-emerald-950 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2">
              <strong className="font-semibold">Simplified 2D fold:</strong> hydrophobic
              (nonpolar) beads pull inward while polar and charged beads project outward
              to interact with water.
            </p>
          )}
          <div
            className={`flex flex-wrap items-center transition-all duration-500 ${
              isFolded
                ? 'justify-center max-w-lg mx-auto gap-y-2 gap-x-1 py-4 px-4 rounded-3xl bg-sky-50/60 dark:bg-sky-950/40 border border-dashed border-sky-300 dark:border-sky-700'
                : 'gap-y-5 gap-x-2'
            }`}
            role="list"
            aria-label="2D amino-acid bead chain"
          >
            {aminoAcids.map((item, idx) => {
              const visual = AMINO_GROUP_VISUALS[item.entry.group];
              const isSelected = selectedIndex === idx;
              const isChanged = changedIndices?.has(idx) ?? false;
              const isStartBead = idx === 0;
              const isFilterMatch =
                filterActive && (highlightedIndices?.has(idx) ?? false);
              const isDimmed = filterActive && !isFilterMatch && !isSelected;

              return (
                <div
                  key={`${item.codonIndex}-${item.codon}-${idx}`}
                  className="flex items-center"
                  role="listitem"
                >
                  <div
                    className={`flex flex-col items-center transition-all duration-200 ${
                      isDimmed ? 'opacity-35 scale-95' : 'opacity-100'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold tracking-tight mb-1 h-3.5 leading-none ${
                        isFilterMatch
                          ? 'text-sky-700 dark:text-sky-300'
                          : isStartBead
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-transparent select-none'
                      }`}
                    >
                      {isFilterMatch
                        ? isStartBead
                          ? 'START · MATCH'
                          : 'MATCH'
                        : isStartBead
                          ? 'START'
                          : '·'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectBead(isSelected ? null : idx)}
                      className={`group flex flex-col items-center justify-center min-w-[74px] min-h-[74px] px-2.5 py-2 rounded-full border-2 transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                        visual.bgClass
                      } ${visual.textClass} ${
                        isFilterMatch
                          ? 'ring-4 ring-sky-500/75 border-slate-950 dark:border-white scale-105 shadow-md'
                          : isSelected
                            ? 'ring-4 ring-sky-500/40 border-slate-900 dark:border-white scale-105'
                            : isChanged
                              ? 'ring-4 ring-amber-400/60 border-slate-900 dark:border-amber-200'
                              : isStartBead
                                ? 'ring-4 ring-emerald-400/60 border-emerald-900 dark:border-emerald-300'
                                : visual.borderClass
                      }`}
                      aria-pressed={isSelected}
                      aria-label={`${isStartBead ? 'Start codon, ' : ''}${isFilterMatch ? 'Filter match, ' : ''}Position ${item.codonIndex}: ${item.entry.name} (${item.entry.three}, ${item.entry.one}), codon ${item.codon}`}
                    >
                      <span className="text-sm font-bold leading-tight">
                        {item.entry.three} ({item.entry.one})
                      </span>
                      <span className="font-mono text-[11px] opacity-90 mt-0.5 tabular-nums">
                        {item.codon}
                      </span>
                    </button>
                  </div>
                  {(idx < aminoAcids.length - 1 || (reachedStopCodon && stopCodon)) && (
                    <span
                      className={`w-4 h-1 bg-slate-400 dark:bg-slate-600 mx-0.5 mt-4 rounded-full shrink-0 transition-opacity ${
                        filterActive ? 'opacity-40' : 'opacity-100'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}

            {reachedStopCodon && stopCodon && (
              <div
                className={`flex flex-col items-center transition-all duration-200 ${
                  filterActive && !highlightStop
                    ? 'opacity-35 scale-95'
                    : filterActive && highlightStop
                      ? 'scale-105'
                      : ''
                }`}
                role="listitem"
                aria-label={`Stop codon ${stopCodon.codon}`}
              >
                <span className="text-[10px] font-bold tracking-tight mb-1 h-3.5 leading-none text-red-700 dark:text-red-400">
                  {filterActive && highlightStop ? 'STOP · MATCH' : 'STOP'}
                </span>
                <div className="flex flex-col items-center justify-center min-w-[78px] min-h-[74px] px-2 py-1.5 rounded-2xl border-2 border-red-400 ring-4 ring-red-500/45 shadow-[0_0_16px_rgba(239,68,68,0.55)] bg-[repeating-linear-gradient(-45deg,#1e293b_0px,#1e293b_7px,#b91c1c_7px,#b91c1c_14px)] text-white">
                  <div className="flex flex-col items-center rounded-lg bg-slate-950/85 border border-red-400/50 px-2 py-1">
                    <span className="text-xs font-bold leading-tight">Stop (*)</span>
                    <span className="font-mono text-[11px] text-red-200 mt-0.5 tabular-nums">
                      {stopCodon.codon}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {!reachedStopCodon && (
              <div className="ml-2 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-xs font-medium">
                No stop codon reached
                {leftoverBases ? ` (+ ${leftoverBases} leftover)` : ''}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selected bead details + Chemical Group Legend */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        {selectedAmino ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                #{selectedAmino.codonIndex} {selectedAmino.entry.name} ({selectedAmino.entry.three} / {selectedAmino.entry.one})
              </span>
              <span className="text-slate-400 dark:text-slate-500 mx-2" aria-hidden="true">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                mRNA {selectedAmino.codon} (DNA {selectedAmino.dnaCodon})
              </span>
              <span className="text-slate-400 dark:text-slate-500 mx-2" aria-hidden="true">·</span>
              <span className="text-slate-700 dark:text-slate-300">
                {AMINO_GROUP_VISUALS[selectedAmino.entry.group].label}:{' '}
                {AMINO_GROUP_VISUALS[selectedAmino.entry.group].shortDesc}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectBead(null)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              Clear
            </button>
          </div>
        ) : (
          hasStartCodon && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {reachedStopCodon
                ? `Stopped at ${stopCodon?.codon}. Tap any bead or residue to see its full name, codon, and chemical group.`
                : `No stop codon reached${leftoverBases ? ` (leftover mRNA: ${leftoverBases})` : ''}. Tap any bead or residue to inspect it.`}
            </p>
          )
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {effectiveMode === 'real-fold' && realLens === 'hydrophobicity'
              ? 'Hydrophobicity:'
              : effectiveMode === 'real-fold' && realLens === 'secondary'
                ? 'Secondary fold:'
                : 'Chemical groups:'}
          </span>
          {effectiveMode === 'real-fold' && realLens === 'hydrophobicity' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-orange-600" aria-hidden="true" />
                <span>Strongly hydrophobic</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500" aria-hidden="true" />
                <span>Mildly hydrophobic</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky-600" aria-hidden="true" />
                <span>Polar hydrophilic</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-blue-700" aria-hidden="true" />
                <span>Charged hydrophilic</span>
              </span>
            </>
          ) : effectiveMode === 'real-fold' && realLens === 'secondary' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-600" aria-hidden="true" />
                <span>Alpha-helix</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky-600" aria-hidden="true" />
                <span>Beta-sheet</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-400" aria-hidden="true" />
                <span>Coil / loop</span>
              </span>
            </>
          ) : (
            <>
              {(['nonpolar', 'polar', 'acidic', 'basic'] as const).map((group) => (
                <span key={group} className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-3 h-3 rounded-full ${AMINO_GROUP_VISUALS[group].swatchClass}`}
                    aria-hidden="true"
                  />
                  <span>{AMINO_GROUP_VISUALS[group].label}</span>
                </span>
              ))}
              {effectiveMode !== 'real-fold' && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-xs border border-red-500 ring-2 ring-red-400/45 bg-[repeating-linear-gradient(-45deg,#1e293b_0px,#1e293b_3px,#b91c1c_3px,#b91c1c_6px)]"
                    aria-hidden="true"
                  />
                  <span>Stop codon</span>
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
