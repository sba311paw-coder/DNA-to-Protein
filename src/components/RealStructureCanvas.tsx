import { useEffect, useRef, useState } from 'react';
import type { AtomSpec, GLViewer } from '3dmol';
import {
  buildAlphaFoldApiUrl,
  buildOfflineFallbackPdbForStructure,
  buildOfflinePeptidePdb,
  buildRcsbDownloadUrl,
  type ColorLens,
  type MolecularCheckpoint,
  type MolecularStructureEntry,
  type RepresentationStyle,
  type StructureSelectionSpec,
} from '../molecularStructures.ts';

export interface InspectedAtomInfo {
  chain: string;
  resn: string;
  resi: number;
  atom: string;
  elem: string;
  isNucleic: boolean;
}

export interface RealStructureCanvasProps {
  structure: MolecularStructureEntry;
  checkpoint: MolecularCheckpoint | null;
  syncedResidue: { chain: string; resi: number; label: string } | null;
  colorLens: ColorLens;
  representation: RepresentationStyle;
  autoSpin: boolean;
  isDark: boolean;
  resetSignal: number;
  compact?: boolean;
  offlineOnly?: boolean;
  onInspectAtom: (info: InspectedAtomInfo | null) => void;
}

interface CachedStructure {
  data: string;
  format: 'pdb' | 'cif';
  fallbackNotice?: string;
}

const structureCache = new Map<string, CachedStructure>();

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

const DNA_RESNAMES = new Set(['DA', 'DT', 'DG', 'DC', 'DI', 'DU']);
const RNA_RESNAMES = new Set(['A', 'U', 'G', 'C', 'I', 'PSU', '5MC', '2MG', 'H2U', 'M2G', 'OMG', 'YG', '5MU', '1MA', '7MG']);
const HYDROPHOBIC_STRONG = new Set(['ILE', 'VAL', 'LEU', 'PHE', 'CYS', 'MET', 'ALA']);
const HYDROPHOBIC_MILD = new Set(['GLY', 'TRP', 'PRO', 'TYR']);
const POLAR_NEUTRAL = new Set(['SER', 'THR', 'ASN', 'GLN', 'HIS']);
const CHARGED_HYDROPHILIC = new Set(['ASP', 'GLU', 'LYS', 'ARG']);

const NONPOLAR_AA = new Set(['ALA', 'VAL', 'LEU', 'ILE', 'PRO', 'PHE', 'TRP', 'MET', 'GLY']);
const POLAR_AA = new Set(['SER', 'THR', 'CYS', 'TYR', 'ASN', 'GLN']);
const ACIDIC_AA = new Set(['ASP', 'GLU']);
const BASIC_AA = new Set(['LYS', 'ARG', 'HIS']);

const CHAIN_PALETTE = [
  '#0284c7',
  '#0d9488',
  '#6366f1',
  '#0ea5e9',
  '#8b5cf6',
  '#14b8a6',
  '#2563eb',
  '#0891b2',
];

function isNucleicAtom(atom: AtomSpec): boolean {
  const resn = (atom.resn ?? '').trim().toUpperCase();
  return DNA_RESNAMES.has(resn) || RNA_RESNAMES.has(resn);
}

function getAtomColor(
  atom: AtomSpec,
  lens: ColorLens,
  structure: MolecularStructureEntry,
): string {
  const resn = (atom.resn ?? '').trim().toUpperCase();
  const chain = (atom.chain ?? '').trim();

  if (atom.hetflag && resn === 'HEM') return '#dc2626';

  if (lens === 'hydrophobicity') {
    if (HYDROPHOBIC_STRONG.has(resn)) return '#ea580c';
    if (HYDROPHOBIC_MILD.has(resn)) return '#f59e0b';
    if (POLAR_NEUTRAL.has(resn)) return '#0284c7';
    if (CHARGED_HYDROPHILIC.has(resn)) return '#1d4ed8';
    if (DNA_RESNAMES.has(resn) || RNA_RESNAMES.has(resn)) return '#0d9488';
    return '#94a3b8';
  }

  if (lens === 'polarity') {
    if (NONPOLAR_AA.has(resn)) return '#d97706';
    if (POLAR_AA.has(resn)) return '#0d9488';
    if (ACIDIC_AA.has(resn)) return '#e11d48';
    if (BASIC_AA.has(resn)) return '#4f46e5';
    if (DNA_RESNAMES.has(resn) || RNA_RESNAMES.has(resn)) return '#0284c7';
    return '#94a3b8';
  }

  if (lens === 'secondary') {
    if (DNA_RESNAMES.has(resn)) return '#0284c7';
    if (RNA_RESNAMES.has(resn)) return '#f59e0b';
    if (atom.ss === 'h') return '#e11d48';
    if (atom.ss === 's') return '#0284c7';
    return '#94a3b8';
  }

  // 'molecule' lens: distinguish DNA, mRNA/tRNA, rRNA, and protein chains clearly
  if (structure.id === 'ribosome-1ibm') {
    if (chain === 'X') return '#f59e0b'; // mRNA
    if (chain === 'Y') return '#0284c7'; // A-site tRNA
    if (chain === 'A') return '#14b8a6'; // 16S rRNA
    return '#64748b'; // ribosomal proteins
  }

  if (structure.id === 'bdna-1bna' || structure.id.startsWith('inline-dna-')) {
    if (resn === 'DG' || resn === 'DC') return '#059669';
    if (resn === 'DA' || resn === 'DT') return '#0284c7';
    return '#64748b';
  }

  if (structure.rnaChains?.includes(chain) || RNA_RESNAMES.has(resn)) {
    return '#f59e0b';
  }
  if (structure.dnaChains?.includes(chain) || DNA_RESNAMES.has(resn)) {
    return chain === structure.dnaChains?.[1] ? '#0d9488' : '#0284c7';
  }

  const code = chain.length > 0 ? chain.charCodeAt(0) : 0;
  return CHAIN_PALETTE[code % CHAIN_PALETTE.length];
}

function to3DmolSelection(spec: StructureSelectionSpec): Record<string, unknown> {
  const sel: Record<string, unknown> = {};
  if (spec.chain !== undefined) sel.chain = spec.chain;
  if (spec.resi !== undefined) sel.resi = spec.resi;
  if (spec.hetflag !== undefined) sel.hetflag = spec.hetflag;
  if (spec.resn !== undefined) sel.resn = spec.resn;
  return sel;
}

async function fetchStructureData(
  structure: MolecularStructureEntry,
  signal: AbortSignal,
  useOffline: boolean,
): Promise<CachedStructure> {
  if (structure.source === 'inline' && structure.inlinePdbData) {
    return { data: structure.inlinePdbData, format: 'pdb' };
  }

  if (useOffline) {
    if (structure.source === 'esmfold') {
      const seq = (structure.esmSequence ?? '').trim().toUpperCase();
      return {
        data: buildOfflinePeptidePdb(seq, 'alpha'),
        format: 'pdb',
        fallbackNotice:
          'Zero-Data Offline 3D: displaying our built-in atomic alpha-helix model of your exact sequence (0 KB downloaded).',
      };
    }
    const local = buildOfflineFallbackPdbForStructure(structure);
    return {
      data: local.data,
      format: 'pdb',
      fallbackNotice: local.notice,
    };
  }

  const cacheKey = `online:${structure.source}:${structure.pdbId}:${structure.esmSequence ?? ''}`;
  const cached = structureCache.get(cacheKey);
  if (cached) return cached;

  if (structure.source === 'esmfold') {
    const seq = (structure.esmSequence ?? '').trim().toUpperCase();
    if (seq.length < 10) {
      return {
        data: buildOfflinePeptidePdb(seq, 'alpha'),
        format: 'pdb',
        fallbackNotice:
          'Peptides shorter than 10 amino acids use our instant offline atomic alpha-helix builder (ESMFold targets longer protein domains).',
      };
    }
    try {
      const resp = await fetch('https://api.esmatlas.com/foldSequence/v1/pdb/', {
        method: 'POST',
        body: seq.slice(0, 400),
        signal,
      });
      if (!resp.ok) {
        throw new Error(`ESMFold HTTP ${resp.status}`);
      }
      const pdbText = await resp.text();
      if (!pdbText.includes('ATOM')) {
        throw new Error('Unexpected ESMFold response');
      }
      const result: CachedStructure = { data: pdbText, format: 'pdb' };
      structureCache.set(cacheKey, result);
      return result;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Graceful offline/CORS fallback so students ALWAYS get a real atomic 3D peptide
      return {
        data: buildOfflinePeptidePdb(seq, 'alpha'),
        format: 'pdb',
        fallbackNotice:
          'Live ESMFold API was unavailable from this browser (offline or CORS/rate-limited); displaying our built-in offline atomic alpha-helix model of your exact sequence instead.',
      };
    }
  }

  if (structure.source === 'alphafold') {
    const metaResp = await fetch(buildAlphaFoldApiUrl(structure.pdbId), { signal });
    if (!metaResp.ok) {
      throw new Error(
        `AlphaFold DB could not find UniProt ID "${structure.pdbId}" (HTTP ${metaResp.status}).`,
      );
    }
    const entries = (await metaResp.json()) as Array<{
      pdbUrl?: string;
      cifUrl?: string;
    }>;
    const first = Array.isArray(entries) ? entries[0] : undefined;
    const coordUrl = first?.pdbUrl ?? first?.cifUrl;
    const format: 'pdb' | 'cif' = first?.pdbUrl ? 'pdb' : 'cif';
    if (!coordUrl) {
      throw new Error(`No downloadable AlphaFold coordinate file found for ${structure.pdbId}.`);
    }
    const coordResp = await fetch(coordUrl, { signal });
    if (!coordResp.ok) {
      throw new Error(`Could not download AlphaFold model for ${structure.pdbId}.`);
    }
    const data = await coordResp.text();
    const result: CachedStructure = { data, format };
    structureCache.set(cacheKey, result);
    return result;
  }

  // RCSB PDB: try requested format first, then fall back to mmCIF if .pdb is unavailable
  const primaryFormat = structure.fileFormat;
  const primaryUrl = buildRcsbDownloadUrl(structure.pdbId, primaryFormat);
  const resp = await fetch(primaryUrl, { signal });
  if (resp.ok) {
    const data = await resp.text();
    const result: CachedStructure = { data, format: primaryFormat };
    structureCache.set(cacheKey, result);
    return result;
  }

  if (primaryFormat === 'pdb') {
    const cifUrl = buildRcsbDownloadUrl(structure.pdbId, 'cif');
    const cifResp = await fetch(cifUrl, { signal });
    if (cifResp.ok) {
      const data = await cifResp.text();
      const result: CachedStructure = { data, format: 'cif' };
      structureCache.set(cacheKey, result);
      return result;
    }
  }

  throw new Error(
    `RCSB PDB entry "${structure.pdbId}" could not be loaded (HTTP ${resp.status}). Check your connection or open the instant offline 3D model below.`,
  );
}

export default function RealStructureCanvas({
  structure,
  checkpoint,
  syncedResidue,
  colorLens,
  representation,
  autoSpin,
  isDark,
  resetSignal,
  compact = false,
  offlineOnly = false,
  onInspectAtom,
}: RealStructureCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<GLViewer | null>(null);
  const loadedKeyRef = useRef<string | null>(null);
  const atomCountRef = useRef<number>(0);

  const [hasWebGL] = useState<boolean>(() => detectWebGLSupport());
  const [forceOfflineFallback, setForceOfflineFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [surfaceSkippedNote, setSurfaceSkippedNote] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  // Reset per-structure offline fallback when switching to another molecule
  useEffect(() => {
    setForceOfflineFallback(false);
  }, [structure.id, structure.pdbId, structure.source]);

  const useOffline = Boolean(offlineOnly || forceOfflineFallback);

  // Apply styles, checkpoint highlights, synced residue focus, and camera zoom
  const applyVisualStyling = (
    viewer: GLViewer,
    activeStructure: MolecularStructureEntry,
    activeCheckpoint: MolecularCheckpoint | null,
    activeSynced: { chain: string; resi: number; label: string } | null,
    lens: ColorLens,
    style: RepresentationStyle,
    dark: boolean,
    shouldZoom: boolean,
  ) => {
    viewer.setBackgroundColor(dark ? '#0f172a' : '#f8fafc', 1);
    viewer.removeAllSurfaces();
    viewer.removeAllLabels();
    viewer.setStyle({}, {});

    const colorfunc = (atom: AtomSpec) => getAtomColor(atom, lens, activeStructure);

    // Exclude solvent water molecules for clarity
    const baseSelection = { not: { resn: ['HOH', 'WAT', 'DOD'] } };

    if (style === 'stick') {
      viewer.setStyle(baseSelection, {
        stick: { radius: 0.16, colorfunc },
        cartoon: {
          colorfunc,
          opacity: activeStructure.stage === 'dna' ? 0.55 : 0.35,
          thickness: 0.3,
        },
      });
    } else if (style === 'surface') {
      viewer.setStyle(baseSelection, {
        cartoon: { colorfunc, thickness: 0.35 },
      });
      // Guard surface generation for huge ribosomal assemblies so mobile browsers stay responsive
      if (atomCountRef.current <= 18000) {
        setSurfaceSkippedNote(null);
        const surfaceColorscheme =
          lens === 'hydrophobicity'
            ? {
                prop: 'resn',
                map: {
                  ILE: '#ea580c',
                  VAL: '#ea580c',
                  LEU: '#ea580c',
                  PHE: '#ea580c',
                  CYS: '#ea580c',
                  MET: '#ea580c',
                  ALA: '#ea580c',
                  GLY: '#f59e0b',
                  TRP: '#f59e0b',
                  PRO: '#f59e0b',
                  TYR: '#f59e0b',
                  SER: '#0284c7',
                  THR: '#0284c7',
                  ASN: '#0284c7',
                  GLN: '#0284c7',
                  HIS: '#0284c7',
                  ASP: '#1d4ed8',
                  GLU: '#1d4ed8',
                  LYS: '#1d4ed8',
                  ARG: '#1d4ed8',
                  DA: '#0d9488',
                  DT: '#0d9488',
                  DG: '#0d9488',
                  DC: '#0d9488',
                  A: '#0d9488',
                  U: '#0d9488',
                  G: '#0d9488',
                  C: '#0d9488',
                },
              }
            : lens === 'polarity'
              ? {
                  prop: 'resn',
                  map: {
                    ALA: '#d97706',
                    VAL: '#d97706',
                    LEU: '#d97706',
                    ILE: '#d97706',
                    PRO: '#d97706',
                    PHE: '#d97706',
                    TRP: '#d97706',
                    MET: '#d97706',
                    GLY: '#d97706',
                    SER: '#0d9488',
                    THR: '#0d9488',
                    CYS: '#0d9488',
                    TYR: '#0d9488',
                    ASN: '#0d9488',
                    GLN: '#0d9488',
                    ASP: '#e11d48',
                    GLU: '#e11d48',
                    LYS: '#4f46e5',
                    ARG: '#4f46e5',
                    HIS: '#4f46e5',
                    DA: '#0284c7',
                    DT: '#0284c7',
                    DG: '#0284c7',
                    DC: '#0284c7',
                    A: '#0284c7',
                    U: '#0284c7',
                    G: '#0284c7',
                    C: '#0284c7',
                  },
                }
              : lens === 'secondary'
                ? {
                    prop: 'ss',
                    map: {
                      h: '#e11d48',
                      s: '#0284c7',
                      c: '#94a3b8',
                    },
                  }
                : 'chain';

        viewer.addSurface(
          'VDW',
          {
            opacity: 0.82,
            colorscheme: surfaceColorscheme,
          },
          baseSelection,
        );
      } else {
        setSurfaceSkippedNote(
          'Surface mesh is skipped on very large complexes (>18,000 atoms) to keep phones responsive; showing cartoon ribbon instead.',
        );
      }
    } else {
      setSurfaceSkippedNote(null);
      viewer.setStyle(baseSelection, {
        cartoon: { colorfunc, thickness: 0.38 },
      });
      // Render DNA/RNA bases as visible ladder sticks when viewing nucleic acid complexes
      if (activeStructure.dnaChains && activeStructure.dnaChains.length > 0) {
        viewer.addStyle(
          { chain: activeStructure.dnaChains, not: { resn: ['HOH', 'WAT'] } },
          { stick: { radius: 0.14, colorfunc } },
        );
      }
      if (activeStructure.id === 'trna-1ehz' || activeStructure.id === 'rnapol-1msw') {
        if (activeStructure.rnaChains && activeStructure.rnaChains.length > 0) {
          viewer.addStyle(
            { chain: activeStructure.rnaChains, not: { resn: ['HOH', 'WAT'] } },
            { stick: { radius: 0.14, colorfunc } },
          );
        }
      }
    }

    // Highlight biologically important non-water ligands (such as Heme in hemoglobin)
    viewer.addStyle(
      { hetflag: true, not: { resn: ['HOH', 'WAT', 'DOD', 'SO4', 'PO4', 'GOL', 'EDO'] } },
      { stick: { radius: 0.22, colorfunc }, sphere: { scale: 0.28, colorfunc } },
    );

    const labelBg = dark ? '#020617' : '#ffffff';
    const labelFg = dark ? '#f8fafc' : '#0f172a';
    const labelBorder = dark ? '#38bdf8' : '#0284c7';

    // Priority 1: Synchronized residue clicked from Step 3
    if (activeSynced) {
      const sel = { chain: activeSynced.chain, resi: activeSynced.resi };
      viewer.addStyle(sel, {
        stick: { radius: 0.28, color: '#0ea5e9' },
        sphere: { scale: 0.36, color: '#0284c7' },
      });
      viewer.addLabel(activeSynced.label, {
        position: undefined,
        backgroundColor: labelBg,
        fontColor: labelFg,
        borderColor: labelBorder,
        borderThickness: 1.5,
        fontSize: 12,
        backgroundOpacity: 0.92,
      }, sel);
      if (shouldZoom) {
        viewer.zoomTo(
          {
            chain: activeSynced.chain,
            resi: [
              Math.max(1, activeSynced.resi - 3),
              activeSynced.resi,
              activeSynced.resi + 3,
            ],
          },
          450,
        );
      }
    } else if (activeCheckpoint) {
      // Priority 2: Guided Molecular Tour checkpoint
      if (activeCheckpoint.highlight) {
        const hiSel = to3DmolSelection(activeCheckpoint.highlight);
        const hiColor = activeCheckpoint.highlightColor ?? '#ea580c';
        viewer.addStyle(hiSel, {
          stick: { radius: 0.26, color: hiColor },
          sphere: { scale: 0.32, color: hiColor },
        });
        if (activeCheckpoint.calloutText) {
          viewer.addLabel(
            activeCheckpoint.calloutText,
            {
              backgroundColor: labelBg,
              fontColor: labelFg,
              borderColor: hiColor,
              borderThickness: 1.5,
              fontSize: 12,
              backgroundOpacity: 0.92,
            },
            hiSel,
          );
        }
      }
      if (shouldZoom) {
        if (activeCheckpoint.zoomTo) {
          viewer.zoomTo(to3DmolSelection(activeCheckpoint.zoomTo), 450);
        } else {
          viewer.zoomTo(baseSelection, 450);
        }
      }
    } else if (shouldZoom) {
      viewer.zoomTo(baseSelection, 400);
    }

    // Wire click-to-inspect on all non-water atoms
    viewer.setClickable(baseSelection, true, (atom: AtomSpec) => {
      if (!atom) return;
      onInspectAtom({
        chain: atom.chain ?? '—',
        resn: (atom.resn ?? 'UNK').trim(),
        resi: typeof atom.resi === 'number' ? atom.resi : Number(atom.resi) || 0,
        atom: atom.atom ?? '',
        elem: atom.elem ?? '',
        isNucleic: isNucleicAtom(atom),
      });
    });

    viewer.render();
  };

  // Initialize 3Dmol viewer & fetch structure when structure changes
  useEffect(() => {
    if (!hasWebGL) {
      setLoading(false);
      return;
    }
    const container = containerRef.current;
    if (!container) return;

    const controller = new AbortController();
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    const run = async () => {
      setLoading(true);
      setError(null);
      setInfoNotice(null);
      setSurfaceSkippedNote(null);

      try {
        const mod = await import('3dmol');
        const $3Dmol =
          typeof mod.createViewer === 'function'
            ? mod
            : ((mod as unknown as { default?: typeof mod }).default ?? mod);

        if (cancelled) return;

        if (!viewerRef.current) {
          viewerRef.current = $3Dmol.createViewer(container, {
            backgroundColor: isDark ? '#0f172a' : '#f8fafc',
            antialias: true,
          });
        }

        const viewer = viewerRef.current;
        const targetKey = `${useOffline ? 'offline' : 'online'}:${structure.id}:${structure.source}:${structure.pdbId}:${structure.esmSequence ?? ''}:${structure.inlinePdbData?.length ?? 0}`;

        if (loadedKeyRef.current !== targetKey) {
          const { data, format, fallbackNotice } = await fetchStructureData(
            structure,
            controller.signal,
            useOffline,
          );
          if (cancelled) return;

          setInfoNotice(fallbackNotice ?? null);
          viewer.removeAllSurfaces();
          viewer.removeAllLabels();
          viewer.removeAllModels();
          const model = viewer.addModel(data, format);
          atomCountRef.current = model.selectedAtoms({}).length;
          loadedKeyRef.current = targetKey;
        }

        applyVisualStyling(
          viewer,
          structure,
          checkpoint,
          syncedResidue,
          colorLens,
          representation,
          isDark,
          true,
        );
        viewer.spin(autoSpin ? 'y' : false, 0.45);
        viewer.resize();
        viewer.render();
        setLoading(false);

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            viewerRef.current?.resize();
            viewerRef.current?.render();
          });
          resizeObserver.observe(container);
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load the 3D molecular structure from RCSB PDB / AlphaFold DB.',
        );
      }
    };

    void run();

    return () => {
      cancelled = true;
      controller.abort();
      resizeObserver?.disconnect();
    };
    // Intentionally load structure only when structure identity, offline mode, or retry changes;
    // visual updates are applied in the lightweight styling effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hasWebGL,
    useOffline,
    structure.id,
    structure.pdbId,
    structure.source,
    structure.esmSequence,
    structure.inlinePdbData,
    retryToken,
  ]);

  // Lightweight restyle & camera zoom when checkpoint, synced residue, lens, style, or theme changes
  useEffect(() => {
    const viewer = viewerRef.current;
    const targetKey = `${useOffline ? 'offline' : 'online'}:${structure.id}:${structure.source}:${structure.pdbId}:${structure.esmSequence ?? ''}:${structure.inlinePdbData?.length ?? 0}`;
    if (!viewer || loading || error || loadedKeyRef.current !== targetKey) return;

    applyVisualStyling(
      viewer,
      structure,
      checkpoint,
      syncedResidue,
      colorLens,
      representation,
      isDark,
      true,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    checkpoint?.id,
    syncedResidue?.chain,
    syncedResidue?.resi,
    colorLens,
    representation,
    isDark,
  ]);

  // Toggle gentle rotation
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || loading || error) return;
    viewer.spin(autoSpin ? 'y' : false, 0.45);
  }, [autoSpin, loading, error]);

  // Reset camera on explicit reset click
  useEffect(() => {
    if (resetSignal === 0) return;
    const viewer = viewerRef.current;
    if (!viewer || loading || error) return;
    viewer.zoomTo({ not: { resn: ['HOH', 'WAT', 'DOD'] } }, 400);
    viewer.render();
  }, [resetSignal, loading, error]);

  // Clean up WebGL resources on unmount
  useEffect(() => {
    return () => {
      if (viewerRef.current) {
        try {
          viewerRef.current.spin(false);
          viewerRef.current.clear();
        } catch {
          // Ignore teardown errors if WebGL context already lost
        }
        viewerRef.current = null;
        loadedKeyRef.current = null;
      }
    };
  }, []);

  const heightClass = compact
    ? 'h-[280px] sm:h-[320px]'
    : 'h-[340px] sm:h-[420px]';

  if (!hasWebGL) {
    return (
      <div
        className={`relative w-full ${heightClass} bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between gap-3 overflow-y-auto`}
        role="region"
        aria-label={`2D molecular concept summary for ${structure.title}`}
      >
        <div className="space-y-2">
          <div className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">
            2D Study View (WebGL unavailable on this device) · {structure.pdbId}
          </div>
          <h4 className="text-base font-bold text-slate-950 dark:text-slate-50 leading-snug">
            {structure.title}
          </h4>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {structure.summary}
          </p>
        </div>

        {(syncedResidue || checkpoint) && (
          <div className="rounded-lg bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 p-3 space-y-1">
            <div className="text-xs font-bold text-sky-900 dark:text-sky-200">
              {syncedResidue
                ? `Focused residue: ${syncedResidue.label} (Chain ${syncedResidue.chain}, #${syncedResidue.resi})`
                : `Active tour stop: ${checkpoint?.title}`}
            </div>
            {!syncedResidue && checkpoint && (
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {checkpoint.explanation}
              </p>
            )}
          </div>
        )}

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Your browser does not have 3D WebGL enabled, so we switched to this text-and-checkpoint
          study card. Every 2D tool in this lab—transcription, 2D RNA folding, 2D protein chain,
          mutations, quizzes, and glossary—works without WebGL.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} bg-slate-50 dark:bg-slate-950 select-none overflow-hidden`}
    >
      <div
        ref={containerRef}
        className="w-full h-full relative"
        aria-label={`Interactive 3D molecular structure of ${structure.title}`}
      />

      {loading && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 px-6 text-center bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-[2px]"
          role="status"
          aria-live="polite"
        >
          <div className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-sky-600 dark:border-t-sky-400 animate-spin" />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Loading {structure.shortTitle} ({structure.pdbId})…
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm">
            {useOffline || structure.source === 'inline'
              ? 'Building offline 3D atomic coordinates (0 KB downloaded)…'
              : structure.source === 'esmfold'
                ? 'Requesting 3D protein fold from ESMFold (with instant offline fallback)…'
                : structure.source === 'alphafold'
                  ? 'Fetching predicted atomic coordinates from AlphaFold DB (EBI)…'
                  : 'Fetching experimental atomic coordinates from RCSB Protein Data Bank…'}
          </p>
        </div>
      )}

      {error && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-6 text-center bg-slate-50/95 dark:bg-slate-950/95"
          role="alert"
        >
          <p className="text-sm font-semibold text-red-700 dark:text-red-300 max-w-md">
            {error}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md">
            School Wi-Fi or offline device? Open our built-in atomic 3D teaching model with zero
            internet required—all guided checkpoints and color lenses still work.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setForceOfflineFallback(true);
              }}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-white bg-emerald-700 dark:bg-emerald-600 rounded-lg hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Open Offline 3D Model (0 KB)
            </button>
            <button
              type="button"
              onClick={() => setRetryToken((n) => n + 1)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              Try online again
            </button>
          </div>
        </div>
      )}

      {!loading && !error && (infoNotice || surfaceSkippedNote) && (
        <div className="absolute bottom-2 left-2 right-2 z-10 rounded-lg bg-slate-900/90 text-slate-100 px-3 py-2 text-xs leading-snug">
          {infoNotice ?? surfaceSkippedNote}
        </div>
      )}
    </div>
  );
}
