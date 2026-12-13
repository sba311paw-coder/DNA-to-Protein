export type StructureStageId = 'dna' | 'transcription' | 'ribosome' | 'proteins';

export type ColorLens = 'molecule' | 'hydrophobicity' | 'polarity' | 'secondary';

export type RepresentationStyle = 'cartoon' | 'stick' | 'surface';

export interface StructureSelectionSpec {
  chain?: string | string[];
  resi?: number | number[];
  hetflag?: boolean;
  resn?: string | string[];
}

export interface MolecularCheckpoint {
  id: string;
  label: string;
  title: string;
  explanation: string;
  /** Optional atom selection to zoom toward (omitted = full molecule). */
  zoomTo?: StructureSelectionSpec;
  /** Optional atoms to emphasize with sticks/spheres. */
  highlight?: StructureSelectionSpec;
  /** Optional highlight color hex. */
  highlightColor?: string;
  /** Optional 3D callout label anchored to the highlight selection. */
  calloutText?: string;
  /** Optional recommended color lens when student clicks this checkpoint. */
  recommendedLens?: ColorLens;
  /** Optional recommended surface/representation for this checkpoint. */
  recommendedStyle?: RepresentationStyle;
}

export interface StructureResourceLinks {
  rcsbUrl?: string;
  molstarUrl?: string;
  pdb101Url?: string;
  uniprotUrl?: string;
  alphafoldUrl?: string;
}

export interface CodonResidueMapping {
  /** PDB chain letter corresponding to the lab's translated chain. */
  chain: string;
  /**
   * Offset added to 1-based lab codonIndex to obtain the real PDB residue number.
   * Example: in mature human beta-globin (2HHB/2HBS), initiator Met1 is cleaved off,
   * so lab codon 2 (Val) = mature Val1 (offset = -1) and lab codon 7 (Glu/Val) = Glu6/Val6.
   */
  codonIndexOffset: number;
  /** Minimum 1-based lab codon index that exists in the real experimental structure. */
  minLabCodonIndex: number;
  /** Maximum 1-based lab codon index mapped for this scenario snippet. */
  maxLabCodonIndex: number;
  /** Plain-language explanation of numbering (e.g. initiator Met cleavage). */
  numberingNote: string;
}

export type ViewerEngine = '3dmol' | 'molstar';

export interface MolecularStructureEntry {
  id: string;
  stage: StructureStageId;
  title: string;
  shortTitle: string;
  source: 'rcsb' | 'alphafold' | 'esmfold' | 'inline';
  pdbId: string;
  uniprotId?: string;
  fileFormat: 'pdb' | 'cif';
  /** Optional preferred viewer engine (e.g. 'molstar' for the 200,000-atom Human 80S Ribosome). */
  preferredEngine?: ViewerEngine;
  /** Optional raw PDB coordinate string for offline custom DNA / peptide atomic models. */
  inlinePdbData?: string;
  /** Optional 1-letter amino-acid sequence for live ESMFold 3D prediction. */
  esmSequence?: string;
  organism: string;
  methodSummary: string;
  summary: string;
  labConnection: string;
  /** Nucleic acid chain letters (rendered as double-helix/RNA sticks+ribbons in Molecule lens). */
  dnaChains?: string[];
  rnaChains?: string[];
  proteinChains?: string[];
  defaultLens: ColorLens;
  defaultStyle: RepresentationStyle;
  /** Practice scenario IDs or example IDs that pair directly with this structure. */
  linkedScenarioIds?: string[];
  codonMapping?: CodonResidueMapping;
  checkpoints: MolecularCheckpoint[];
  resources: StructureResourceLinks;
}

export interface StageMetadata {
  id: StructureStageId;
  stepLabel: string;
  title: string;
  description: string;
}

export const STRUCTURE_STAGES: readonly StageMetadata[] = [
  {
    id: 'dna',
    stepLabel: 'Stage 1',
    title: 'DNA & Enzymes',
    description:
      'Inspect a real B-DNA double helix and watch how the EcoRI restriction enzyme grips and kinks GAATTC.',
  },
  {
    id: 'transcription',
    stepLabel: 'Stage 2',
    title: 'Transcription & tRNA',
    description:
      'See RNA polymerase unzip DNA to build mRNA, and explore the true L-shaped 3D fold of a tRNA adapter.',
  },
  {
    id: 'ribosome',
    stepLabel: 'Stage 3',
    title: 'Ribosome Decoding',
    description:
      'Zoom into the ribosomal decoding center where mRNA codons base-pair with tRNA anticodons inside 16S rRNA.',
  },
  {
    id: 'proteins',
    stepLabel: 'Stage 4',
    title: 'Real Proteins',
    description:
      'Compare normal and sickle-cell hemoglobin, human insulin, BRAF kinase, and the CFTR chloride channel.',
  },
] as const;

export const MOLECULAR_STRUCTURES: readonly MolecularStructureEntry[] = [
  // Stage 1: DNA & Restriction Enzymes
  {
    id: 'bdna-1bna',
    stage: 'dna',
    title: 'B-DNA Double Helix (Dickerson-Drew Dodecamer)',
    shortTitle: 'B-DNA Helix',
    source: 'rcsb',
    pdbId: '1BNA',
    fileFormat: 'pdb',
    organism: 'Synthetic B-DNA · 5′-CGCGAATTCGCG-3′',
    methodSummary: 'X-ray · 1.9 Å',
    summary:
      'The first complete turn of B-form DNA ever solved at atomic resolution. Its central 6 bases spell GAATTC—the exact EcoRI restriction site.',
    labConnection:
      'Connects to Step 1: compare triple-bonded G–C ends against the central A–T tract that governs melting temperature (Tm).',
    dnaChains: ['A', 'B'],
    defaultLens: 'molecule',
    defaultStyle: 'stick',
    checkpoints: [
      {
        id: 'bdna-overview',
        label: '1. Full B-DNA turn',
        title: 'Antiparallel double helix',
        explanation:
          'Two complementary sugar-phosphate backbones run in opposite directions (5′→3′ and 3′→5′) around stacked base pairs.',
        recommendedLens: 'molecule',
        recommendedStyle: 'stick',
      },
      {
        id: 'bdna-ecori-site',
        label: '2. Central GAATTC site',
        title: 'Major & minor grooves at GAATTC',
        explanation:
          'Bases 4–9 form the palindromic GAATTC site. Proteins read the chemical edges of base pairs mostly through the wider major groove.',
        zoomTo: { chain: ['A', 'B'], resi: [4, 5, 6, 7, 8, 9, 16, 17, 18, 19, 20, 21] },
        highlight: { chain: ['A', 'B'], resi: [4, 5, 6, 7, 8, 9, 16, 17, 18, 19, 20, 21] },
        highlightColor: '#0284c7',
        calloutText: 'GAATTC palindrome',
        recommendedLens: 'molecule',
        recommendedStyle: 'stick',
      },
      {
        id: 'bdna-gc-ends',
        label: '3. G–C rich cap',
        title: 'Three H-bonds stabilize G–C pairs',
        explanation:
          'The CGC end cap forms 3 hydrogen bonds per G–C pair compared with 2 for A–T pairs, explaining why higher GC content raises DNA stability.',
        zoomTo: { chain: ['A', 'B'], resi: [1, 2, 3, 22, 23, 24] },
        highlight: { chain: ['A', 'B'], resi: [1, 2, 3, 22, 23, 24] },
        highlightColor: '#059669',
        calloutText: 'G–C pairs (3 H-bonds)',
        recommendedLens: 'molecule',
        recommendedStyle: 'stick',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/1BNA',
      molstarUrl: 'https://www.rcsb.org/3d-view/1BNA',
      pdb101Url: 'https://pdb101.rcsb.org/motm/23',
    },
  },
  {
    id: 'ecori-1eri',
    stage: 'dna',
    title: 'EcoRI Restriction Enzyme Bound to DNA',
    shortTitle: 'EcoRI + DNA',
    source: 'rcsb',
    pdbId: '1ERI',
    fileFormat: 'pdb',
    organism: 'Escherichia coli',
    methodSummary: 'X-ray · 2.7 Å',
    summary:
      'A homodimer of the EcoRI endonuclease clamping around double-stranded DNA containing its palindromic GAATTC recognition site.',
    labConnection:
      'Connects to Step 1 Restriction Sites: EcoRI bends the DNA helix to position its scissors right between G and A on both strands.',
    dnaChains: ['C', 'D', 'E', 'F'],
    proteinChains: ['A', 'B'],
    defaultLens: 'molecule',
    defaultStyle: 'cartoon',
    checkpoints: [
      {
        id: 'ecori-overview',
        label: '1. Enzyme + DNA grip',
        title: 'Symmetric dimer meets palindromic DNA',
        explanation:
          'Two identical EcoRI protein subunits wrap around the DNA double helix, matching the two-fold symmetry of GAATTC.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'ecori-dna-kink',
        label: '2. Kinked DNA helix',
        title: 'DNA bends inside the enzyme cleft',
        explanation:
          'EcoRI widens the major groove so recognition helices can verify every base of GAATTC before cutting.',
        zoomTo: { chain: ['C', 'D'] },
        highlight: { chain: ['C', 'D'] },
        highlightColor: '#10b981',
        calloutText: 'Target DNA duplex',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'ecori-surface',
        label: '3. Electrostatic fit',
        title: 'Positively charged pocket attracts DNA',
        explanation:
          'Switch to the Charge & Polarity lens to see basic (blue) protein side chains lining the groove that binds the negatively charged DNA backbone.',
        recommendedLens: 'polarity',
        recommendedStyle: 'surface',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/1ERI',
      molstarUrl: 'https://www.rcsb.org/3d-view/1ERI',
      pdb101Url: 'https://pdb101.rcsb.org/motm/8',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P00642',
    },
  },

  // Stage 2: Transcription & tRNA
  {
    id: 'rnapol-1msw',
    stage: 'transcription',
    title: 'RNA Polymerase Transcribing DNA into mRNA',
    shortTitle: 'RNA Polymerase',
    source: 'rcsb',
    pdbId: '1MSW',
    fileFormat: 'pdb',
    organism: 'Bacteriophage T7',
    methodSummary: 'X-ray · 2.1 Å',
    summary:
      'Captures transcription elongation in progress: the enzyme unwinds double-stranded DNA into a bubble and synthesizes an 8-bp DNA–mRNA hybrid.',
    labConnection:
      'Connects to Step 2 Transcription: watch the real molecular machine that reads the 3′→5′ DNA template strand to build 5′→3′ mRNA.',
    dnaChains: ['T', 'N'],
    rnaChains: ['R'],
    proteinChains: ['D', 'A'],
    defaultLens: 'molecule',
    defaultStyle: 'cartoon',
    checkpoints: [
      {
        id: 'rnapol-overview',
        label: '1. Full enzyme complex',
        title: 'Right-hand grip of RNA polymerase',
        explanation:
          'RNA polymerase surrounds the DNA bubble like a cupped hand, feeding template DNA in and guiding new mRNA out.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'rnapol-hybrid',
        label: '2. DNA–mRNA bubble',
        title: 'Where DNA template pairs with new mRNA',
        explanation:
          'Inside the active cleft, the freshly synthesized mRNA strand (chain R) pairs transiently with the DNA template strand (chain T).',
        zoomTo: { chain: ['R', 'T'] },
        highlight: { chain: ['R'] },
        highlightColor: '#f59e0b',
        calloutText: 'Growing mRNA strand',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'rnapol-secondary',
        label: '3. Protein folds',
        title: 'Helices and sheets of the polymerase',
        explanation:
          'Coloring by secondary structure reveals the alpha-helical fingers and palm subdomains that catalyze nucleotide addition.',
        recommendedLens: 'secondary',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/1MSW',
      molstarUrl: 'https://www.rcsb.org/3d-view/1MSW',
      pdb101Url: 'https://pdb101.rcsb.org/motm/40',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P00573',
    },
  },
  {
    id: 'trna-1ehz',
    stage: 'transcription',
    title: 'Transfer RNA (tRNA) L-Shaped Molecular Adapter',
    shortTitle: 'tRNA Adapter',
    source: 'rcsb',
    pdbId: '1EHZ',
    fileFormat: 'pdb',
    organism: 'Saccharomyces cerevisiae · tRNA(Phe)',
    methodSummary: 'X-ray · 1.93 Å',
    summary:
      'Textbooks draw tRNA as a flat 2D cloverleaf, but in 3D it folds into a rigid L-shape connecting the 3-base anticodon loop to the amino-acid acceptor end.',
    labConnection:
      'Connects to Step 3 tRNA Matching: residues 34–36 form the GAA anticodon that pairs with Phe codons (UUC/UUU) in mRNA.',
    rnaChains: ['A'],
    defaultLens: 'molecule',
    defaultStyle: 'cartoon',
    checkpoints: [
      {
        id: 'trna-overview',
        label: '1. 3D L-shaped fold',
        title: 'Cloverleaf in 2D, L-shape in 3D',
        explanation:
          'Internal base-pairing folds this 76-nucleotide RNA into two perpendicular helices spanning ~75 Å between the mRNA reader and amino-acid carrier.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'trna-anticodon',
        label: '2. Anticodon (G34–A36)',
        title: 'Anticodon triplet at the bottom tip',
        explanation:
          'Nucleotides 34, 35, and 36 splay outward so they can hydrogen-bond antiparallel to the 3-letter mRNA codon inside the ribosome.',
        zoomTo: { chain: 'A', resi: [33, 34, 35, 36, 37] },
        highlight: { chain: 'A', resi: [34, 35, 36] },
        highlightColor: '#0284c7',
        calloutText: 'Anticodon (34–36)',
        recommendedLens: 'molecule',
        recommendedStyle: 'stick',
      },
      {
        id: 'trna-acceptor',
        label: '3. 3′ CCA amino-acid end',
        title: 'Where the amino acid attaches',
        explanation:
          'The 3′-terminal CCA bases (positions 74–76) hold Phenylalanine so the ribosome can transfer it onto the growing protein chain.',
        zoomTo: { chain: 'A', resi: [72, 73, 74, 75, 76] },
        highlight: { chain: 'A', resi: [74, 75, 76] },
        highlightColor: '#10b981',
        calloutText: "3' CCA acceptor end",
        recommendedLens: 'molecule',
        recommendedStyle: 'stick',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/1EHZ',
      molstarUrl: 'https://www.rcsb.org/3d-view/1EHZ',
      pdb101Url: 'https://pdb101.rcsb.org/motm/15',
    },
  },

  // Stage 3: Ribosome Decoding Center
  {
    id: 'ribosome-1ibm',
    stage: 'ribosome',
    title: 'Ribosome 30S Decoding Center (mRNA + tRNA)',
    shortTitle: '30S Ribosome',
    source: 'rcsb',
    pdbId: '1IBM',
    fileFormat: 'pdb',
    organism: 'Thermus thermophilus · 30S subunit + mRNA + A-site tRNA',
    methodSummary: 'X-ray · 3.3 Å',
    summary:
      'Nobel-winning crystal structure showing how the small ribosomal subunit inspects base-pairing between an mRNA codon and an incoming tRNA anticodon stem-loop.',
    labConnection:
      'Connects to Step 3 Ribosome Slide: see the real A-site decoding pocket where 16S rRNA verifies every codon–anticodon match.',
    rnaChains: ['A', 'X', 'Y'],
    defaultLens: 'molecule',
    defaultStyle: 'cartoon',
    checkpoints: [
      {
        id: 'ribo-overview',
        label: '1. 30S subunit shell',
        title: 'RNA-driven decoding machine',
        explanation:
          'The small ribosomal subunit is built mostly of folded 16S ribosomal RNA (rRNA) stabilized by ~20 small proteins.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'ribo-asite',
        label: '2. mRNA + tRNA match',
        title: 'Codon–anticodon duplex in the A-site',
        explanation:
          'Zoomed directly onto the short mRNA strand (chain X) base-paired with the A-site tRNA anticodon stem-loop (chain Y).',
        zoomTo: { chain: ['X', 'Y'] },
        highlight: { chain: ['X', 'Y'] },
        highlightColor: '#f59e0b',
        calloutText: 'mRNA + A-site tRNA',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'ribo-proofread',
        label: '3. Proofreading rRNA',
        title: 'A1492, A1493 & G530 check accuracy',
        explanation:
          'Three conserved 16S rRNA bases flip out to feel the minor groove of the first two codon–anticodon pairs, rejecting mismatched tRNAs.',
        zoomTo: { chain: 'A', resi: [530, 1492, 1493] },
        highlight: { chain: 'A', resi: [530, 1492, 1493] },
        highlightColor: '#e11d48',
        calloutText: '16S rRNA proofreaders',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/1IBM',
      molstarUrl: 'https://www.rcsb.org/3d-view/6QZP',
      pdb101Url: 'https://pdb101.rcsb.org/motm/121',
    },
  },
  {
    id: 'ribosome-80s-6qzp',
    stage: 'ribosome',
    title: 'Full Human 80S Ribosome (BinaryCIF via Mol*)',
    shortTitle: 'Human 80S (Mol*)',
    source: 'rcsb',
    pdbId: '6QZP',
    fileFormat: 'cif',
    preferredEngine: 'molstar',
    organism: 'Homo sapiens · 40S + 60S subunits (~200,000 atoms)',
    methodSummary: 'Cryo-EM · 2.9 Å (BinaryCIF)',
    summary:
      'Complete human cytoplasmic 80S ribosome combining four giant rRNA chains and ~80 ribosomal proteins—streamed efficiently in BinaryCIF using the open-source Mol* engine.',
    labConnection:
      'Connects to Step 3: see the full-scale human translation factory alongside the focused 30S decoding center (1IBM).',
    defaultLens: 'molecule',
    defaultStyle: 'cartoon',
    checkpoints: [
      {
        id: 'ribo80s-overview',
        label: '1. Full 80S assembly',
        title: '40S small + 60S large subunits',
        explanation:
          'Uses Mol* compressed BinaryCIF streaming so even a 200,000-atom human ribosome rotates smoothly in your browser.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/6QZP',
      molstarUrl: 'https://molstar.org/viewer/?pdb=6QZP',
      pdb101Url: 'https://pdb101.rcsb.org/motm/121',
    },
  },

  // Stage 4: Real Folded Proteins matching the lab's curated scenarios
  {
    id: 'hbb-normal-2hhb',
    stage: 'proteins',
    title: 'Normal Human Hemoglobin (Glu6)',
    shortTitle: 'Hemoglobin (Normal)',
    source: 'rcsb',
    pdbId: '2HHB',
    uniprotId: 'P68871',
    fileFormat: 'pdb',
    organism: 'Homo sapiens · α₂β₂ tetramer',
    methodSummary: 'X-ray · 1.74 Å',
    summary:
      'Adult human hemoglobin carries oxygen in red blood cells using four folded globin chains (2 α, 2 β) and four iron-containing heme groups.',
    labConnection:
      'Matches the default beta-globin DNA strand: Codon 7 (GAG) encodes negatively charged Glu6 on the water-facing surface of chain B.',
    proteinChains: ['A', 'B', 'C', 'D'],
    defaultLens: 'polarity',
    defaultStyle: 'cartoon',
    linkedScenarioIds: ['beta-globin', 'sickle-cell-hbb'],
    codonMapping: {
      chain: 'B',
      codonIndexOffset: -1,
      minLabCodonIndex: 2,
      maxLabCodonIndex: 9,
      numberingNote:
        'Mature beta-globin removes the initiator Met1 after translation, so Lab Codon 2 (Val) = mature Val1 and Lab Codon 7 (Glu) = mature Glu6.',
    },
    checkpoints: [
      {
        id: 'hbb-overview',
        label: '1. Full α₂β₂ tetramer',
        title: 'Four subunits working together',
        explanation:
          'Two alpha chains and two beta chains pack into a compact water-soluble sphere—hydrophobic residues fold inward while polar/charged side chains face outward.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'hbb-glu6',
        label: '2. Surface Glu6 (β-chain)',
        title: 'Hydrophilic Glu6 keeps hemoglobin soluble',
        explanation:
          'At position 6 on the beta chain, negatively charged Glutamate (acidic, rose) projects outward into watery red blood cell cytoplasm.',
        zoomTo: { chain: 'B', resi: [4, 5, 6, 7, 8] },
        highlight: { chain: 'B', resi: 6 },
        highlightColor: '#e11d48',
        calloutText: 'Normal Glu6 (charged)',
        recommendedLens: 'polarity',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'hbb-surface-polar',
        label: '3. Hydrophobicity surface',
        title: 'Water-friendly outer shell',
        explanation:
          'In the Hydrophobicity lens, cool blue (hydrophilic) patches dominate the outside around Glu6, preventing hemoglobin molecules from clumping.',
        zoomTo: { chain: 'B', resi: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
        highlight: { chain: 'B', resi: 6 },
        highlightColor: '#0284c7',
        calloutText: 'Glu6 hydrophilic patch',
        recommendedLens: 'hydrophobicity',
        recommendedStyle: 'surface',
      },
      {
        id: 'hbb-heme',
        label: '4. Heme O₂ pocket',
        title: 'Iron-heme group inside chain B',
        explanation:
          'Each globin chain cradles a flat porphyrin heme ring with an iron atom at its center that reversibly binds oxygen.',
        zoomTo: { chain: 'B', resn: 'HEM' },
        highlight: { chain: 'B', resn: 'HEM' },
        highlightColor: '#dc2626',
        calloutText: 'Heme (O₂ site)',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/2HHB',
      molstarUrl: 'https://www.rcsb.org/3d-view/2HHB',
      pdb101Url: 'https://pdb101.rcsb.org/motm/41',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P68871',
      alphafoldUrl: 'https://alphafold.ebi.ac.uk/entry/P68871',
    },
  },
  {
    id: 'hbb-sickle-2hbs',
    stage: 'proteins',
    title: 'Sickle-Cell Hemoglobin S (Val6 Mutation)',
    shortTitle: 'Sickle HbS (Val6)',
    source: 'rcsb',
    pdbId: '2HBS',
    uniprotId: 'P68871',
    fileFormat: 'pdb',
    organism: 'Homo sapiens · HBB E6V mutant',
    methodSummary: 'X-ray · 2.05 Å',
    summary:
      'A single DNA letter swap (GAG → GTG) replaces surface Glutamate with hydrophobic Valine (Val6), creating a sticky patch that docks into neighboring HbS molecules.',
    labConnection:
      'Matches the Sickle Cell mission after changing base #20 (A→T): compare Val6 here against Glu6 in Normal Hemoglobin (2HHB).',
    proteinChains: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
    defaultLens: 'hydrophobicity',
    defaultStyle: 'cartoon',
    linkedScenarioIds: ['sickle-cell-hbb'],
    codonMapping: {
      chain: 'B',
      codonIndexOffset: -1,
      minLabCodonIndex: 2,
      maxLabCodonIndex: 9,
      numberingNote:
        'Lab Codon 7 (mutated GTG → Val) maps to mature beta-chain Val6 (chain B / D / F / H), shown here driving inter-tetramer contact.',
    },
    checkpoints: [
      {
        id: 'hbs-overview',
        label: '1. Interacting HbS pair',
        title: 'Two tetramers locked together',
        explanation:
          'Unlike normal hemoglobin, deoxy-HbS crystals capture two hemoglobin tetramers sticking side-by-side—the exact building block of sickling fibers.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'hbs-val6',
        label: '2. Mutant Val6 (β-chain)',
        title: 'Nonpolar Val6 exposed on the surface',
        explanation:
          'Switching charged Glu6 to hydrophobic Val6 (amber/orange) puts an oily side chain on the outside of the protein where it avoids water.',
        zoomTo: { chain: 'B', resi: [4, 5, 6, 7, 8] },
        highlight: { chain: 'B', resi: 6 },
        highlightColor: '#ea580c',
        calloutText: 'Mutant Val6 (hydrophobic)',
        recommendedLens: 'polarity',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'hbs-hydrophobic-patch',
        label: '3. Sticky surface patch',
        title: 'Why low oxygen triggers fibers',
        explanation:
          'In the Hydrophobicity surface lens, Val6 forms an orange hydrophobic bump that plugs into a nonpolar pocket on an adjacent HbS tetramer.',
        zoomTo: { chain: 'B', resi: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
        highlight: { chain: 'B', resi: 6 },
        highlightColor: '#ea580c',
        calloutText: 'Val6 sticky patch',
        recommendedLens: 'hydrophobicity',
        recommendedStyle: 'surface',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/2HBS',
      molstarUrl: 'https://www.rcsb.org/3d-view/2HBS',
      pdb101Url: 'https://pdb101.rcsb.org/motm/41',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P68871',
      alphafoldUrl: 'https://alphafold.ebi.ac.uk/entry/P68871',
    },
  },
  {
    id: 'insulin-4ins',
    stage: 'proteins',
    title: 'Human Insulin Hormone (Zinc Hexamer Subunit)',
    shortTitle: 'Insulin',
    source: 'rcsb',
    pdbId: '4INS',
    uniprotId: 'P01308',
    fileFormat: 'pdb',
    organism: 'Sus scrofa / conserved vertebrate insulin',
    methodSummary: 'X-ray · 1.5 Å',
    summary:
      'A classic compact peptide hormone stabilized by three disulfide bonds between its A and B chains after signal-peptide and C-peptide processing.',
    labConnection:
      'Matches the Insulin Codon Optimization mission: the lab DNA encodes the N-terminal signal peptide that guides preproinsulin into the ER before folding into this hormone.',
    proteinChains: ['A', 'B', 'C', 'D'],
    defaultLens: 'secondary',
    defaultStyle: 'cartoon',
    linkedScenarioIds: ['insulin-codon-opt'],
    checkpoints: [
      {
        id: 'ins-overview',
        label: '1. Compact insulin dimer',
        title: 'Two short chains locked into a hormone',
        explanation:
          'Mature insulin contains a 21-residue A-chain and a 30-residue B-chain folded into three crisp alpha-helices.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'ins-disulfides',
        label: '2. Cysteine disulfide locks',
        title: 'Covalent bridges hold the chains together',
        explanation:
          'Highlighted Cysteine residues (Cys6, Cys7, Cys11, Cys20 on A; Cys7, Cys19 on B) form covalent S–S bridges that keep insulin stable in blood.',
        zoomTo: { chain: ['A', 'B'], resn: 'CYS' },
        highlight: { chain: ['A', 'B'], resn: 'CYS' },
        highlightColor: '#eab308',
        calloutText: 'Cys disulfide locks',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'ins-hydrophobicity',
        label: '3. Hydrophobic core',
        title: 'Nonpolar core drives folding',
        explanation:
          'Switch to Hydrophobicity to see nonpolar orange residues buried between the helices while hydrophilic blue side chains coat the exterior.',
        recommendedLens: 'hydrophobicity',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/4INS',
      molstarUrl: 'https://www.rcsb.org/3d-view/4INS',
      pdb101Url: 'https://pdb101.rcsb.org/motm/14',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P01308',
      alphafoldUrl: 'https://alphafold.ebi.ac.uk/entry/P01308',
    },
  },
  {
    id: 'braf-4mne',
    stage: 'proteins',
    title: 'Human BRAF Kinase Domain (Val600 Activation Loop)',
    shortTitle: 'BRAF Kinase',
    source: 'rcsb',
    pdbId: '4MNE',
    uniprotId: 'P15056',
    fileFormat: 'pdb',
    organism: 'Homo sapiens · BRAF–MEK1 complex',
    methodSummary: 'X-ray · 2.85 Å',
    summary:
      'Cell-growth signaling kinase captured with its partner MEK1. Residue Val600 sits in the activation loop where the V600E mutation locks signaling ON.',
    labConnection:
      'Matches the Melanoma Oncogene mission: Lab Codons 2–10 correspond directly to BRAF Gly596–Trp604, with Codon 6 = Val600.',
    proteinChains: ['A', 'B'],
    defaultLens: 'polarity',
    defaultStyle: 'cartoon',
    linkedScenarioIds: ['braf-v600e'],
    codonMapping: {
      chain: 'B',
      codonIndexOffset: 594,
      minLabCodonIndex: 2,
      maxLabCodonIndex: 10,
      numberingNote:
        'Lab Codon 2 (Gly) = BRAF Gly596 and Lab Codon 6 (Val) = BRAF Val600 inside the exon 15 activation loop (chain B).',
    },
    checkpoints: [
      {
        id: 'braf-overview',
        label: '1. BRAF–MEK1 complex',
        title: 'Growth signaling kinase pair',
        explanation:
          'BRAF (chain B) activates MEK1 (chain A) in the MAPK pathway that tells cells when to divide.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'braf-v600',
        label: '2. Activation loop & Val600',
        title: 'The V600E melanoma hotspot',
        explanation:
          'In normal cells, hydrophobic Val600 keeps the loop tucked off until needed. Mutating Val600 → negatively charged Glu mimics phosphorylation and locks the kinase active.',
        zoomTo: { chain: 'B', resi: [596, 597, 598, 599, 600, 601, 602, 603, 604] },
        highlight: { chain: 'B', resi: 600 },
        highlightColor: '#ea580c',
        calloutText: 'BRAF Val600 hotspot',
        recommendedLens: 'polarity',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'braf-secondary',
        label: '3. Kinase lobe architecture',
        title: 'Classic N-lobe sheets & C-lobe helices',
        explanation:
          'Like other protein kinases, BRAF folds into a beta-sheet upper lobe and an alpha-helical lower lobe hinged around the ATP pocket.',
        recommendedLens: 'secondary',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/4MNE',
      molstarUrl: 'https://www.rcsb.org/3d-view/4MNE',
      pdb101Url: 'https://pdb101.rcsb.org/motm/214',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P15056',
      alphafoldUrl: 'https://alphafold.ebi.ac.uk/entry/P15056',
    },
  },
  {
    id: 'braf-v600e-3og7',
    stage: 'proteins',
    title: 'Mutant Human BRAF V600E Kinase (Oncogenic Glu600)',
    shortTitle: 'BRAF V600E',
    source: 'rcsb',
    pdbId: '3OG7',
    uniprotId: 'P15056',
    fileFormat: 'pdb',
    organism: 'Homo sapiens · BRAF V600E + Vemurafenib',
    methodSummary: 'X-ray · 2.45 Å',
    summary:
      'Oncogenic BRAF V600E kinase domain bound to the targeted melanoma drug vemurafenib (PLX4032). Negatively charged Glu600 destabilizes the inactive conformation.',
    labConnection:
      'Matches the Melanoma mission after changing base #17 (T→A): compare acidic Glu600 here against hydrophobic Val600 in wild-type BRAF (4MNE).',
    proteinChains: ['A', 'B'],
    defaultLens: 'polarity',
    defaultStyle: 'cartoon',
    linkedScenarioIds: ['braf-v600e'],
    codonMapping: {
      chain: 'A',
      codonIndexOffset: 594,
      minLabCodonIndex: 2,
      maxLabCodonIndex: 10,
      numberingNote:
        'Lab Codon 6 (mutated GAG → Glu) maps to oncogenic Glu600 in chain A of this drug-bound BRAF V600E structure.',
    },
    checkpoints: [
      {
        id: 'brafv600e-overview',
        label: '1. Mutant kinase + drug',
        title: 'Targeted therapy pocket',
        explanation:
          'Vemurafenib (ligand inside the ATP cleft) was engineered specifically to inhibit BRAF V600E without blocking normal cells.',
        recommendedLens: 'molecule',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'brafv600e-glu600',
        label: '2. Mutant Glu600',
        title: 'Acidic Glu600 replaces hydrophobic Val600',
        explanation:
          'The chemical mirror image of sickle cell: introducing negatively charged Glutamate (rose) mimics phosphorylation and turns cell growth ON.',
        zoomTo: { chain: 'A', resi: [596, 597, 598, 599, 600, 601, 602, 603, 604] },
        highlight: { chain: 'A', resi: 600 },
        highlightColor: '#e11d48',
        calloutText: 'Mutant Glu600 (acidic)',
        recommendedLens: 'polarity',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/3OG7',
      molstarUrl: 'https://www.rcsb.org/3d-view/3OG7',
      pdb101Url: 'https://pdb101.rcsb.org/motm/214',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P15056',
      alphafoldUrl: 'https://alphafold.ebi.ac.uk/entry/P15056',
    },
  },
  {
    id: 'cftr-5uak',
    stage: 'proteins',
    title: 'Human CFTR Chloride Channel (NBD1 LSGGQR Motif)',
    shortTitle: 'CFTR Channel',
    source: 'rcsb',
    pdbId: '5UAK',
    uniprotId: 'P13569',
    fileFormat: 'pdb',
    organism: 'Homo sapiens · Cryo-EM',
    methodSummary: 'Cryo-EM · 3.87 Å',
    summary:
      'An ABC-family chloride ion channel embedded in lung and airway cell membranes. Premature stop codons in NBD1 truncate over half of this channel.',
    labConnection:
      'Matches the Cystic Fibrosis-Style Premature Stop mission: Lab Codons 2–7 map directly to the conserved LSGGQR signature (residues 548–553) in NBD1.',
    proteinChains: ['A'],
    defaultLens: 'secondary',
    defaultStyle: 'cartoon',
    linkedScenarioIds: ['cftr-g542x'],
    codonMapping: {
      chain: 'A',
      codonIndexOffset: 546,
      minLabCodonIndex: 2,
      maxLabCodonIndex: 7,
      numberingNote:
        'Lab Codons 2–7 (Leu-Ser-Gly-Gly-Gln-Arg) map directly to CFTR NBD1 residues 548–553, with Lab Codon 4 = Gly550.',
    },
    checkpoints: [
      {
        id: 'cftr-overview',
        label: '1. Full ion channel',
        title: 'Membrane pore + ATP motors',
        explanation:
          'Long membrane-spanning helices form the chloride pore while two intracellular nucleotide-binding domains (NBD1 & NBD2) gate the channel with ATP.',
        recommendedLens: 'secondary',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'cftr-lsggqr',
        label: '2. LSGGQR signature (548–553)',
        title: 'Gly550 inside the ATP-binding signature',
        explanation:
          'Highlighted residues 548–553 form CFTR’s conserved LSGGQR motif. A premature stop codon here (modeling G542X) cuts off the rest of NBD1, TMD2, and NBD2.',
        zoomTo: { chain: 'A', resi: [546, 547, 548, 549, 550, 551, 552, 553, 554, 555] },
        highlight: { chain: 'A', resi: [548, 549, 550, 551, 552, 553] },
        highlightColor: '#e11d48',
        calloutText: 'LSGGQR (Gly550)',
        recommendedLens: 'polarity',
        recommendedStyle: 'cartoon',
      },
      {
        id: 'cftr-hydrophobicity',
        label: '3. Membrane-spanning belt',
        title: 'Hydrophobic belt anchors CFTR in lipid bilayer',
        explanation:
          'Notice the band of orange hydrophobic helices across the middle—those sit inside the oily cell membrane, while blue hydrophilic domains face water.',
        recommendedLens: 'hydrophobicity',
        recommendedStyle: 'cartoon',
      },
    ],
    resources: {
      rcsbUrl: 'https://www.rcsb.org/structure/5UAK',
      molstarUrl: 'https://www.rcsb.org/3d-view/5UAK',
      pdb101Url: 'https://pdb101.rcsb.org/motm/240',
      uniprotUrl: 'https://www.uniprot.org/uniprotkb/P13569',
      alphafoldUrl: 'https://alphafold.ebi.ac.uk/entry/P13569',
    },
  },
] as const;

export const CUSTOM_LOOKUP_SUGGESTIONS = [
  { source: 'rcsb' as const, id: '1GFL', label: 'GFP (1GFL)' },
  { source: 'rcsb' as const, id: '1UBQ', label: 'Ubiquitin (1UBQ)' },
  { source: 'rcsb' as const, id: '4OO8', label: 'Cas9 + Guide RNA (4OO8)' },
  { source: 'alphafold' as const, id: 'P68871', label: 'AlphaFold HBB (P68871)' },
  { source: 'alphafold' as const, id: 'P04637', label: 'AlphaFold p53 (P04637)' },
] as const;

export function getStructureById(id: string): MolecularStructureEntry | undefined {
  return MOLECULAR_STRUCTURES.find((entry) => entry.id === id);
}

export function getStructuresByStage(stage: StructureStageId): MolecularStructureEntry[] {
  return MOLECULAR_STRUCTURES.filter((entry) => entry.stage === stage);
}

/**
 * Pick the most relevant experimental structure for the student's current lab scenario
 * and active mutation state.
 */
export function getRecommendedStructureId(
  scenarioId: string | null,
  isSickleCellMutated: boolean,
): string {
  if (isSickleCellMutated) return 'hbb-sickle-2hbs';
  switch (scenarioId) {
    case 'sickle-cell-hbb':
    case 'beta-globin':
      return 'hbb-normal-2hhb';
    case 'insulin-codon-opt':
      return 'insulin-4ins';
    case 'braf-v600e':
      return 'braf-4mne';
    case 'cftr-g542x':
      return 'cftr-5uak';
    default:
      return 'hbb-normal-2hhb';
  }
}

/**
 * Map a 1-based codon index from Step 3 (Translation) to the corresponding real residue
 * number and chain in a curated experimental protein structure, if mapped.
 */
export function mapLabCodonToStructureResidue(
  structure: MolecularStructureEntry,
  labCodonIndex1Based: number,
): { chain: string; resi: number } | null {
  const mapping = structure.codonMapping;
  if (!mapping) return null;
  if (
    labCodonIndex1Based < mapping.minLabCodonIndex ||
    labCodonIndex1Based > mapping.maxLabCodonIndex
  ) {
    return null;
  }
  const resi = labCodonIndex1Based + mapping.codonIndexOffset;
  if (resi < 1) return null;
  return { chain: mapping.chain, resi };
}

/**
 * Validate and normalize an RCSB PDB ID (4 alphanumeric chars, starting with 1-9)
 * or a UniProt accession (6-10 alphanumeric chars) for safe client-side fetching.
 */
export function normalizeExternalStructureId(
  source: 'rcsb' | 'alphafold',
  raw: string,
): { valid: true; id: string } | { valid: false; error: string } {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) {
    return {
      valid: false,
      error:
        source === 'rcsb'
          ? 'Enter a 4-character PDB ID such as 1GFL or 1UBQ.'
          : 'Enter a UniProt accession such as P68871 or P04637.',
    };
  }
  if (source === 'rcsb') {
    if (!/^[1-9][A-Z0-9]{3}$/.test(cleaned)) {
      return {
        valid: false,
        error: 'RCSB PDB IDs are 4 characters starting with a digit 1–9 (e.g., 1GFL, 2HHB).',
      };
    }
    return { valid: true, id: cleaned };
  }
  if (!/^[A-Z0-9]{6,10}$/.test(cleaned)) {
    return {
      valid: false,
      error: 'UniProt accessions are 6–10 letters and digits (e.g., P68871, P04637).',
    };
  }
  return { valid: true, id: cleaned };
}

export function buildRcsbDownloadUrl(pdbId: string, format: 'pdb' | 'cif'): string {
  const clean = pdbId.trim().toUpperCase();
  return `https://files.rcsb.org/download/${clean}.${format}`;
}

export function buildAlphaFoldApiUrl(uniprotId: string): string {
  const clean = uniprotId.trim().toUpperCase();
  return `https://alphafold.ebi.ac.uk/api/prediction/${clean}`;
}

export function buildMolstarEmbedUrl(pdbId: string): string {
  const clean = pdbId.trim().toUpperCase();
  return `https://molstar.org/viewer/?pdb=${encodeURIComponent(clean)}&hide-controls=1`;
}

export interface MutationComparisonPair {
  id: string;
  title: string;
  subtitle: string;
  chemistryContrast: string;
  normalId: string;
  normalCheckpointId: string;
  mutantId: string;
  mutantCheckpointId: string;
  defaultLens: ColorLens;
}

export const MUTATION_COMPARISON_PAIRS: readonly MutationComparisonPair[] = [
  {
    id: 'sickle-cell-pair',
    title: 'Sickle Cell: Normal Glu6 vs. Mutant Val6',
    subtitle: 'Hemoglobin β-chain · 2HHB vs. 2HBS',
    chemistryContrast:
      'Hydrophilic negatively charged Glu6 (rose/blue) becomes hydrophobic nonpolar Val6 (amber/orange), creating a sticky patch that forms fibers in low oxygen.',
    normalId: 'hbb-normal-2hhb',
    normalCheckpointId: 'hbb-glu6',
    mutantId: 'hbb-sickle-2hbs',
    mutantCheckpointId: 'hbs-val6',
    defaultLens: 'hydrophobicity',
  },
  {
    id: 'braf-v600e-pair',
    title: 'Melanoma Oncogene: Normal Val600 vs. Mutant Glu600',
    subtitle: 'BRAF Kinase Exon 15 · 4MNE vs. 3OG7',
    chemistryContrast:
      'The chemical mirror image of sickle cell: hydrophobic Val600 (amber) turns into negatively charged Glu600 (rose), mimicking phosphorylation and locking cell growth ON.',
    normalId: 'braf-4mne',
    normalCheckpointId: 'braf-v600',
    mutantId: 'braf-v600e-3og7',
    mutantCheckpointId: 'brafv600e-glu600',
    defaultLens: 'polarity',
  },
] as const;

function padPdbCoord(val: number): string {
  return val.toFixed(3).padStart(8, ' ');
}

function formatPdbAtomLine(
  serial: number,
  atomName: string,
  resName: string,
  chain: string,
  resSeq: number,
  x: number,
  y: number,
  z: number,
  element: string,
): string {
  const nameField =
    atomName.length >= 4 ? atomName.slice(0, 4) : ` ${atomName.padEnd(3, ' ')}`;
  return (
    `ATOM  ${String(serial).padStart(5, ' ')} ${nameField} ${resName.padStart(3, ' ')} ${chain}` +
    `${String(resSeq).padStart(4, ' ')}    ${padPdbCoord(x)}${padPdbCoord(y)}${padPdbCoord(z)}  1.00 20.00          ${element.padStart(2, ' ')}`
  );
}

const COMPLEMENT_DNA: Record<string, string> = {
  A: 'T',
  T: 'A',
  C: 'G',
  G: 'C',
};

function formatConectLine(atomA: number, ...others: number[]): string {
  return (
    `CONECT${String(atomA).padStart(5, ' ')}` +
    others.map((b) => String(b).padStart(5, ' ')).join('')
  );
}

/**
 * Generate a 100% offline, realistic-geometry atomic B-DNA double-helix PDB string
 * directly from the student's typed DNA coding strand (3.38 Å helical rise, 36° twist/bp,
 * antiparallel sugar-phosphate backbones, base-pair ladders, and explicit CONECT bonds).
 */
export function buildOfflineBdnaPdb(dnaRaw: string): string {
  const dna = dnaRaw.toUpperCase().replace(/[^ACGT]/g, '').slice(0, 48);
  const seq = dna.length > 0 ? dna : 'CGCGAATTCGCG';
  const n = seq.length;
  const lines: string[] = [
    'HEADER    CUSTOM B-DNA DOUBLE HELIX (OFFLINE ATOMIC MODEL)',
  ];
  const conects: string[] = [];
  let serial = 1;
  const rise = 3.38;
  const twistRad = (36 * Math.PI) / 180;
  const backboneR = 9.0;
  const sugarR = 6.6;
  const baseOuterR = 4.6;
  const baseMidR = 3.1;
  const baseInnerR = 1.7;

  // Strand A: 5' -> 3' coding strand
  let prevO3A: number | null = null;
  for (let i = 0; i < n; i += 1) {
    const base = seq[i];
    const resName = `D${base}`;
    const z = (i - (n - 1) / 2) * rise;
    const theta = i * twistRad;
    const resSeq = i + 1;

    const sP = serial++;
    const sO5 = serial++;
    const sC4 = serial++;
    const sC1 = serial++;
    const sN1 = serial++;
    const sC6 = serial++;
    const sC2 = serial++;
    const sO3 = serial++;

    lines.push(
      formatPdbAtomLine(sP, 'P', resName, 'A', resSeq, Math.cos(theta) * backboneR, Math.sin(theta) * backboneR, z - 0.9, 'P'),
      formatPdbAtomLine(sO5, "O5'", resName, 'A', resSeq, Math.cos(theta + 0.12) * (backboneR - 0.9), Math.sin(theta + 0.12) * (backboneR - 0.9), z - 0.35, 'O'),
      formatPdbAtomLine(sC4, "C4'", resName, 'A', resSeq, Math.cos(theta + 0.22) * sugarR, Math.sin(theta + 0.22) * sugarR, z, 'C'),
      formatPdbAtomLine(sC1, "C1'", resName, 'A', resSeq, Math.cos(theta + 0.24) * (sugarR - 1.3), Math.sin(theta + 0.24) * (sugarR - 1.3), z + 0.15, 'C'),
      formatPdbAtomLine(sN1, 'N1', resName, 'A', resSeq, Math.cos(theta + 0.24) * baseOuterR, Math.sin(theta + 0.24) * baseOuterR, z, 'N'),
      formatPdbAtomLine(sC6, 'C6', resName, 'A', resSeq, Math.cos(theta + 0.21) * baseMidR, Math.sin(theta + 0.21) * baseMidR, z, 'C'),
      formatPdbAtomLine(sC2, 'C2', resName, 'A', resSeq, Math.cos(theta + 0.18) * baseInnerR, Math.sin(theta + 0.18) * baseInnerR, z, 'C'),
      formatPdbAtomLine(sO3, "O3'", resName, 'A', resSeq, Math.cos(theta + 0.34) * (backboneR - 0.7), Math.sin(theta + 0.34) * (backboneR - 0.7), z + 1.05, 'O'),
    );

    conects.push(
      formatConectLine(sP, sO5),
      formatConectLine(sO5, sC4),
      formatConectLine(sC4, sC1, sO3),
      formatConectLine(sC1, sN1),
      formatConectLine(sN1, sC6),
      formatConectLine(sC6, sC2),
    );
    if (prevO3A !== null) {
      conects.push(formatConectLine(prevO3A, sP));
    }
    prevO3A = sO3;
  }
  lines.push('TER');

  // Strand B: antiparallel 3' -> 5' template strand (offset by ~145 deg for major/minor groove)
  const grooveOffset = (145 * Math.PI) / 180;
  let prevO3B: number | null = null;
  for (let i = n - 1; i >= 0; i -= 1) {
    const compBase = COMPLEMENT_DNA[seq[i]] ?? 'A';
    const resName = `D${compBase}`;
    const z = (i - (n - 1) / 2) * rise;
    const theta = i * twistRad + grooveOffset;
    const resSeq = n + (n - i);

    const sP = serial++;
    const sO5 = serial++;
    const sC4 = serial++;
    const sC1 = serial++;
    const sN1 = serial++;
    const sC6 = serial++;
    const sC2 = serial++;
    const sO3 = serial++;

    lines.push(
      formatPdbAtomLine(sP, 'P', resName, 'B', resSeq, Math.cos(theta) * backboneR, Math.sin(theta) * backboneR, z + 0.9, 'P'),
      formatPdbAtomLine(sO5, "O5'", resName, 'B', resSeq, Math.cos(theta - 0.12) * (backboneR - 0.9), Math.sin(theta - 0.12) * (backboneR - 0.9), z + 0.35, 'O'),
      formatPdbAtomLine(sC4, "C4'", resName, 'B', resSeq, Math.cos(theta - 0.22) * sugarR, Math.sin(theta - 0.22) * sugarR, z, 'C'),
      formatPdbAtomLine(sC1, "C1'", resName, 'B', resSeq, Math.cos(theta - 0.24) * (sugarR - 1.3), Math.sin(theta - 0.24) * (sugarR - 1.3), z - 0.15, 'C'),
      formatPdbAtomLine(sN1, 'N1', resName, 'B', resSeq, Math.cos(theta - 0.24) * baseOuterR, Math.sin(theta - 0.24) * baseOuterR, z, 'N'),
      formatPdbAtomLine(sC6, 'C6', resName, 'B', resSeq, Math.cos(theta - 0.21) * baseMidR, Math.sin(theta - 0.21) * baseMidR, z, 'C'),
      formatPdbAtomLine(sC2, 'C2', resName, 'B', resSeq, Math.cos(theta - 0.18) * baseInnerR, Math.sin(theta - 0.18) * baseInnerR, z, 'C'),
      formatPdbAtomLine(sO3, "O3'", resName, 'B', resSeq, Math.cos(theta - 0.34) * (backboneR - 0.7), Math.sin(theta - 0.34) * (backboneR - 0.7), z - 1.05, 'O'),
    );

    conects.push(
      formatConectLine(sP, sO5),
      formatConectLine(sO5, sC4),
      formatConectLine(sC4, sC1, sO3),
      formatConectLine(sC1, sN1),
      formatConectLine(sN1, sC6),
      formatConectLine(sC6, sC2),
    );
    if (prevO3B !== null) {
      conects.push(formatConectLine(prevO3B, sP));
    }
    prevO3B = sO3;
  }
  lines.push('TER', ...conects, 'END');
  return lines.join('\n');
}

const ONE_TO_THREE: Record<string, string> = {
  A: 'ALA',
  R: 'ARG',
  N: 'ASN',
  D: 'ASP',
  C: 'CYS',
  E: 'GLU',
  Q: 'GLN',
  G: 'GLY',
  H: 'HIS',
  I: 'ILE',
  L: 'LEU',
  K: 'LYS',
  M: 'MET',
  F: 'PHE',
  P: 'PRO',
  S: 'SER',
  T: 'THR',
  W: 'TRP',
  Y: 'TYR',
  V: 'VAL',
};

/**
 * Generate a 100% offline atomic peptide backbone PDB string (N, CA, C, O, CB + CONECT bonds)
 * for any translated amino-acid sequence in an ideal alpha-helix (3.6 res/turn, 1.5 Å rise)
 * or extended beta-strand (3.3 Å rise), supporting custom chain letters and starting residue numbers.
 */
export function buildOfflinePeptidePdb(
  sequenceOneLetter: string,
  conformation: 'alpha' | 'beta' = 'alpha',
  chain = 'A',
  startResi = 1,
): string {
  const clean = sequenceOneLetter
    .toUpperCase()
    .replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, '')
    .slice(0, 120);
  const seq = clean.length > 0 ? clean : 'MVHLTPEEK';
  const n = seq.length;
  const endResi = startResi + n - 1;
  const lines: string[] = [
    `HEADER    CUSTOM PEPTIDE ${conformation === 'alpha' ? 'ALPHA-HELIX' : 'BETA-STRAND'} (OFFLINE ATOMIC MODEL)`,
  ];

  if (conformation === 'alpha' && n >= 4) {
    const firstThree = ONE_TO_THREE[seq[0]] ?? 'ALA';
    const lastThree = ONE_TO_THREE[seq[n - 1]] ?? 'ALA';
    lines.push(
      `HELIX    1   1 ${firstThree} ${chain} ${String(startResi).padStart(4, ' ')}  ${lastThree} ${chain} ${String(endResi).padStart(4, ' ')}  1                                  ${String(n).padStart(2, ' ')}`,
    );
  } else if (conformation === 'beta' && n >= 3) {
    const firstThree = ONE_TO_THREE[seq[0]] ?? 'ALA';
    const lastThree = ONE_TO_THREE[seq[n - 1]] ?? 'ALA';
    lines.push(
      `SHEET    1   A 1 ${firstThree} ${chain}${String(startResi).padStart(4, ' ')}  ${lastThree} ${chain}${String(endResi).padStart(4, ' ')}  0`,
    );
  }

  const conects: string[] = [];
  let serial = 1;
  let prevC: number | null = null;

  for (let i = 0; i < n; i += 1) {
    const resName = ONE_TO_THREE[seq[i]] ?? 'ALA';
    const resSeq = startResi + i;

    const sN = serial++;
    const sCA = serial++;
    const sC = serial++;
    const sO = serial++;
    const sCB = resName !== 'GLY' ? serial++ : null;

    if (conformation === 'alpha') {
      const rise = 1.5;
      const radius = 2.3;
      const theta = (i * 100 * Math.PI) / 180;
      const z = (i - (n - 1) / 2) * rise;

      const caX = Math.cos(theta) * radius;
      const caY = Math.sin(theta) * radius;
      const nX = Math.cos(theta - 0.56) * (radius - 0.15);
      const nY = Math.sin(theta - 0.56) * (radius - 0.15);
      const cX = Math.cos(theta + 0.58) * (radius - 0.1);
      const cY = Math.sin(theta + 0.58) * (radius - 0.1);
      const oX = Math.cos(theta + 0.62) * (radius + 0.55);
      const oY = Math.sin(theta + 0.62) * (radius + 0.55);
      const cbX = Math.cos(theta) * (radius + 1.52);
      const cbY = Math.sin(theta) * (radius + 1.52);

      lines.push(
        formatPdbAtomLine(sN, 'N', resName, chain, resSeq, nX, nY, z - 0.5, 'N'),
        formatPdbAtomLine(sCA, 'CA', resName, chain, resSeq, caX, caY, z, 'C'),
        formatPdbAtomLine(sC, 'C', resName, chain, resSeq, cX, cY, z + 0.52, 'C'),
        formatPdbAtomLine(sO, 'O', resName, chain, resSeq, oX, oY, z + 1.48, 'O'),
      );
      if (sCB !== null) {
        lines.push(
          formatPdbAtomLine(sCB, 'CB', resName, chain, resSeq, cbX, cbY, z - 0.22, 'C'),
        );
      }
    } else {
      const x = (i - (n - 1) / 2) * 3.3;
      const pleat = i % 2 === 0 ? 0.65 : -0.65;
      lines.push(
        formatPdbAtomLine(sN, 'N', resName, chain, resSeq, x - 1.12, pleat * 0.4, -0.25, 'N'),
        formatPdbAtomLine(sCA, 'CA', resName, chain, resSeq, x, pleat, 0, 'C'),
        formatPdbAtomLine(sC, 'C', resName, chain, resSeq, x + 1.15, pleat * 0.35, 0.25, 'C'),
        formatPdbAtomLine(sO, 'O', resName, chain, resSeq, x + 1.25, pleat * 0.35, 1.45, 'O'),
      );
      if (sCB !== null) {
        lines.push(
          formatPdbAtomLine(sCB, 'CB', resName, chain, resSeq, x, pleat + (i % 2 === 0 ? 1.52 : -1.52), 0.15, 'C'),
        );
      }
    }

    if (prevC !== null) {
      conects.push(formatConectLine(prevC, sN));
    }
    if (sCB !== null) {
      conects.push(formatConectLine(sN, sCA), formatConectLine(sCA, sC, sCB), formatConectLine(sC, sO));
    } else {
      conects.push(formatConectLine(sN, sCA), formatConectLine(sCA, sC), formatConectLine(sC, sO));
    }
    prevC = sC;
  }

  lines.push('TER', ...conects, 'END');
  return lines.join('\n');
}

/**
 * Generate a 100% offline 76-nt 3D L-shaped tRNA atomic backbone model matching
 * Yeast tRNA(Phe) (1EHZ) numbering: residues 34–36 sit at the bottom anticodon tip
 * and residues 74–76 (3' CCA acceptor) sit at the opposite arm ~70 Å away.
 */
export function buildOfflineTrnaPdb(): string {
  const seq =
    'GCGGAUUUAGCUCAGUUGGGAGAGCGCCAGACUGAAGAUCUGGAGGUCCUGUGUUCGAUCCACAGAAUUCGCACCA';
  const lines: string[] = [
    'HEADER    3D L-SHAPED TRNA(PHE) BACKBONE (OFFLINE ATOMIC MODEL)',
  ];
  const conects: string[] = [];
  let serial = 1;
  let prevP: number | null = null;

  for (let i = 0; i < seq.length; i += 1) {
    const resSeq = i + 1;
    const base = seq[i];
    let x = 0;
    let y = 0;
    let z = 0;

    if (resSeq <= 18) {
      // 5' Acceptor stem descending to elbow
      const t = resSeq / 18;
      x = 34 * (1 - t);
      y = 4 + Math.cos(resSeq * 0.65) * 4.5;
      z = Math.sin(resSeq * 0.65) * 4.5;
    } else if (resSeq <= 36) {
      // Descending anticodon arm toward bottom tip (34-36)
      const t = (resSeq - 18) / 18;
      x = Math.cos(resSeq * 0.6) * 4.2;
      y = -t * 36;
      z = Math.sin(resSeq * 0.6) * 4.2;
    } else if (resSeq <= 54) {
      // Ascending anticodon arm back up to elbow
      const t = (resSeq - 36) / 18;
      x = 4 + Math.cos(resSeq * 0.6 + Math.PI) * 4.2;
      y = -36 * (1 - t);
      z = Math.sin(resSeq * 0.6 + Math.PI) * 4.2;
    } else {
      // T-arm & 3' CCA acceptor stem extending right to residues 74-76
      const t = (resSeq - 54) / 22;
      x = t * 38;
      y = -4 + Math.cos(resSeq * 0.65 + Math.PI) * 4.5;
      z = Math.sin(resSeq * 0.65 + Math.PI) * 4.5;
    }

    const sP = serial++;
    const sC4 = serial++;
    const sN1 = serial++;
    lines.push(
      formatPdbAtomLine(sP, 'P', base, 'A', resSeq, x, y, z, 'P'),
      formatPdbAtomLine(sC4, "C4'", base, 'A', resSeq, x + 0.9, y + 0.8, z + 0.4, 'C'),
      formatPdbAtomLine(sN1, 'N1', base, 'A', resSeq, x + 1.8, y + 1.4, z + 0.9, 'N'),
    );
    conects.push(formatConectLine(sP, sC4), formatConectLine(sC4, sN1));
    if (prevP !== null) {
      conects.push(formatConectLine(prevP, sP));
    }
    prevP = sP;
  }

  lines.push('TER', ...conects, 'END');
  return lines.join('\n');
}

/**
 * Guarantee every curated stage has an instant 0-KB offline atomic 3D model so students
 * without internet access or behind strict school firewalls can still explore DNA, tRNA,
 * and Normal vs. Mutant proteins in interactive 3D with matching chain & residue numbers.
 */
export function buildOfflineFallbackPdbForStructure(
  structure: MolecularStructureEntry,
): { data: string; notice: string } {
  if (structure.inlinePdbData) {
    return { data: structure.inlinePdbData, notice: '' };
  }

  switch (structure.id) {
    case 'bdna-1bna':
    case 'ecori-1eri':
      return {
        data: buildOfflineBdnaPdb('CGCGAATTCGCG'),
        notice:
          'Offline 3D mode: showing the built-in atomic Dickerson-Drew B-DNA helix (CGCGAATTCGCG, containing the EcoRI GAATTC site) with zero data usage.',
      };
    case 'trna-1ehz':
    case 'rnapol-1msw':
    case 'ribosome-1ibm':
    case 'ribosome-80s-6qzp':
      return {
        data: buildOfflineTrnaPdb(),
        notice:
          'Offline 3D mode: showing the built-in 76-nt L-shaped atomic tRNA backbone (Anticodon 34–36 & 3′ CCA 74–76) with zero data usage.',
      };
    case 'hbb-normal-2hhb':
      return {
        data: buildOfflinePeptidePdb(
          'VHLTPEEKSAVTALWGKVNVDEVGGEALGR',
          'alpha',
          'B',
          1,
        ),
        notice:
          'Offline 3D mode: showing the built-in atomic beta-globin N-terminal helix (chain B, normal acidic Glu6 highlighted) with zero data usage.',
      };
    case 'hbb-sickle-2hbs':
      return {
        data: buildOfflinePeptidePdb(
          'VHLTPVEKSAVTALWGKVNVDEVGGEALGR',
          'alpha',
          'B',
          1,
        ),
        notice:
          'Offline 3D mode: showing the built-in atomic sickle-cell beta-globin helix (chain B, hydrophobic mutant Val6 highlighted) with zero data usage.',
      };
    case 'insulin-4ins':
      return {
        data: buildOfflinePeptidePdb('GIVEQCCTSICSLYQLENYCN', 'alpha', 'A', 1),
        notice:
          'Offline 3D mode: showing the built-in atomic human insulin A-chain helix (Cys residues highlighted) with zero data usage.',
      };
    case 'braf-4mne':
      return {
        data: buildOfflinePeptidePdb('GLATVKSRWSGSHQFEQLSGS', 'alpha', 'B', 596),
        notice:
          'Offline 3D mode: showing the built-in atomic BRAF exon 15 segment (chain B, wild-type hydrophobic Val600) with zero data usage.',
      };
    case 'braf-v600e-3og7':
      return {
        data: buildOfflinePeptidePdb('GLATEKSRWSGSHQFEQLSGS', 'alpha', 'A', 596),
        notice:
          'Offline 3D mode: showing the built-in atomic BRAF V600E segment (chain A, oncogenic acidic Glu600) with zero data usage.',
      };
    case 'cftr-5uak':
      return {
        data: buildOfflinePeptidePdb('LSGGQRARISLARAVYKDADLYLL', 'alpha', 'A', 548),
        notice:
          'Offline 3D mode: showing the built-in atomic CFTR NBD1 LSGGQR signature helix (chain A, residues 548–553, Gly550) with zero data usage.',
      };
    default:
      return {
        data: buildOfflinePeptidePdb(
          structure.esmSequence ?? 'VHLTPEEKSAVTALWGK',
          'alpha',
          'A',
          1,
        ),
        notice:
          'Offline 3D mode: showing a built-in atomic alpha-helix model with zero external data usage.',
      };
  }
}

