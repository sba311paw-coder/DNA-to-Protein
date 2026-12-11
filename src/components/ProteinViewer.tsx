import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, RefreshCw, RotateCcw } from 'lucide-react';
import type { TranslatedCodon } from '../biology.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';

const ProteinViewer3D = lazy(() => import('./ProteinViewer3D.tsx'));

export interface ProteinViewerProps {
  aminoAcids: TranslatedCodon[];
  reachedStopCodon: boolean;
  stopCodon: TranslatedCodon | null;
  hasStartCodon: boolean;
  statusMessage: string;
  leftoverBases: string;
  viewMode: '3d' | '2d';
  onViewModeChange: (mode: '3d' | '2d') => void;
  selectedIndex: number | null;
  onSelectBead: (index: number | null) => void;
  changedIndices?: ReadonlySet<number>;
  highlightedIndices?: ReadonlySet<number>;
  highlightStop?: boolean;
  filterActive?: boolean;
  compact?: boolean;
  title?: string;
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
}: ProteinViewerProps) {
  const stageSentinelRef = useRef<HTMLDivElement | null>(null);
  const webglInfo = useMemo(() => detectWebGLSupport(), []);
  const [webglUnavailable, setWebglUnavailable] = useState(!webglInfo.supported);
  const [autoRotate, setAutoRotate] = useState(false);
  const [isFolded, setIsFolded] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [shouldLoad3D, setShouldLoad3D] = useState(false);

  const effectiveMode: '3d' | '2d' = webglUnavailable ? '2d' : viewMode;

  // Defer downloading the Three.js bundle until the 3D stage nears the viewport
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

  const stageHeightClass = compact
    ? 'h-[260px] sm:h-[300px]'
    : 'h-[300px] sm:h-[360px]';

  return (
    <div
      ref={stageSentinelRef}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {hasStartCodon
              ? `${aminoAcids.length} amino ${aminoAcids.length === 1 ? 'acid' : 'acids'} · ${statusMessage}`
              : statusMessage}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {aminoAcids.length >= 2 && (
            <button
              type="button"
              onClick={() => setIsFolded((prev) => !prev)}
              aria-pressed={isFolded}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                isFolded
                  ? 'bg-emerald-50 text-emerald-950 border-emerald-500'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {isFolded ? (
                <Maximize2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span>{isFolded ? 'Unfold chain' : 'Fold chain'}</span>
            </button>
          )}

          {effectiveMode === '3d' && aminoAcids.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                aria-pressed={autoRotate}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  autoRotate
                    ? 'bg-sky-50 text-sky-900 border-sky-400 font-semibold'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{autoRotate ? 'Auto-rotate: On' : 'Auto-rotate'}</span>
              </button>

              <button
                type="button"
                onClick={() => setResetSignal((n) => n + 1)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                aria-label="Reset 3D camera view"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset view</span>
              </button>
            </>
          )}

          <div
            className="inline-flex flex-wrap items-center p-1 bg-slate-200/80 rounded-lg"
            role="group"
            aria-label="Protein view mode"
          >
            <button
              type="button"
              onClick={() => {
                if (!webglUnavailable) {
                  setShouldLoad3D(true);
                  onViewModeChange('3d');
                }
              }}
              disabled={webglUnavailable}
              className={`min-h-[44px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === '3d'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              } ${webglUnavailable ? 'opacity-45 cursor-not-allowed' : ''}`}
            >
              3D View
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('2d')}
              className={`min-h-[44px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === '2d'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2D View
            </button>
          </div>
        </div>
      </div>

      {/* Stage */}
      {!hasStartCodon ? (
        <div className="px-6 py-12 text-center bg-slate-50/50">
          <p className="text-base font-semibold text-slate-900">
            No start codon (ATG) found.
          </p>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Translation starts at the first AUG codon in mRNA (ATG in the DNA coding
            strand). Add ATG to build a protein chain.
          </p>
        </div>
      ) : effectiveMode === '3d' ? (
        <div className="relative bg-slate-100">
          {shouldLoad3D ? (
            <Suspense
              fallback={
                <div
                  className={`w-full ${stageHeightClass} flex flex-col items-center justify-center gap-3 px-4 text-center bg-slate-100`}
                  role="status"
                >
                  <p className="text-sm font-medium text-slate-700">
                    Loading 3D protein viewer…
                  </p>
                  <button
                    type="button"
                    onClick={() => onViewModeChange('2d')}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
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
                resetSignal={resetSignal}
                isSoftwareGl={webglInfo.isSoftwareGl}
                onWebglUnavailable={() => setWebglUnavailable(true)}
              />
            </Suspense>
          ) : (
            <div
              className={`w-full ${stageHeightClass} flex flex-col items-center justify-center gap-3 px-4 text-center bg-slate-100`}
            >
              <p className="text-sm font-medium text-slate-700">
                3D viewer loads automatically when scrolled into view.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShouldLoad3D(true)}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  Load 3D View now
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('2d')}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  Switch to 2D View
                </button>
              </div>
            </div>
          )}
          <p className="px-4 py-2 text-xs text-slate-600 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isFolded
                ? 'Simplified 3D fold: hydrophobic (nonpolar) beads tuck inward while polar & charged beads face outward toward water.'
                : 'Drag to rotate · Pinch or scroll to zoom · Tap any bead to inspect'}
            </span>
            <span>Switch to 2D View anytime if 3D feels slow</span>
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-6 bg-slate-50/60 space-y-3">
          {webglUnavailable && (
            <p className="text-xs text-slate-600">
              Showing fast 2D view because WebGL 3D is unavailable on this browser.
            </p>
          )}
          {isFolded && (
            <p className="text-xs text-emerald-950 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <strong className="font-semibold">Simplified 2D fold:</strong> hydrophobic
              (nonpolar) beads pull inward while polar and charged beads project outward
              to interact with water.
            </p>
          )}
          <div
            className={`flex flex-wrap items-center transition-all duration-500 ${
              isFolded
                ? 'justify-center max-w-lg mx-auto gap-y-2 gap-x-1 py-4 px-4 rounded-3xl bg-sky-50/60 border border-dashed border-sky-300'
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
                          ? 'text-sky-700'
                          : isStartBead
                            ? 'text-emerald-800'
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
                          ? 'ring-4 ring-sky-500/75 border-slate-950 scale-105 shadow-md'
                          : isSelected
                            ? 'ring-4 ring-sky-500/40 border-slate-900 scale-105'
                            : isChanged
                              ? 'ring-4 ring-amber-400/60 border-slate-900'
                              : isStartBead
                                ? 'ring-4 ring-emerald-400/60 border-emerald-900'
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
                      className={`w-4 h-1 bg-slate-400 mx-0.5 mt-4 rounded-full shrink-0 transition-opacity ${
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
                <span className="text-[10px] font-bold tracking-tight mb-1 h-3.5 leading-none text-red-700">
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
              <div className="ml-2 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium">
                No stop codon reached
                {leftoverBases ? ` (+ ${leftoverBases} leftover)` : ''}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selected bead details + Chemical Group Legend */}
      <div className="px-4 py-3 border-t border-slate-200 bg-white space-y-3">
        {selectedAmino ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm">
            <div>
              <span className="font-semibold text-slate-900">
                #{selectedAmino.codonIndex} {selectedAmino.entry.name} ({selectedAmino.entry.three} / {selectedAmino.entry.one})
              </span>
              <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">
                mRNA {selectedAmino.codon} (DNA {selectedAmino.dnaCodon})
              </span>
              <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
              <span className="text-slate-700">
                {AMINO_GROUP_VISUALS[selectedAmino.entry.group].label}:{' '}
                {AMINO_GROUP_VISUALS[selectedAmino.entry.group].shortDesc}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectBead(null)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              Clear
            </button>
          </div>
        ) : (
          hasStartCodon && (
            <p className="text-xs text-slate-600">
              {reachedStopCodon
                ? `Stopped at ${stopCodon?.codon}. Tap any bead to see its full name, codon, and chemical group.`
                : `No stop codon reached${leftoverBases ? ` (leftover mRNA: ${leftoverBases})` : ''}. Tap any bead to inspect it.`}
            </p>
          )
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
          <span className="font-medium text-slate-700">Bead colors:</span>
          {(['nonpolar', 'polar', 'acidic', 'basic'] as const).map((group) => (
            <span key={group} className="inline-flex items-center gap-1.5">
              <span
                className={`w-3 h-3 rounded-full ${AMINO_GROUP_VISUALS[group].swatchClass}`}
                aria-hidden="true"
              />
              <span>{AMINO_GROUP_VISUALS[group].label}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3.5 h-3.5 rounded-xs border border-red-500 ring-2 ring-red-400/45 bg-[repeating-linear-gradient(-45deg,#1e293b_0px,#1e293b_3px,#b91c1c_3px,#b91c1c_6px)]"
              aria-hidden="true"
            />
            <span>Stop codon</span>
          </span>
        </div>
      </div>
    </div>
  );
}
