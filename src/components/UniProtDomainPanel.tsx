import { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

export interface DomainSegment {
  label: string;
  start: number;
  end: number;
  colorClass: string;
  description: string;
}

export interface ClinicalVariantEntry {
  hgvs: string;
  residue: number;
  chain: string;
  condition: string;
  significance: string;
  clinvarUrl: string;
  summary: string;
}

export interface CuratedProteinAnnotation {
  uniprotId: string;
  geneSymbol: string;
  proteinName: string;
  lengthAa: number;
  subcellularLocation: string;
  functionSummary: string;
  domains: DomainSegment[];
  variants: ClinicalVariantEntry[];
}

interface LiveUniProtRecord {
  geneName: string;
  recommendedName: string;
  sequenceLength: number;
  functionText: string;
  subcellularLocation: string;
}

const CURATED_UNIPROT_ANNOTATIONS: Record<string, CuratedProteinAnnotation> = {
  P68871: {
    uniprotId: 'P68871',
    geneSymbol: 'HBB',
    proteinName: 'Hemoglobin subunit beta',
    lengthAa: 147,
    subcellularLocation: 'Red blood cell cytoplasm (cytosol)',
    functionSummary:
      'Transports oxygen from lungs to peripheral tissues as part of the α₂β₂ adult hemoglobin tetramer.',
    domains: [
      {
        label: 'N-term surface (1–15)',
        start: 1,
        end: 15,
        colorClass: 'bg-amber-500',
        description:
          'Solvent-exposed N-terminal helix A containing mature Glu6 (residue 7 including cleaved Met1).',
      },
      {
        label: 'Globin core & Heme pocket (16–105)',
        start: 16,
        end: 105,
        colorClass: 'bg-sky-600',
        description:
          'Alpha-helical globin fold cradling the iron-heme group (proximal His92, distal His63).',
      },
      {
        label: 'Subunit interface (106–147)',
        start: 106,
        end: 147,
        colorClass: 'bg-teal-600',
        description:
          'Contacts alpha-globin partners to enable cooperative oxygen binding (the Bohr effect).',
      },
    ],
    variants: [
      {
        hgvs: 'p.Glu7Val (mature Glu6Val)',
        residue: 6,
        chain: 'B',
        condition: 'Sickle cell disease',
        significance: 'Pathogenic (ClinVar)',
        clinvarUrl: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=HBB+Glu7Val',
        summary:
          'Replaces negatively charged Glu6 with hydrophobic Val6, creating a sticky surface patch that polymerizes under low oxygen.',
      },
    ],
  },
  P01308: {
    uniprotId: 'P01308',
    geneSymbol: 'INS',
    proteinName: 'Human Preproinsulin',
    lengthAa: 110,
    subcellularLocation: 'Secreted hormone (pancreatic beta-cell granules)',
    functionSummary:
      'Regulates blood glucose uptake. Translated as 110-aa preproinsulin, then cleaved to remove the signal peptide and C-peptide, leaving disulfide-linked A and B chains.',
    domains: [
      {
        label: 'Signal peptide (1–24)',
        start: 1,
        end: 24,
        colorClass: 'bg-amber-500',
        description:
          'Directs nascent preproinsulin into the ER (contains the first 6 codons used in the Codon Optimization mission).',
      },
      {
        label: 'B-chain (25–54)',
        start: 25,
        end: 54,
        colorClass: 'bg-sky-600',
        description: '30-residue mature insulin B-chain linked by two inter-chain disulfide bridges.',
      },
      {
        label: 'C-peptide (57–87)',
        start: 57,
        end: 87,
        colorClass: 'bg-slate-400',
        description: 'Excised during maturation to yield active insulin hormone.',
      },
      {
        label: 'A-chain (90–110)',
        start: 90,
        end: 110,
        colorClass: 'bg-emerald-600',
        description: '21-residue mature A-chain with an intra-chain disulfide loop.',
      },
    ],
    variants: [
      {
        hgvs: 'p.Cys96Tyr (Akita-type)',
        residue: 7,
        chain: 'A',
        condition: 'Neonatal diabetes mellitus',
        significance: 'Pathogenic (ClinVar)',
        clinvarUrl: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=INS+Cys96Tyr',
        summary:
          'Breaks an essential disulfide bond between the A and B chains, causing proinsulin misfolding and ER stress.',
      },
    ],
  },
  P15056: {
    uniprotId: 'P15056',
    geneSymbol: 'BRAF',
    proteinName: 'Serine/threonine-protein kinase B-raf',
    lengthAa: 766,
    subcellularLocation: 'Cytoplasm & plasma membrane signaling complexes',
    functionSummary:
      'Relay kinase in the RAS–RAF–MEK–ERK (MAPK) growth pathway controlling cell division and differentiation.',
    domains: [
      {
        label: 'RAS-binding (155–227)',
        start: 155,
        end: 227,
        colorClass: 'bg-teal-600',
        description: 'Binds active GTP-loaded RAS at the plasma membrane.',
      },
      {
        label: 'Kinase domain (457–717)',
        start: 457,
        end: 717,
        colorClass: 'bg-sky-600',
        description:
          'Catalytic domain that phosphorylates MEK1/2; includes the exon 15 activation loop (594–623).',
      },
      {
        label: 'Activation loop (594–623)',
        start: 594,
        end: 623,
        colorClass: 'bg-rose-600',
        description: 'Regulatory switch containing Val600.',
      },
    ],
    variants: [
      {
        hgvs: 'p.Val600Glu (V600E)',
        residue: 600,
        chain: 'B',
        condition: 'Melanoma & thyroid/colorectal cancers',
        significance: 'Pathogenic / Oncogenic (ClinVar)',
        clinvarUrl: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=BRAF+Val600Glu',
        summary:
          'Swaps hydrophobic Val600 for negatively charged Glu600, mimicking phosphorylation and locking MAPK signaling ON.',
      },
    ],
  },
  P13569: {
    uniprotId: 'P13569',
    geneSymbol: 'CFTR',
    proteinName: 'Cystic fibrosis transmembrane conductance regulator',
    lengthAa: 1480,
    subcellularLocation: 'Apical plasma membrane (airway & epithelial cells)',
    functionSummary:
      'ATP-gated chloride and bicarbonate ion channel maintaining thin airway surface liquid.',
    domains: [
      {
        label: 'TMD1 (80–360)',
        start: 80,
        end: 360,
        colorClass: 'bg-amber-600',
        description: 'First 6 membrane-spanning helices forming half of the chloride pore.',
      },
      {
        label: 'NBD1 (433–637)',
        start: 433,
        end: 637,
        colorClass: 'bg-sky-600',
        description:
          'First ATP-binding motor domain containing Phe508, Gly542, and the LSGGQR signature (548–553).',
      },
      {
        label: 'R-domain (638–844)',
        start: 638,
        end: 844,
        colorClass: 'bg-indigo-500',
        description: 'Regulatory domain phosphorylated by PKA to open the channel.',
      },
      {
        label: 'TMD2 + NBD2 (859–1440)',
        start: 859,
        end: 1440,
        colorClass: 'bg-teal-600',
        description: 'Second membrane pore and ATP-binding domain—lost entirely in Class I nonsense mutations.',
      },
    ],
    variants: [
      {
        hgvs: 'LSGGQR region (Gly550), same GGA→TGA change as G542X',
        residue: 550,
        chain: 'A',
        condition: 'Cystic fibrosis (Class I premature stop)',
        significance: 'Pathogenic (ClinVar)',
        clinvarUrl: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=CFTR+Gly542Ter',
        summary:
          'A GGA → TGA stop mutation in NBD1 truncates >60% of the CFTR channel and triggers nonsense-mediated mRNA decay.',
      },
      {
        hgvs: 'p.Phe508del (ΔF508)',
        residue: 508,
        chain: 'A',
        condition: 'Cystic fibrosis (most common 3-bp in-frame deletion)',
        significance: 'Pathogenic (ClinVar)',
        clinvarUrl: 'https://www.ncbi.nlm.nih.gov/clinvar/?term=CFTR+Phe508del',
        summary:
          'Removes one Phenylalanine without shifting the reading frame, causing NBD1 misfolding before reaching the membrane.',
      },
    ],
  },
};

export interface UniProtDomainPanelProps {
  uniprotId?: string;
  onFocusVariant?: (chain: string, resi: number, label: string) => void;
}

export function UniProtDomainPanel({
  uniprotId,
  onFocusVariant,
}: UniProtDomainPanelProps) {
  const annotation = uniprotId ? CURATED_UNIPROT_ANNOTATIONS[uniprotId] : undefined;
  const [liveData, setLiveData] = useState<LiveUniProtRecord | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [selectedDomainIdx, setSelectedDomainIdx] = useState(0);

  useEffect(() => {
    setLiveData(null);
    setLiveError(null);
    setSelectedDomainIdx(0);
  }, [uniprotId]);

  if (!annotation) return null;

  const activeDomain = annotation.domains[selectedDomainIdx] ?? annotation.domains[0];

  const handleFetchLiveUniProt = async () => {
    if (loadingLive) return;
    setLoadingLive(true);
    setLiveError(null);
    try {
      const resp = await fetch(
        `https://rest.uniprot.org/uniprotkb/${annotation.uniprotId}.json`,
      );
      if (!resp.ok) {
        throw new Error(`UniProt API returned HTTP ${resp.status}.`);
      }
      const json = (await resp.json()) as {
        genes?: Array<{ geneName?: { value?: string } }>;
        proteinDescription?: {
          recommendedName?: { fullName?: { value?: string } };
        };
        sequence?: { length?: number };
        comments?: Array<{
          commentType?: string;
          texts?: Array<{ value?: string }>;
          subcellularLocations?: Array<{ location?: { value?: string } }>;
        }>;
      };

      const fnComment = json.comments?.find((c) => c.commentType === 'FUNCTION');
      const locComment = json.comments?.find(
        (c) => c.commentType === 'SUBCELLULAR LOCATION',
      );
      const rawFn = fnComment?.texts?.[0]?.value ?? annotation.functionSummary;
      const loc =
        locComment?.subcellularLocations?.[0]?.location?.value ??
        annotation.subcellularLocation;

      setLiveData({
        geneName: json.genes?.[0]?.geneName?.value ?? annotation.geneSymbol,
        recommendedName:
          json.proteinDescription?.recommendedName?.fullName?.value ??
          annotation.proteinName,
        sequenceLength: json.sequence?.length ?? annotation.lengthAa,
        functionText: rawFn.length > 320 ? `${rawFn.slice(0, 317)}…` : rawFn,
        subcellularLocation: loc,
      });
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : 'Could not reach rest.uniprot.org (offline summary shown above).',
      );
    } finally {
      setLoadingLive(false);
    }
  };

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
              UniProt {annotation.uniprotId}
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{liveData?.geneName ?? annotation.geneSymbol}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{liveData?.sequenceLength ?? annotation.lengthAa} amino acids</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{liveData?.subcellularLocation ?? annotation.subcellularLocation}</span>
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            Protein Domain Map &amp; ClinVar Clinical Variants
          </h4>
        </div>

        <button
          type="button"
          onClick={handleFetchLiveUniProt}
          disabled={loadingLive}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {loadingLive
              ? 'Querying UniProt…'
              : liveData
                ? 'Synced with live UniProt'
                : 'Fetch live UniProtKB record'}
          </span>
        </button>
      </div>

      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
        {liveData?.functionText ?? annotation.functionSummary}
      </p>

      {liveError && (
        <p className="text-xs text-amber-800 dark:text-amber-300" role="status">
          {liveError}
        </p>
      )}

      {/* Linear Proportional Protein Domain Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          <span>N-terminus (1)</span>
          <span>C-terminus ({annotation.lengthAa})</span>
        </div>

        <div className="relative h-8 w-full rounded-lg bg-slate-200/90 dark:bg-slate-800 overflow-hidden border border-slate-300 dark:border-slate-700">
          {annotation.domains.map((dom, idx) => {
            const leftPct = ((dom.start - 1) / annotation.lengthAa) * 100;
            const widthPct = Math.max(
              4,
              ((dom.end - dom.start + 1) / annotation.lengthAa) * 100,
            );
            const isSelected = idx === selectedDomainIdx;
            return (
              <button
                key={dom.label}
                type="button"
                onClick={() => setSelectedDomainIdx(idx)}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                title={`${dom.label}: residues ${dom.start}–${dom.end}`}
                aria-label={`${dom.label}, residues ${dom.start} to ${dom.end}`}
                className={`absolute top-0 bottom-0 ${dom.colorClass} text-white text-[10px] font-semibold px-1 truncate transition-opacity focus-visible:outline-2 focus-visible:outline-white ${
                  isSelected ? 'opacity-100 ring-2 ring-inset ring-white' : 'opacity-80 hover:opacity-100'
                }`}
              >
                {dom.label.split(' (')[0]}
              </button>
            );
          })}
        </div>

        {/* Accessible Domain Buttons + Active Description */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {annotation.domains.map((dom, idx) => (
            <button
              key={dom.label}
              type="button"
              onClick={() => setSelectedDomainIdx(idx)}
              aria-pressed={idx === selectedDomainIdx}
              className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                idx === selectedDomainIdx
                  ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-950 dark:text-sky-100 border-sky-500'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {dom.label}
            </button>
          ))}
        </div>

        {activeDomain && (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            <strong className="font-semibold text-slate-800 dark:text-slate-200">
              {activeDomain.label}:
            </strong>{' '}
            {activeDomain.description}
          </p>
        )}
      </div>

      {/* ClinVar Pathogenic Variant Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {annotation.variants.map((variant) => (
          <div
            key={variant.hgvs}
            className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between gap-2.5"
          >
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                {variant.significance} · {variant.condition}
              </div>
              <div className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                {variant.hgvs}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {variant.summary}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onFocusVariant && (
                <button
                  type="button"
                  onClick={() =>
                    onFocusVariant(variant.chain, variant.residue, variant.hgvs)
                  }
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  Zoom in 3D
                </button>
              )}
              <a
                href={variant.clinvarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                <span>ClinVar</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
