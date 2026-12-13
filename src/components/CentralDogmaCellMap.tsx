import { useState } from 'react';
import { ArrowDownRight, Atom } from 'lucide-react';

export interface CentralDogmaCellMapProps {
  dnaLength: number;
  gcPercent: number | null;
  codonCount: number;
  aminoAcidCount: number;
  recommendedProteinStructureId: string;
  onJumpToSection: (sectionId: string) => void;
  onInspectStructure: (structureId: string) => void;
}

type CellStationId = 'nucleus-dna' | 'transcription' | 'ribosome' | 'protein-fold';

interface CellStation {
  id: CellStationId;
  shortLabel: string;
  compartment: string;
  title: string;
  detail: string;
  sectionId: string;
  sectionLabel: string;
  structureId: string;
  structureLabel: string;
}

export function CentralDogmaCellMap({
  dnaLength,
  gcPercent,
  codonCount,
  aminoAcidCount,
  recommendedProteinStructureId,
  onJumpToSection,
  onInspectStructure,
}: CentralDogmaCellMapProps) {
  const [activeId, setActiveId] = useState<CellStationId>('nucleus-dna');

  const stations: CellStation[] = [
    {
      id: 'nucleus-dna',
      shortLabel: '1. DNA in Nucleus',
      compartment: 'Nucleus · Chromatin',
      title: 'Double-stranded DNA stores the genetic recipe',
      detail: `Your current strand is ${dnaLength} bp${gcPercent !== null ? ` (${gcPercent.toFixed(1)}% GC)` : ''}. In eukaryotic cells, chromosomes stay protected inside the nucleus while enzymes read genes on demand.`,
      sectionId: 'input',
      sectionLabel: 'Go to Step 1 (DNA)',
      structureId: 'bdna-1bna',
      structureLabel: 'Inspect B-DNA (1BNA)',
    },
    {
      id: 'transcription',
      shortLabel: '2. RNA Pol → mRNA',
      compartment: 'Nucleus → Nuclear Pore',
      title: 'RNA polymerase copies a gene into mobile mRNA',
      detail:
        'RNA polymerase unzips DNA into a transcription bubble, builds a single-stranded mRNA copy (T → U), and exports mature mRNA through a nuclear pore into the cytoplasm.',
      sectionId: 'transcribe',
      sectionLabel: 'Go to Step 2 (Transcribe)',
      structureId: 'rnapol-1msw',
      structureLabel: 'Inspect RNA Pol (1MSW)',
    },
    {
      id: 'ribosome',
      shortLabel: '3. Ribosome + tRNA',
      compartment: 'Cytoplasm / Rough ER',
      title: 'Ribosomes decode mRNA codons using tRNA adapters',
      detail: `Your current reading frame spans ${codonCount} codons (${aminoAcidCount} amino acids). Each L-shaped tRNA matches its 3-base anticodon to mRNA inside the ribosome decoding center.`,
      sectionId: 'translate',
      sectionLabel: 'Go to Step 3 (Translate)',
      structureId: 'ribosome-1ibm',
      structureLabel: 'Inspect 30S Ribosome (1IBM)',
    },
    {
      id: 'protein-fold',
      shortLabel: '4. Folded Protein',
      compartment: 'Cytoplasm / Cell Membrane',
      title: 'Polypeptide chains fold into working 3D machines',
      detail:
        'Hydrophobic side chains tuck inward while charged/polar groups face water—forming soluble carriers like Hemoglobin or membrane-spanning ion channels like CFTR.',
      sectionId: 'structures',
      sectionLabel: 'Explore Real 3D Structures',
      structureId: recommendedProteinStructureId,
      structureLabel: 'Inspect Real Protein 3D',
    },
  ];

  const active = stations.find((s) => s.id === activeId) ?? stations[0];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Where this happens inside a cell (Interactive Cell-to-Atom Map)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Tap any cellular compartment to connect the schematic workflow to real 3D molecular machines.
          </p>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Eukaryotic cell schematic · Nucleus → Cytoplasm
        </span>
      </div>

      {/* Interactive Clean Vector Scientific Diagram */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-2 sm:p-3 overflow-hidden">
        <svg
          viewBox="0 0 860 230"
          className="w-full h-auto max-h-[250px]"
          role="img"
          aria-label="Interactive eukaryotic cell diagram showing DNA in the nucleus, RNA polymerase transcription, mRNA exiting through a nuclear pore, ribosome translation with tRNA, and folded proteins."
        >
          {/* Outer Cell Membrane */}
          <rect
            x="10"
            y="10"
            width="840"
            height="210"
            rx="28"
            className="fill-sky-50/60 dark:fill-slate-900 stroke-sky-300 dark:stroke-sky-800"
            strokeWidth="3"
          />
          <text
            x="832"
            y="30"
            textAnchor="end"
            fontSize="11"
            fontWeight="600"
            className="fill-slate-500 dark:fill-slate-400"
          >
            Cytoplasm &amp; Plasma Membrane
          </text>

          {/* Nucleus Envelope (Left Half) */}
          <rect
            x="24"
            y="24"
            width="386"
            height="182"
            rx="22"
            className="fill-indigo-50/70 dark:fill-indigo-950/35 stroke-indigo-300 dark:stroke-indigo-700"
            strokeWidth="2.5"
            strokeDasharray="10 4"
          />
          <text
            x="40"
            y="44"
            fontSize="11"
            fontWeight="700"
            className="fill-indigo-800 dark:fill-indigo-300"
          >
            Nucleus
          </text>

          {/* Nuclear Pore Gap & Export Arrow */}
          <rect
            x="403"
            y="95"
            width="14"
            height="42"
            rx="4"
            className="fill-amber-100 dark:fill-amber-950 stroke-amber-500"
            strokeWidth="1.5"
          />
          <text
            x="410"
            y="153"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            className="fill-amber-800 dark:fill-amber-300"
          >
            Nuclear pore
          </text>

          {/* Flowing mRNA path from Transcription -> Pore -> Ribosome */}
          <path
            d="M 326 116 C 365 116, 385 116, 445 116 L 520 116"
            fill="none"
            stroke="#d97706"
            strokeWidth="3.5"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
          <polygon points="518,110 529,116 518,122" fill="#d97706" />

          {/* Arrow: DNA -> RNA Polymerase */}
          <path
            d="M 185 116 L 222 116"
            fill="none"
            stroke="#0284c7"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon points="220,111 230,116 220,121" fill="#0284c7" />

          {/* Arrow: Ribosome -> Folded Protein */}
          <path
            d="M 656 116 L 694 116"
            fill="none"
            stroke="#059669"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon points="692,111 702,116 692,121" fill="#059669" />

          {/* Station 1: Double-Stranded B-DNA Helix */}
          <g
            onClick={() => setActiveId('nucleus-dna')}
            className="cursor-pointer"
          >
            <rect
              x="44"
              y="62"
              width="136"
              height="112"
              rx="14"
              className={
                activeId === 'nucleus-dna'
                  ? 'fill-white dark:fill-slate-800 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white/85 dark:fill-slate-900/90 stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={activeId === 'nucleus-dna' ? 2.5 : 1.5}
            />
            {/* Stylized double helix */}
            <path
              d="M 64 98 C 82 78, 100 132, 118 98 C 136 64, 150 128, 162 98"
              fill="none"
              stroke="#0284c7"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 64 114 C 82 134, 100 80, 118 114 C 136 148, 150 84, 162 114"
              fill="none"
              stroke="#0d9488"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {[74, 88, 112, 128, 148].map((rx) => (
              <line
                key={rx}
                x1={rx}
                y1="96"
                x2={rx}
                y2="116"
                stroke="#94a3b8"
                strokeWidth="1.8"
              />
            ))}
            <text
              x="112"
              y="152"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="700"
              className="fill-slate-900 dark:fill-slate-100"
            >
              1. B-DNA Helix
            </text>
            <text
              x="112"
              y="166"
              textAnchor="middle"
              fontSize="10"
              className="fill-slate-500 dark:fill-slate-400"
            >
              {dnaLength} bp coding gene
            </text>
          </g>

          {/* Station 2: RNA Polymerase Transcription Bubble */}
          <g
            onClick={() => setActiveId('transcription')}
            className="cursor-pointer"
          >
            <rect
              x="234"
              y="62"
              width="148"
              height="112"
              rx="14"
              className={
                activeId === 'transcription'
                  ? 'fill-white dark:fill-slate-800 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white/85 dark:fill-slate-900/90 stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={activeId === 'transcription' ? 2.5 : 1.5}
            />
            {/* Polymerase silhouette + bubble */}
            <ellipse
              cx="308"
              cy="106"
              rx="42"
              ry="26"
              className="fill-sky-100 dark:fill-sky-950/80 stroke-sky-500"
              strokeWidth="2"
            />
            <path
              d="M 254 106 Q 308 82, 362 106"
              fill="none"
              stroke="#0284c7"
              strokeWidth="2.2"
            />
            <path
              d="M 254 106 Q 308 130, 362 106"
              fill="none"
              stroke="#0d9488"
              strokeWidth="2.2"
            />
            <path
              d="M 294 114 Q 324 114, 356 122"
              fill="none"
              stroke="#d97706"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <text
              x="308"
              y="152"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="700"
              className="fill-slate-900 dark:fill-slate-100"
            >
              2. RNA Polymerase
            </text>
            <text
              x="308"
              y="166"
              textAnchor="middle"
              fontSize="10"
              className="fill-slate-500 dark:fill-slate-400"
            >
              Copies DNA → mRNA
            </text>
          </g>

          {/* Station 3: Ribosome & tRNA Decoding */}
          <g
            onClick={() => setActiveId('ribosome')}
            className="cursor-pointer"
          >
            <rect
              x="530"
              y="62"
              width="144"
              height="112"
              rx="14"
              className={
                activeId === 'ribosome'
                  ? 'fill-white dark:fill-slate-800 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white/85 dark:fill-slate-900/90 stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={activeId === 'ribosome' ? 2.5 : 1.5}
            />
            {/* Large 60S + Small 40S subunits */}
            <ellipse
              cx="602"
              cy="97"
              rx="36"
              ry="19"
              className="fill-teal-100 dark:fill-teal-950/80 stroke-teal-600"
              strokeWidth="2"
            />
            <ellipse
              cx="602"
              cy="121"
              rx="30"
              ry="12"
              className="fill-emerald-100 dark:fill-emerald-950/80 stroke-emerald-600"
              strokeWidth="2"
            />
            {/* mRNA passing through */}
            <line
              x1="546"
              y1="115"
              x2="658"
              y2="115"
              stroke="#d97706"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* L-shaped tRNA docking */}
            <path
              d="M 596 86 L 596 112 L 608 112"
              fill="none"
              stroke="#4f46e5"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="596" cy="83" r="4.5" fill="#e11d48" />
            <text
              x="602"
              y="152"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="700"
              className="fill-slate-900 dark:fill-slate-100"
            >
              3. Ribosome + tRNA
            </text>
            <text
              x="602"
              y="166"
              textAnchor="middle"
              fontSize="10"
              className="fill-slate-500 dark:fill-slate-400"
            >
              {codonCount} codons decoded
            </text>
          </g>

          {/* Station 4: Folded 3D Protein */}
          <g
            onClick={() => setActiveId('protein-fold')}
            className="cursor-pointer"
          >
            <rect
              x="706"
              y="62"
              width="128"
              height="112"
              rx="14"
              className={
                activeId === 'protein-fold'
                  ? 'fill-white dark:fill-slate-800 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-white/85 dark:fill-slate-900/90 stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={activeId === 'protein-fold' ? 2.5 : 1.5}
            />
            {/* Stylized folded globule */}
            <path
              d="M 738 116 C 734 86, 770 76, 774 102 C 778 128, 804 122, 802 96 C 800 80, 774 86, 766 114 C 760 128, 742 128, 738 116 Z"
              fill="none"
              stroke="#059669"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="754" cy="96" r="5" fill="#d97706" />
            <circle cx="786" cy="108" r="5" fill="#e11d48" />
            <circle cx="772" cy="88" r="5" fill="#4f46e5" />
            <text
              x="770"
              y="152"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="700"
              className="fill-slate-900 dark:fill-slate-100"
            >
              4. Folded Protein
            </text>
            <text
              x="770"
              y="166"
              textAnchor="middle"
              fontSize="10"
              className="fill-slate-500 dark:fill-slate-400"
            >
              {aminoAcidCount} amino acids
            </text>
          </g>
        </svg>
      </div>

      {/* Accessible >=44px Station Buttons + Active Context Readout */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {stations.map((st) => {
          const isSelected = st.id === active.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveId(st.id)}
              aria-pressed={isSelected}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                isSelected
                  ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-600 dark:border-sky-500 text-slate-950 dark:text-white'
                  : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="text-xs font-bold leading-snug">{st.shortLabel}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {st.compartment}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3.5 py-3">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {active.title}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {active.detail}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onJumpToSection(active.sectionId)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{active.sectionLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => onInspectStructure(active.structureId)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            <Atom className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{active.structureLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
