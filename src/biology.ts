/**
 * Pure biology logic for DNA to Protein Lab v0.1.
 * Kept separate from React and 3D/2D rendering so every rule is easy to test.
 * Uses only the standard 64-codon genetic code.
 */

export type DnaBase = 'A' | 'C' | 'G' | 'T';
export type RnaBase = 'A' | 'C' | 'G' | 'U';

export type AminoAcidGroup = 'nonpolar' | 'polar' | 'acidic' | 'basic' | 'stop';

export interface CodonEntry {
  readonly codon: string;
  readonly three: string;
  readonly one: string;
  readonly name: string;
  readonly group: AminoAcidGroup;
  readonly isStop: boolean;
}

export interface StrandValidation {
  valid: boolean;
  cleaned: string;
  error?: string;
  invalidChars: string[];
}

export interface TranslatedCodon {
  codonIndex: number; // 1-based index starting at the first AUG
  rnaStartIndex: number; // 0-based index in the mRNA strand
  codon: string; // 3-base RNA codon
  dnaCodon: string; // 3-base DNA coding triplet
  entry: CodonEntry;
}

export interface TranslationResult {
  dna: string;
  template: string;
  mrna: string;
  startIndex: number; // 0-based index of first AUG, or -1
  startPosition1Based: number; // 1-based position of first AUG, or 0
  codons: TranslatedCodon[]; // all codons read from AUG up to and including stop codon
  aminoAcids: TranslatedCodon[]; // amino acids only (excludes stop codon)
  stopCodon: TranslatedCodon | null;
  leftoverBases: string; // 1 or 2 trailing bases if no stop codon is reached
  hasStartCodon: boolean;
  reachedStopCodon: boolean;
  statusMessage: string;
}

export type MutationOperation =
  | { type: 'substitute'; index: number; newBase: DnaBase }
  | { type: 'insert'; index: number; newBase: DnaBase }
  | { type: 'delete'; index: number };

export type MutationClassification =
  | 'none'
  | 'silent'
  | 'missense'
  | 'nonsense'
  | 'frameshift'
  | 'start-lost'
  | 'start-gained'
  | 'noncoding';

export interface MutationComparison {
  originalDna: string;
  mutatedDna: string;
  operation: MutationOperation;
  original: TranslationResult;
  mutated: TranslationResult;
  classification: MutationClassification;
  label: string;
  summary: string;
  sickleCellNote?: string;
  firstDiffAminoAcidIndex: number;
}

export interface DnaExample {
  id: string;
  title: string;
  subtitle: string;
  dna: string;
  hint: string;
}

export const DNA_BASES: readonly DnaBase[] = ['A', 'C', 'G', 'T'] as const;

export const BETA_GLOBIN_START = 'ATGGTGCATCTGACTCCTGAGGAGAAG';
export const SICKLE_CELL_MUTATED = 'ATGGTGCATCTGACTCCTGTGGAGAAG';

export const READY_EXAMPLES: readonly DnaExample[] = [
  {
    id: 'beta-globin',
    title: 'Human beta-globin start',
    subtitle: '27 bases · 9 amino acids',
    dna: BETA_GLOBIN_START,
    hint: 'In Mutation mode, change codon 7 (GAG) to GTG to see the sickle cell change (Glu to Val).',
  },
  {
    id: 'short-peptide',
    title: 'Short starter gene',
    subtitle: '9 bases · Met-Ala + stop',
    dna: 'ATGGCCTAA',
    hint: 'Try changing GCC to GCT in Mutation mode to see a silent mutation.',
  },
  {
    id: 'nonsense-demo',
    title: 'Early stop demo',
    subtitle: '12 bases · Met-Trp-Lys + stop',
    dna: 'ATGTGGAAATAA',
    hint: 'Change codon 2 (TGG) to TAG to create a nonsense mutation.',
  },
  {
    id: 'frameshift-demo',
    title: 'Reading frame demo',
    subtitle: '15 bases · Met-Lys-Pro-Gly + stop',
    dna: 'ATGAAACCCGGGTAA',
    hint: 'Insert an A after ATG or delete the first C of CCC to watch a frameshift.',
  },
] as const;

function makeEntry(
  codon: string,
  three: string,
  one: string,
  name: string,
  group: AminoAcidGroup,
): CodonEntry {
  return {
    codon,
    three,
    one,
    name,
    group,
    isStop: group === 'stop',
  };
}

/**
 * Standard 64-codon genetic code (RNA 5' -> 3').
 */
export const CODON_TABLE: Readonly<Record<string, CodonEntry>> = Object.freeze({
  // First base: U
  UUU: makeEntry('UUU', 'Phe', 'F', 'Phenylalanine', 'nonpolar'),
  UUC: makeEntry('UUC', 'Phe', 'F', 'Phenylalanine', 'nonpolar'),
  UUA: makeEntry('UUA', 'Leu', 'L', 'Leucine', 'nonpolar'),
  UUG: makeEntry('UUG', 'Leu', 'L', 'Leucine', 'nonpolar'),

  UCU: makeEntry('UCU', 'Ser', 'S', 'Serine', 'polar'),
  UCC: makeEntry('UCC', 'Ser', 'S', 'Serine', 'polar'),
  UCA: makeEntry('UCA', 'Ser', 'S', 'Serine', 'polar'),
  UCG: makeEntry('UCG', 'Ser', 'S', 'Serine', 'polar'),

  UAU: makeEntry('UAU', 'Tyr', 'Y', 'Tyrosine', 'polar'),
  UAC: makeEntry('UAC', 'Tyr', 'Y', 'Tyrosine', 'polar'),
  UAA: makeEntry('UAA', 'Stop', '*', 'Stop', 'stop'),
  UAG: makeEntry('UAG', 'Stop', '*', 'Stop', 'stop'),

  UGU: makeEntry('UGU', 'Cys', 'C', 'Cysteine', 'polar'),
  UGC: makeEntry('UGC', 'Cys', 'C', 'Cysteine', 'polar'),
  UGA: makeEntry('UGA', 'Stop', '*', 'Stop', 'stop'),
  UGG: makeEntry('UGG', 'Trp', 'W', 'Tryptophan', 'nonpolar'),

  // First base: C
  CUU: makeEntry('CUU', 'Leu', 'L', 'Leucine', 'nonpolar'),
  CUC: makeEntry('CUC', 'Leu', 'L', 'Leucine', 'nonpolar'),
  CUA: makeEntry('CUA', 'Leu', 'L', 'Leucine', 'nonpolar'),
  CUG: makeEntry('CUG', 'Leu', 'L', 'Leucine', 'nonpolar'),

  CCU: makeEntry('CCU', 'Pro', 'P', 'Proline', 'nonpolar'),
  CCC: makeEntry('CCC', 'Pro', 'P', 'Proline', 'nonpolar'),
  CCA: makeEntry('CCA', 'Pro', 'P', 'Proline', 'nonpolar'),
  CCG: makeEntry('CCG', 'Pro', 'P', 'Proline', 'nonpolar'),

  CAU: makeEntry('CAU', 'His', 'H', 'Histidine', 'basic'),
  CAC: makeEntry('CAC', 'His', 'H', 'Histidine', 'basic'),
  CAA: makeEntry('CAA', 'Gln', 'Q', 'Glutamine', 'polar'),
  CAG: makeEntry('CAG', 'Gln', 'Q', 'Glutamine', 'polar'),

  CGU: makeEntry('CGU', 'Arg', 'R', 'Arginine', 'basic'),
  CGC: makeEntry('CGC', 'Arg', 'R', 'Arginine', 'basic'),
  CGA: makeEntry('CGA', 'Arg', 'R', 'Arginine', 'basic'),
  CGG: makeEntry('CGG', 'Arg', 'R', 'Arginine', 'basic'),

  // First base: A
  AUU: makeEntry('AUU', 'Ile', 'I', 'Isoleucine', 'nonpolar'),
  AUC: makeEntry('AUC', 'Ile', 'I', 'Isoleucine', 'nonpolar'),
  AUA: makeEntry('AUA', 'Ile', 'I', 'Isoleucine', 'nonpolar'),
  AUG: makeEntry('AUG', 'Met', 'M', 'Methionine', 'nonpolar'),

  ACU: makeEntry('ACU', 'Thr', 'T', 'Threonine', 'polar'),
  ACC: makeEntry('ACC', 'Thr', 'T', 'Threonine', 'polar'),
  ACA: makeEntry('ACA', 'Thr', 'T', 'Threonine', 'polar'),
  ACG: makeEntry('ACG', 'Thr', 'T', 'Threonine', 'polar'),

  AAU: makeEntry('AAU', 'Asn', 'N', 'Asparagine', 'polar'),
  AAC: makeEntry('AAC', 'Asn', 'N', 'Asparagine', 'polar'),
  AAA: makeEntry('AAA', 'Lys', 'K', 'Lysine', 'basic'),
  AAG: makeEntry('AAG', 'Lys', 'K', 'Lysine', 'basic'),

  AGU: makeEntry('AGU', 'Ser', 'S', 'Serine', 'polar'),
  AGC: makeEntry('AGC', 'Ser', 'S', 'Serine', 'polar'),
  AGA: makeEntry('AGA', 'Arg', 'R', 'Arginine', 'basic'),
  AGG: makeEntry('AGG', 'Arg', 'R', 'Arginine', 'basic'),

  // First base: G
  GUU: makeEntry('GUU', 'Val', 'V', 'Valine', 'nonpolar'),
  GUC: makeEntry('GUC', 'Val', 'V', 'Valine', 'nonpolar'),
  GUA: makeEntry('GUA', 'Val', 'V', 'Valine', 'nonpolar'),
  GUG: makeEntry('GUG', 'Val', 'V', 'Valine', 'nonpolar'),

  GCU: makeEntry('GCU', 'Ala', 'A', 'Alanine', 'nonpolar'),
  GCC: makeEntry('GCC', 'Ala', 'A', 'Alanine', 'nonpolar'),
  GCA: makeEntry('GCA', 'Ala', 'A', 'Alanine', 'nonpolar'),
  GCG: makeEntry('GCG', 'Ala', 'A', 'Alanine', 'nonpolar'),

  GAU: makeEntry('GAU', 'Asp', 'D', 'Aspartic acid', 'acidic'),
  GAC: makeEntry('GAC', 'Asp', 'D', 'Aspartic acid', 'acidic'),
  GAA: makeEntry('GAA', 'Glu', 'E', 'Glutamic acid', 'acidic'),
  GAG: makeEntry('GAG', 'Glu', 'E', 'Glutamic acid', 'acidic'),

  GGU: makeEntry('GGU', 'Gly', 'G', 'Glycine', 'nonpolar'),
  GGC: makeEntry('GGC', 'Gly', 'G', 'Glycine', 'nonpolar'),
  GGA: makeEntry('GGA', 'Gly', 'G', 'Glycine', 'nonpolar'),
  GGG: makeEntry('GGG', 'Gly', 'G', 'Glycine', 'nonpolar'),
});

/**
 * Check whether a codon entry matches a text query (codon, DNA triplet, amino acid name,
 * 3-letter code, exact 1-letter code, or group) and an optional chemical-group filter.
 */
export function matchesCodonFilter(
  entry: CodonEntry,
  rawQuery: string,
  groupFilter: AminoAcidGroup | 'all' = 'all',
): boolean {
  if (groupFilter !== 'all' && entry.group !== groupFilter) {
    return false;
  }
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  // Single-character search matches exact 1-letter amino acid code (e.g. "M", "E", "V", "*")
  if (q.length === 1) {
    return entry.one.toLowerCase() === q;
  }

  // Allow DNA triplets (T -> U) as well as RNA codons
  const rnaQuery = q.toUpperCase().replace(/T/g, 'U');
  if (entry.codon.includes(rnaQuery)) return true;
  if (entry.three.toLowerCase().includes(q)) return true;
  if (entry.name.toLowerCase().includes(q)) return true;
  if (entry.group.toLowerCase().includes(q)) return true;
  return false;
}

const TEMPLATE_COMPLEMENT: Record<DnaBase, DnaBase> = {
  A: 'T',
  T: 'A',
  C: 'G',
  G: 'C',
};

/** Longest DNA strand (in bases) the lab accepts from typing or pasting. */
export const MAX_DNA_LENGTH = 10000;

/**
 * Cut typed or pasted DNA text after MAX_DNA_LENGTH bases (spaces and line breaks don't count).
 */
export function limitDnaInput(raw: string): { text: string; truncated: boolean } {
  let bases = 0;
  for (let i = 0; i < raw.length; i += 1) {
    if (/\s/.test(raw[i])) continue;
    bases += 1;
    if (bases > MAX_DNA_LENGTH) {
      return { text: raw.slice(0, i), truncated: true };
    }
  }
  return { text: raw, truncated: false };
}

/**
 * Clean and validate a DNA coding strand (5' -> 3').
 * Accepts upper or lower case and ignores spaces.
 * Rejects any character outside A, C, G, T with a friendly message.
 */
export function validateDnaStrand(rawInput: string): StrandValidation {
  const cleaned = rawInput.replace(/\s+/g, '').toUpperCase();
  if (cleaned.length === 0) {
    return {
      valid: false,
      cleaned: '',
      error: 'Enter a DNA strand using A, C, G and T.',
      invalidChars: [],
    };
  }

  const invalidSet = new Set<string>();
  for (const ch of cleaned) {
    if (ch !== 'A' && ch !== 'C' && ch !== 'G' && ch !== 'T') {
      invalidSet.add(ch);
    }
  }

  if (invalidSet.size > 0) {
    return {
      valid: false,
      cleaned,
      error: 'Only A, C, G and T are allowed.',
      invalidChars: Array.from(invalidSet),
    };
  }

  return {
    valid: true,
    cleaned,
    invalidChars: [],
  };
}

/**
 * Produce the complementary template strand (3' -> 5') aligned under the 5' -> 3' coding strand.
 */
export function getTemplateStrand(codingDna: string): string {
  let out = '';
  for (let i = 0; i < codingDna.length; i++) {
    const base = codingDna[i] as DnaBase;
    out += TEMPLATE_COMPLEMENT[base] ?? '?';
  }
  return out;
}

/**
 * Transcribe the 5' -> 3' coding DNA strand into 5' -> 3' mRNA (T becomes U).
 */
export function transcribeDna(codingDna: string): string {
  return codingDna.replace(/T/g, 'U');
}

const RNA_BASE_COMPLEMENT: Readonly<Record<string, RnaBase>> = {
  A: 'U',
  U: 'A',
  C: 'G',
  G: 'C',
};

/**
 * Return the complementary tRNA anticodon (oriented 3' -> 5' to align under a 5' -> 3' mRNA codon).
 */
export function getRnaAnticodon(mrnaCodon: string): string {
  const upper = mrnaCodon.toUpperCase();
  let out = '';
  for (let i = 0; i < upper.length; i++) {
    out += RNA_BASE_COMPLEMENT[upper[i]] ?? '?';
  }
  return out;
}

/**
 * Return the number of Watson-Crick hydrogen bonds between two RNA bases (2 for A-U, 3 for G-C, 0 if mismatched).
 */
export function getBasePairHydrogenBonds(baseA: string, baseB: string): 0 | 2 | 3 {
  const a = baseA.toUpperCase();
  const b = baseB.toUpperCase();
  if ((a === 'A' && b === 'U') || (a === 'U' && b === 'A')) return 2;
  if ((a === 'G' && b === 'C') || (a === 'C' && b === 'G')) return 3;
  return 0;
}

export interface GcContentStats {
  gcCount: number;
  atCount: number;
  totalBases: number;
  gcPercent: number;
  atPercent: number;
  totalHydrogenBonds: number;
  estimatedTmC: number;
  tmFormulaLabel: string;
  stabilityLabel: 'Low GC' | 'Balanced GC' | 'High GC';
  bondNote: string;
}

/**
 * Calculate GC content percentage, duplex hydrogen bonds, estimated melting
 * temperature (Tm), and base counts for a DNA (or RNA) strand.
 * G-C pairs form 3 hydrogen bonds vs. 2 for A-T pairs, increasing duplex thermal stability.
 */
export function calculateGcContent(sequence: string): GcContentStats {
  const cleaned = sequence.replace(/\s+/g, '').toUpperCase();
  let gcCount = 0;
  let atCount = 0;

  for (let i = 0; i < cleaned.length; i++) {
    const base = cleaned[i];
    if (base === 'G' || base === 'C') {
      gcCount += 1;
    } else if (base === 'A' || base === 'T' || base === 'U') {
      atCount += 1;
    }
  }

  const totalBases = gcCount + atCount;
  const gcPercent = totalBases > 0 ? (gcCount / totalBases) * 100 : 0;
  const atPercent = totalBases > 0 ? (atCount / totalBases) * 100 : 0;
  const totalHydrogenBonds = gcCount * 3 + atCount * 2;

  let estimatedTmC = 0;
  let tmFormulaLabel = 'Wallace rule (≤13 nt)';
  if (totalBases > 0 && totalBases <= 13) {
    estimatedTmC = 2 * atCount + 4 * gcCount;
    tmFormulaLabel = 'Wallace rule (≤13 nt)';
  } else if (totalBases > 13) {
    // Basic Marmur-Doty estimate for oligonucleotides >13 nt
    estimatedTmC = Math.max(
      0,
      Math.round((64.9 + (41 * (gcCount - 16.4)) / totalBases) * 10) / 10,
    );
    tmFormulaLabel = 'Basic oligo Tm (>13 nt)';
  }

  const stabilityLabel: GcContentStats['stabilityLabel'] =
    gcPercent < 40 ? 'Low GC' : gcPercent > 60 ? 'High GC' : 'Balanced GC';

  const bondNote =
    stabilityLabel === 'High GC'
      ? 'Higher thermal stability — G–C pairs share 3 hydrogen bonds (A–T pairs share 2).'
      : stabilityLabel === 'Low GC'
        ? 'Lower melting temperature — more A–T pairs (2 hydrogen bonds each vs. 3 for G–C).'
        : 'Balanced bond stability — G–C pairs form 3 hydrogen bonds; A–T pairs form 2.';

  return {
    gcCount,
    atCount,
    totalBases,
    gcPercent,
    atPercent,
    totalHydrogenBonds,
    estimatedTmC,
    tmFormulaLabel,
    stabilityLabel,
    bondNote,
  };
}

export interface PurinePyrimidineStats {
  aCount: number;
  gCount: number;
  cCount: number;
  tCount: number;
  purineCount: number; // A + G (double-ring)
  pyrimidineCount: number; // C + T/U (single-ring)
  totalBases: number;
  purinePercent: number;
  pyrimidinePercent: number;
  /** Per-position base flag (true = purine A/G, false = pyrimidine C/T) */
  baseIsPurine: boolean[];
  /** Sliding-window purine % (0–100) along the 5'->3' strand for sparkline plotting */
  purineWindowProfile: number[];
}

/**
 * Compare double-ring purines (A + G) vs. single-ring pyrimidines (C + T/U)
 * along a DNA or RNA strand and compute a local sliding-window sparkline profile.
 */
export function calculatePurinePyrimidineStats(
  sequence: string,
): PurinePyrimidineStats {
  const cleaned = sequence.replace(/\s+/g, '').toUpperCase();
  let aCount = 0;
  let gCount = 0;
  let cCount = 0;
  let tCount = 0;
  const baseIsPurine: boolean[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const base = cleaned[i];
    if (base === 'A') {
      aCount += 1;
      baseIsPurine.push(true);
    } else if (base === 'G') {
      gCount += 1;
      baseIsPurine.push(true);
    } else if (base === 'C') {
      cCount += 1;
      baseIsPurine.push(false);
    } else if (base === 'T' || base === 'U') {
      tCount += 1;
      baseIsPurine.push(false);
    }
  }

  const purineCount = aCount + gCount;
  const pyrimidineCount = cCount + tCount;
  const totalBases = purineCount + pyrimidineCount;
  const purinePercent = totalBases > 0 ? (purineCount / totalBases) * 100 : 0;
  const pyrimidinePercent =
    totalBases > 0 ? (pyrimidineCount / totalBases) * 100 : 0;

  // Local 3-base sliding window (centered) for smooth 5'->3' purine sparkline
  const purineWindowProfile: number[] = [];
  for (let i = 0; i < baseIsPurine.length; i++) {
    const start = Math.max(0, i - 1);
    const end = Math.min(baseIsPurine.length - 1, i + 1);
    let purinesInWindow = 0;
    const len = end - start + 1;
    for (let j = start; j <= end; j++) {
      if (baseIsPurine[j]) purinesInWindow += 1;
    }
    purineWindowProfile.push((purinesInWindow / len) * 100);
  }

  return {
    aCount,
    gCount,
    cCount,
    tCount,
    purineCount,
    pyrimidineCount,
    totalBases,
    purinePercent,
    pyrimidinePercent,
    baseIsPurine,
    purineWindowProfile,
  };
}

/**
 * Translate a validated DNA coding strand (5' -> 3') into mRNA, codons, and an amino-acid chain.
 * Starts at the first AUG, reads codons in threes, and stops at UAA, UAG, or UGA.
 */
export function translateDna(rawInput: string): TranslationResult {
  const validation = validateDnaStrand(rawInput);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid DNA strand.');
  }

  const dna = validation.cleaned;
  const template = getTemplateStrand(dna);
  const mrna = transcribeDna(dna);
  const startIndex = mrna.indexOf('AUG');

  if (startIndex === -1) {
    return {
      dna,
      template,
      mrna,
      startIndex: -1,
      startPosition1Based: 0,
      codons: [],
      aminoAcids: [],
      stopCodon: null,
      leftoverBases: '',
      hasStartCodon: false,
      reachedStopCodon: false,
      statusMessage: 'No start codon (ATG) found.',
    };
  }

  const codons: TranslatedCodon[] = [];
  const aminoAcids: TranslatedCodon[] = [];
  let stopCodon: TranslatedCodon | null = null;
  let reachedStopCodon = false;

  let cursor = startIndex;
  let codonNumber = 1;

  while (cursor + 3 <= mrna.length) {
    const codonStr = mrna.slice(cursor, cursor + 3);
    const dnaCodon = dna.slice(cursor, cursor + 3);
    const entry = CODON_TABLE[codonStr];

    const item: TranslatedCodon = {
      codonIndex: codonNumber,
      rnaStartIndex: cursor,
      codon: codonStr,
      dnaCodon,
      entry,
    };

    codons.push(item);

    if (entry.isStop) {
      stopCodon = item;
      reachedStopCodon = true;
      break;
    }

    aminoAcids.push(item);
    cursor += 3;
    codonNumber += 1;
  }

  const leftoverBases = reachedStopCodon
    ? ''
    : mrna.slice(startIndex + codons.length * 3);

  const statusMessage = reachedStopCodon
    ? `Translation stopped at ${stopCodon!.codon}.`
    : 'No stop codon reached.';

  return {
    dna,
    template,
    mrna,
    startIndex,
    startPosition1Based: startIndex + 1,
    codons,
    aminoAcids,
    stopCodon,
    leftoverBases,
    hasStartCodon: true,
    reachedStopCodon,
    statusMessage,
  };
}

/**
 * Format amino acid chain as "Met-Ala" or empty string if no amino acids.
 */
export function formatProteinThree(result: TranslationResult): string {
  return result.aminoAcids.map((c) => c.entry.three).join('-');
}

/**
 * Format amino acid chain as 1-letter codes like "MA".
 */
export function formatProteinOne(result: TranslationResult): string {
  return result.aminoAcids.map((c) => c.entry.one).join('');
}

function wrapFastaLines(sequence: string, width = 60): string {
  const lines: string[] = [];
  for (let i = 0; i < sequence.length; i += width) {
    lines.push(sequence.slice(i, i + width));
  }
  return lines.join('\n');
}

/**
 * Format the mRNA and translated amino-acid sequence in standard multi-entry FASTA format.
 */
export function formatFastaExport(
  result: TranslationResult,
  sequenceLabel = 'dna_to_protein_lab',
): string {
  const safeId =
    sequenceLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'dna_to_protein_lab';

  const entries: string[] = [
    `>${safeId}_mrna mRNA 5'->3' length=${result.mrna.length}\n${wrapFastaLines(result.mrna)}`,
  ];

  if (result.hasStartCodon && result.aminoAcids.length > 0) {
    const proteinOne = formatProteinOne(result);
    const stopInfo = result.reachedStopCodon
      ? `stop=${result.stopCodon?.codon}`
      : 'stop=none';
    entries.push(
      `>${safeId}_protein translated amino acid sequence length=${proteinOne.length} start=${result.startPosition1Based} ${stopInfo}\n${wrapFastaLines(proteinOne)}`,
    );
  }

  return `${entries.join('\n\n')}\n`;
}

export interface ProteinProperties {
  residueCount: number;
  molecularWeightDa: number;
  molecularWeightKda: number;
  isoelectricPoint: number;
  netChargeAtPh74: number;
  groupCounts: Record<Exclude<AminoAcidGroup, 'stop'>, number>;
  hydrophobicPercent: number;
  chargedCount: number;
  chargedPercent: number;
}

// Standard IUPAC average amino-acid residue masses (Da, water subtracted)
const RESIDUE_MASS_DA: Readonly<Record<string, number>> = {
  A: 71.0788,
  R: 156.1875,
  N: 114.1038,
  D: 115.0886,
  C: 103.1388,
  E: 129.1155,
  Q: 128.1307,
  G: 57.0519,
  H: 137.1411,
  I: 113.1594,
  L: 113.1594,
  K: 128.1741,
  M: 131.1926,
  F: 147.1766,
  P: 97.1167,
  S: 87.0782,
  T: 101.1051,
  W: 186.2132,
  Y: 163.176,
  V: 99.1326,
};

const WATER_MASS_DA = 18.01528;

// Standard EMBOSS pKa values for linear polypeptide pI estimation
const PKA_N_TERMINUS = 8.6;
const PKA_C_TERMINUS = 3.6;
export const POLYPEPTIDE_TERMINUS_PKA = Object.freeze({
  nTerminus: PKA_N_TERMINUS,
  cTerminus: PKA_C_TERMINUS,
});

const POSITIVE_SIDE_CHAIN_PKA: Readonly<Record<string, number>> = {
  K: 10.8,
  R: 12.5,
  H: 6.5,
};
const NEGATIVE_SIDE_CHAIN_PKA: Readonly<Record<string, number>> = {
  D: 3.9,
  E: 4.1,
  C: 8.5,
  Y: 10.1,
};

export interface AminoAcidPkaEntry {
  readonly one: string;
  readonly three: string;
  readonly name: string;
  readonly group: Exclude<AminoAcidGroup, 'stop'>;
  readonly pka1: number; // alpha-carboxyl (-COOH)
  readonly pka2: number; // alpha-amino (-NH3+)
  readonly pkaR: number | null; // ionizable side chain (EMBOSS polypeptide scale), or null
  readonly freePi: number; // free amino acid isoelectric point
  readonly chargeAtPh74: string; // side-chain charge state at physiological pH 7.4
}

/**
 * Reference pKa table for all 20 standard amino acids.
 * Ionizable side-chain pKaR values match the EMBOSS scale used for polypeptide pI estimation.
 */
export const AMINO_ACID_PKA_TABLE: readonly AminoAcidPkaEntry[] = Object.freeze([
  // Acidic (negatively charged at pH 7.4)
  { one: 'D', three: 'Asp', name: 'Aspartic acid', group: 'acidic', pka1: 2.0, pka2: 9.9, pkaR: 3.9, freePi: 2.95, chargeAtPh74: '-1' },
  { one: 'E', three: 'Glu', name: 'Glutamic acid', group: 'acidic', pka1: 2.1, pka2: 9.5, pkaR: 4.1, freePi: 3.1, chargeAtPh74: '-1' },
  // Basic (positively charged at pH 7.4)
  { one: 'H', three: 'His', name: 'Histidine', group: 'basic', pka1: 1.8, pka2: 9.2, pkaR: 6.5, freePi: 7.6, chargeAtPh74: '0 / +1' },
  { one: 'K', three: 'Lys', name: 'Lysine', group: 'basic', pka1: 2.2, pka2: 9.0, pkaR: 10.8, freePi: 9.9, chargeAtPh74: '+1' },
  { one: 'R', three: 'Arg', name: 'Arginine', group: 'basic', pka1: 1.8, pka2: 9.0, pkaR: 12.5, freePi: 10.8, chargeAtPh74: '+1' },
  // Polar (Cys and Tyr have ionizable side chains at higher pH)
  { one: 'C', three: 'Cys', name: 'Cysteine', group: 'polar', pka1: 1.9, pka2: 10.7, pkaR: 8.5, freePi: 5.2, chargeAtPh74: '0 (ionizes >8.5)' },
  { one: 'Y', three: 'Tyr', name: 'Tyrosine', group: 'polar', pka1: 2.2, pka2: 9.1, pkaR: 10.1, freePi: 5.65, chargeAtPh74: '0 (ionizes >10.1)' },
  { one: 'S', three: 'Ser', name: 'Serine', group: 'polar', pka1: 2.2, pka2: 9.2, pkaR: null, freePi: 5.7, chargeAtPh74: '0' },
  { one: 'T', three: 'Thr', name: 'Threonine', group: 'polar', pka1: 2.1, pka2: 9.1, pkaR: null, freePi: 5.6, chargeAtPh74: '0' },
  { one: 'N', three: 'Asn', name: 'Asparagine', group: 'polar', pka1: 2.0, pka2: 8.8, pkaR: null, freePi: 5.4, chargeAtPh74: '0' },
  { one: 'Q', three: 'Gln', name: 'Glutamine', group: 'polar', pka1: 2.2, pka2: 9.1, pkaR: null, freePi: 5.65, chargeAtPh74: '0' },
  // Nonpolar (non-ionizable hydrophobic side chains)
  { one: 'G', three: 'Gly', name: 'Glycine', group: 'nonpolar', pka1: 2.3, pka2: 9.6, pkaR: null, freePi: 6.0, chargeAtPh74: '0' },
  { one: 'A', three: 'Ala', name: 'Alanine', group: 'nonpolar', pka1: 2.3, pka2: 9.7, pkaR: null, freePi: 6.0, chargeAtPh74: '0' },
  { one: 'V', three: 'Val', name: 'Valine', group: 'nonpolar', pka1: 2.3, pka2: 9.6, pkaR: null, freePi: 6.0, chargeAtPh74: '0' },
  { one: 'L', three: 'Leu', name: 'Leucine', group: 'nonpolar', pka1: 2.4, pka2: 9.6, pkaR: null, freePi: 6.0, chargeAtPh74: '0' },
  { one: 'I', three: 'Ile', name: 'Isoleucine', group: 'nonpolar', pka1: 2.4, pka2: 9.7, pkaR: null, freePi: 6.0, chargeAtPh74: '0' },
  { one: 'M', three: 'Met', name: 'Methionine', group: 'nonpolar', pka1: 2.3, pka2: 9.2, pkaR: null, freePi: 5.75, chargeAtPh74: '0' },
  { one: 'P', three: 'Pro', name: 'Proline', group: 'nonpolar', pka1: 2.0, pka2: 10.6, pkaR: null, freePi: 6.3, chargeAtPh74: '0' },
  { one: 'F', three: 'Phe', name: 'Phenylalanine', group: 'nonpolar', pka1: 1.8, pka2: 9.1, pkaR: null, freePi: 5.5, chargeAtPh74: '0' },
  { one: 'W', three: 'Trp', name: 'Tryptophan', group: 'nonpolar', pka1: 2.4, pka2: 9.4, pkaR: null, freePi: 5.9, chargeAtPh74: '0' },
]);

function netChargeAtPh(aminoAcids: readonly TranslatedCodon[], ph: number): number {
  let charge =
    1 / (1 + Math.pow(10, ph - PKA_N_TERMINUS)) -
    1 / (1 + Math.pow(10, PKA_C_TERMINUS - ph));

  for (const item of aminoAcids) {
    const code = item.entry.one;
    const posPka = POSITIVE_SIDE_CHAIN_PKA[code];
    if (posPka !== undefined) {
      charge += 1 / (1 + Math.pow(10, ph - posPka));
    }
    const negPka = NEGATIVE_SIDE_CHAIN_PKA[code];
    if (negPka !== undefined) {
      charge -= 1 / (1 + Math.pow(10, negPka - ph));
    }
  }
  return charge;
}

/**
 * Calculate total residue count, average molecular weight (Da / kDa),
 * and estimated isoelectric point (pI) for a translated amino-acid chain.
 */
export function calculateProteinProperties(
  aminoAcids: readonly TranslatedCodon[],
): ProteinProperties | null {
  const residueCount = aminoAcids.length;
  if (residueCount === 0) return null;

  let totalMass = WATER_MASS_DA;
  const groupCounts: Record<Exclude<AminoAcidGroup, 'stop'>, number> = {
    nonpolar: 0,
    polar: 0,
    acidic: 0,
    basic: 0,
  };

  for (const item of aminoAcids) {
    totalMass += RESIDUE_MASS_DA[item.entry.one] ?? 0;
    const grp = item.entry.group;
    if (grp !== 'stop') {
      groupCounts[grp] += 1;
    }
  }

  // Bisection search for pH where net charge equals 0
  let low = 0;
  let high = 14;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (netChargeAtPh(aminoAcids, mid) > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const isoelectricPoint = (low + high) / 2;
  const netChargeAtPh74 = netChargeAtPh(aminoAcids, 7.4);
  const hydrophobicPercent = (groupCounts.nonpolar / residueCount) * 100;
  const chargedCount = groupCounts.acidic + groupCounts.basic;
  const chargedPercent = (chargedCount / residueCount) * 100;

  return {
    residueCount,
    molecularWeightDa: totalMass,
    molecularWeightKda: totalMass / 1000,
    isoelectricPoint,
    netChargeAtPh74,
    groupCounts,
    hydrophobicPercent,
    chargedCount,
    chargedPercent,
  };
}

/**
 * Apply a single-base mutation (substitute, insert, or delete) to a cleaned DNA strand.
 */
export function applyMutation(dna: string, op: MutationOperation): string {
  if (op.type === 'substitute') {
    if (op.index < 0 || op.index >= dna.length) {
      throw new Error('Substitution index out of bounds.');
    }
    return dna.slice(0, op.index) + op.newBase + dna.slice(op.index + 1);
  }
  if (op.type === 'insert') {
    if (op.index < 0 || op.index > dna.length) {
      throw new Error('Insertion index out of bounds.');
    }
    return dna.slice(0, op.index) + op.newBase + dna.slice(op.index);
  }
  // delete
  if (op.index < 0 || op.index >= dna.length) {
    throw new Error('Deletion index out of bounds.');
  }
  return dna.slice(0, op.index) + dna.slice(op.index + 1);
}

/**
 * Compare an original DNA strand with a single-base mutation and classify the effect:
 * silent, missense, nonsense, or frameshift (plus edge cases if no start codon exists).
 */
export function compareMutation(
  rawOriginalDna: string,
  operation: MutationOperation,
): MutationComparison {
  const original = translateDna(rawOriginalDna);
  const originalDna = original.dna;
  const mutatedDna = applyMutation(originalDna, operation);

  if (mutatedDna.length === 0) {
    throw new Error('Cannot delete the last remaining base.');
  }

  const mutated = translateDna(mutatedDna);

  // Detect the classic sickle cell mutation on human beta-globin
  let sickleCellNote: string | undefined;
  if (
    originalDna === BETA_GLOBIN_START &&
    mutatedDna === SICKLE_CELL_MUTATED
  ) {
    sickleCellNote =
      'Sickle cell note: This is the sickle cell change, usually written E6V because the first Met is removed from the finished beta-globin protein.';
  }

  // Find first amino acid position where the two chains differ
  let firstDiffAminoAcidIndex = -1;
  const minLen = Math.min(original.aminoAcids.length, mutated.aminoAcids.length);
  for (let i = 0; i < minLen; i++) {
    if (original.aminoAcids[i].entry.three !== mutated.aminoAcids[i].entry.three) {
      firstDiffAminoAcidIndex = i;
      break;
    }
  }
  if (
    firstDiffAminoAcidIndex === -1 &&
    original.aminoAcids.length !== mutated.aminoAcids.length
  ) {
    firstDiffAminoAcidIndex = minLen;
  }

  // No-op substitution (same base chosen)
  if (mutatedDna === originalDna) {
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'none',
      label: 'No change',
      summary: 'The new base is the same as the original base.',
      firstDiffAminoAcidIndex: -1,
    };
  }

  // Neither strand has a start codon
  if (!original.hasStartCodon && !mutated.hasStartCodon) {
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'noncoding',
      label: 'No protein',
      summary: 'Neither strand contains a start codon (ATG), so no protein is made.',
      firstDiffAminoAcidIndex: -1,
    };
  }

  // Start codon appeared where there was none before
  if (!original.hasStartCodon && mutated.hasStartCodon) {
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'start-gained',
      label: 'Start codon created',
      summary: `This edit created a start codon (ATG) at position ${mutated.startPosition1Based}, starting a new protein.`,
      firstDiffAminoAcidIndex: 0,
    };
  }

  // An edit that changes or deletes a base of the original start ATG (or splits it)
  // loses the start, even if a later ATG now takes over translation.
  if (original.hasStartCodon) {
    const atgStart = original.startIndex;
    const touchesStartCodon =
      operation.type === 'insert'
        ? operation.index > atgStart && operation.index < atgStart + 3
        : operation.index >= atgStart && operation.index < atgStart + 3;
    if (touchesStartCodon && mutated.startIndex !== atgStart) {
      return {
        originalDna,
        mutatedDna,
        operation,
        original,
        mutated,
        classification: 'start-lost',
        label: 'Start codon lost',
        summary: mutated.hasStartCodon
          ? `This edit broke the original start codon (ATG), so translation does not begin there. The ribosome would only start at the next ATG (position ${mutated.startPosition1Based}), if at all.`
          : 'Changing the start codon (ATG) prevented translation from starting.',
        firstDiffAminoAcidIndex: 0,
      };
    }
  }

  // Indel (1-base insert or delete): check whether it hits the translated coding region
  if (operation.type === 'insert' || operation.type === 'delete') {
    const codingStart = original.startIndex;
    const codingEndExclusive = original.reachedStopCodon
      ? original.stopCodon!.rnaStartIndex + 3
      : original.mrna.length;

    const hitsCodingRegion =
      operation.type === 'insert'
        ? operation.index > codingStart && operation.index < codingEndExclusive
        : operation.index >= codingStart && operation.index < codingEndExclusive;

    if (hitsCodingRegion) {
      const actionText =
        operation.type === 'insert'
          ? `Inserting ${operation.newBase} shifted`
          : `Deleting base ${operation.index + 1} (${originalDna[operation.index]}) shifted`;
      return {
        originalDna,
        mutatedDna,
        operation,
        original,
        mutated,
        classification: 'frameshift',
        label: 'Frameshift',
        summary: `${actionText} the 3-letter reading frame for every codon downstream.`,
        sickleCellNote,
        firstDiffAminoAcidIndex,
      };
    }

    // Indel occurred strictly outside the translated coding sequence (5' leader or after stop)
    const sameProtein =
      firstDiffAminoAcidIndex === -1 &&
      original.reachedStopCodon === mutated.reachedStopCodon;
    if (sameProtein) {
      return {
        originalDna,
        mutatedDna,
        operation,
        original,
        mutated,
        classification: 'silent',
        label: 'Silent',
        summary:
          'This edit fell outside the translated coding region, so the protein chain stayed the same.',
        firstDiffAminoAcidIndex: -1,
      };
    }
  }

  // Start codon was destroyed by a substitution
  if (original.hasStartCodon && !mutated.hasStartCodon) {
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'start-lost',
      label: 'Start codon lost',
      summary: 'Changing the start codon (ATG) prevented translation from starting.',
      firstDiffAminoAcidIndex: 0,
    };
  }

  // Check if protein chain and stop status are completely identical -> Silent
  const sameAminoAcids =
    original.aminoAcids.length === mutated.aminoAcids.length &&
    firstDiffAminoAcidIndex === -1;

  if (sameAminoAcids && original.reachedStopCodon === mutated.reachedStopCodon) {
    const codingEndExclusive = original.reachedStopCodon
      ? original.stopCodon!.rnaStartIndex + 3
      : original.mrna.length;
    const outsideCodingRegion =
      operation.type === 'substitute' &&
      (operation.index < original.startIndex || operation.index >= codingEndExclusive);

    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'silent',
      label: 'Silent',
      summary: outsideCodingRegion
        ? 'This edit fell outside the translated coding region, so the protein chain stayed the same.'
        : 'The DNA letter changed, but the new codon still codes for the exact same amino acid.',
      firstDiffAminoAcidIndex: -1,
    };
  }

  // Premature stop codon -> Nonsense
  if (
    mutated.reachedStopCodon &&
    mutated.aminoAcids.length < original.aminoAcids.length
  ) {
    const stopPos = mutated.stopCodon?.codonIndex ?? mutated.aminoAcids.length + 1;
    const stopCode = mutated.stopCodon?.codon ?? 'stop';
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'nonsense',
      label: 'Nonsense',
      summary: `Codon ${stopPos} turned into a stop codon (${stopCode}), cutting the protein short.`,
      firstDiffAminoAcidIndex,
    };
  }

  // Substitution changed an amino acid (or turned a stop codon into an amino acid) -> Missense
  const originalStop = original.stopCodon;
  if (
    originalStop &&
    operation.type === 'substitute' &&
    operation.index >= originalStop.rnaStartIndex &&
    operation.index < originalStop.rnaStartIndex + 3 &&
    mutated.codons[originalStop.codonIndex - 1] &&
    !mutated.codons[originalStop.codonIndex - 1].entry.isStop
  ) {
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'missense',
      label: 'Missense',
      summary:
        'The stop codon changed into an amino acid, so translation kept going past the original stop.',
      firstDiffAminoAcidIndex,
    };
  }

  const diffIdx = firstDiffAminoAcidIndex >= 0 ? firstDiffAminoAcidIndex : 0;
  const oldAa = original.aminoAcids[diffIdx]?.entry.three ?? 'an amino acid';
  const newAa = mutated.aminoAcids[diffIdx]?.entry.three ?? 'a different amino acid';

  return {
    originalDna,
    mutatedDna,
    operation,
    original,
    mutated,
    classification: 'missense',
    label: 'Missense',
    summary: `Codon ${diffIdx + 1} changed from ${oldAa} to ${newAa}, swapping one amino acid in the chain.`,
    sickleCellNote,
    firstDiffAminoAcidIndex,
  };
}

/** True when a comparison is the sickle cell change (E6V) on the beta-globin example. */
export function isSickleCellMutation(comparison: MutationComparison | null): boolean {
  return Boolean(comparison?.classification === 'missense' && comparison.sickleCellNote);
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: 1,
    question:
      'During transcription, a DNA coding strand reads 5\'-ATG CCT-3\'. What is the matching mRNA strand?',
    options: [
      "5'-AUG CCU-3'",
      "5'-TAC GGA-3'",
      "5'-UAC GGA-3'",
      "5'-ATG CCT-3'",
    ],
    correctIndex: 0,
    explanation:
      'RNA uses uracil (U) instead of thymine (T). Because mRNA is built from the opposite template strand, its letters match the 5\'-to-3\' coding strand with every T replaced by U.',
  },
  {
    id: 2,
    question:
      'Where does a ribosome begin translating an mRNA strand into amino acids?',
    options: [
      'At the very first letter of the mRNA strand',
      'At the first AUG start codon',
      'At the first UAA codon',
      'At the middle of the strand',
    ],
    correctIndex: 1,
    explanation:
      'Translation starts at the first AUG codon, which codes for Methionine (Met). Any letters before that first AUG are skipped during translation.',
  },
  {
    id: 3,
    question:
      'In ATGGCCTAA, changing GCC to GCT still produces Met-Ala and then stops. What kind of mutation is this?',
    options: ['Missense', 'Nonsense', 'Silent', 'Frameshift'],
    correctIndex: 2,
    explanation:
      'Both GCC and GCU code for Alanine (Ala), so the final amino-acid chain does not change. A DNA edit that leaves the protein unchanged is called a silent mutation.',
  },
  {
    id: 4,
    question:
      'In ATGTGGAAATAA, changing TGG (Trp) to TAG stops translation right after Met. What kind of mutation is this?',
    options: ['Silent', 'Missense', 'Nonsense', 'Frameshift'],
    correctIndex: 2,
    explanation:
      'In mRNA, TAG becomes UAG, which is one of the three stop codons (UAA, UAG, UGA). Turning an amino-acid codon into an early stop codon is a nonsense mutation.',
  },
  {
    id: 5,
    question:
      'Why does inserting or deleting a single DNA letter inside a gene usually cause a bigger change than swapping one letter?',
    options: [
      'It shifts every 3-letter codon downstream, causing a frameshift',
      'It erases the entire mRNA strand before translation starts',
      'It only changes the very last amino acid of the chain',
      'It turns every T into a G',
    ],
    correctIndex: 0,
    explanation:
      'Ribosomes read mRNA in strict groups of three bases. Adding or removing one letter shifts the grouping of every codon after that point, changing many amino acids and often moving or erasing the stop codon.',
  },
] as const;

export type CurriculumLevel = 'high-school' | 'college';

export interface PracticeScenario {
  readonly id: string;
  readonly title: string;
  readonly geneTag: string;
  readonly level: CurriculumLevel;
  readonly standards: string;
  readonly dna: string;
  readonly sequenceNote?: string;
  readonly missionPrompt: string;
  readonly hint: string;
  readonly targetClassification: MutationClassification;
  readonly modernBiologyNote: string;
}

export const PRACTICE_SCENARIOS: readonly PracticeScenario[] = [
  {
    id: 'sickle-cell-hbb',
    title: 'Sickle Cell & CRISPR Therapy',
    geneTag: 'HBB · Beta-globin',
    level: 'high-school',
    standards: 'AP Bio 6.7 · NGSS HS-LS1-1',
    dna: BETA_GLOBIN_START,
    missionPrompt:
      'Recreate the sickle cell point mutation: change Codon 7 from GAG (Glu) to GTG (Val) by substituting base #20 (A → T).',
    hint: 'In Mutation Mode, choose "Change 1 letter", tap base #20 (the A inside C7), then tap T.',
    targetClassification: 'missense',
    modernBiologyNote:
      'Swapping charged Glu for hydrophobic Val causes hemoglobin molecules to stick into fibers under low oxygen and raises the protein pI. The FDA-approved CRISPR therapy Casgevy treats this without editing HBB directly—it disables the BCL11A switch so red blood cells turn fetal hemoglobin (HbF) back on.',
  },
  {
    id: 'insulin-codon-opt',
    title: 'mRNA Codon Optimization',
    geneTag: 'INS · Human preproinsulin',
    level: 'high-school',
    standards: 'AP Bio 6.4 · Biotech',
    dna: 'ATGGCCCTGTGGATGCGCTAA',
    sequenceNote:
      'Opens with the real first 6 codons of human preproinsulin (RefSeq NM_000207) plus a TAA stop.',
    missionPrompt:
      'Make a silent mutation like biotech engineers designing mRNA vaccines: change base #6 (the third letter of Codon 2, GCC) to A, G, or T while keeping Alanine.',
    hint: 'Choose "Change 1 letter", tap base #6 (C at the end of C2), and pick A, G, or T to see wobble-position degeneracy.',
    targetClassification: 'silent',
    modernBiologyNote:
      'Because multiple codons encode Alanine (GCU, GCC, GCA, GCG), changing the 3rd "wobble" base leaves the amino acid identical. Modern mRNA therapeutics and recombinant insulin production use synonymous codon swaps to boost ribosome speed and mRNA stability.',
  },
  {
    id: 'utr-start-scan',
    title: "5' UTR & Start Codon Scanning",
    geneTag: 'Start site · Kozak scanning',
    level: 'high-school',
    standards: 'NGSS HS-LS1-1 · AP Bio 6.4',
    dna: 'CCATGGGCTAG',
    missionPrompt:
      'Notice how bases #1–2 (CC) are skipped until the highlighted START codon (ATG) at base #3. Break the start codon by changing base #3 (A), #4 (T), or #5 (G) so translation cannot begin.',
    hint: 'Choose "Change 1 letter", tap base #3 (the emerald-highlighted A of ATG), and swap it to G, C, or T.',
    targetClassification: 'start-lost',
    modernBiologyNote:
      "Eukaryotic ribosomes bind the 5' cap and scan along the 5' untranslated region (5' UTR) until they recognize the first AUG start codon. Mutations that destroy a start codon are called start-loss variants and can abolish production of the entire protein.",
  },
  {
    id: 'braf-v600e',
    title: 'Melanoma Oncogene Activation',
    geneTag: 'BRAF · Exon 15 V600E',
    level: 'college',
    standards: 'College Genetics · Precision Oncology',
    dna: 'ATGGGTCTAGCTACAGTGAAATCTCGATGG',
    sequenceNote:
      'Human BRAF exon 15 activation loop (Gly596–Trp604) with an opening ATG added so translation begins in frame.',
    missionPrompt:
      'Create the BRAF V600E gain-of-function mutation: change Codon 6 from GTG (Val) to GAG (Glu) by substituting base #17 (T → A).',
    hint: 'Choose "Change 1 letter", tap base #17 (the middle T inside C6 GTG), then tap A.',
    targetClassification: 'missense',
    modernBiologyNote:
      'Notice the chemical mirror image of sickle cell: here hydrophobic Val turns into negatively charged Glu, mimicking an activating phosphate group and locking the MAPK growth pathway ON. Targeted inhibitors like vemurafenib specifically block mutant BRAF V600E.',
  },
  {
    id: 'cftr-g542x',
    title: 'Cystic Fibrosis-Style Premature Stop',
    geneTag: 'CFTR · NBD1 LSGGQR (Gly550)',
    level: 'college',
    standards: 'College Molecular Bio · Clinical Variants',
    dna: 'ATGCTGAGTGGAGGTCAACGA',
    sequenceNote:
      "Human CFTR NBD1 LSGGQR signature (residues 548 to 553: Leu-Ser-Gly-Gly-Gln-Arg) with an opening ATG start codon so translation begins in frame. Codon 4 (GGA) is Gly550.",
    missionPrompt:
      "Model the same kind of premature stop change as the common cystic fibrosis G542X mutation (a GGA glycine codon turned into a TGA stop): in CFTR's LSGGQR signature (residues 548 to 553), change Codon 4 (GGA, Gly550) to TGA by substituting base #10 (G → T).",
    hint: 'Choose "Change 1 letter", tap base #10 (the first G of Codon 4 GGA, Gly550 in CFTR’s LSGGQR signature), then tap T to turn GGA into a TGA stop codon (UGA in mRNA), modeling the same GGA → TGA change as G542X.',
    targetClassification: 'nonsense',
    modernBiologyNote:
      "Turning Codon 4 (GGA, Gly550 in CFTR's LSGGQR signature, residues 548 to 553) into UGA models the same kind of nonsense change as the common Class I cystic fibrosis mutation G542X (a GGA glycine codon turned into a TGA stop). Premature stop codons truncate the CFTR chloride channel mid-protein and trigger nonsense-mediated mRNA decay (NMD); translational research explores readthrough compounds and CRISPR base/prime editing to rescue them.",
  },
  {
    id: 'frameshift-lab',
    title: 'Reading Frame Shift & Stop Loss',
    geneTag: 'Indel · Reading frame shift',
    level: 'college',
    standards: 'AP Bio 6.7 · NGSS HS-LS3-2',
    dna: 'ATGAAACCCGGGTAA',
    missionPrompt:
      'Trigger a frameshift mutation by inserting 1 letter after ATG (after base #3) OR deleting the first C of CCC (base #7) so the UAA stop codon shifts out of frame.',
    hint: 'Switch to "Insert 1 letter", tap base #3 (G), and insert A—or switch to "Delete 1 letter" and tap base #7 (C).',
    targetClassification: 'frameshift',
    modernBiologyNote:
      'Inserting or deleting 1 or 2 nucleotides shifts every triplet downstream, scrambling the amino-acid chain and often erasing the stop codon. By contrast, a 3-base deletion (such as CFTR ΔF508) removes one amino acid without shifting the downstream reading frame.',
  },
] as const;

/**
 * Evaluate whether a student's live mutation completes the active practice scenario.
 */
export function isScenarioSolved(
  scenario: PracticeScenario,
  comparison: MutationComparison | null,
): boolean {
  if (!comparison) return false;
  if (comparison.originalDna !== scenario.dna) return false;

  switch (scenario.id) {
    case 'sickle-cell-hbb':
      return comparison.mutatedDna === SICKLE_CELL_MUTATED;
    case 'braf-v600e':
      return comparison.mutatedDna === 'ATGGGTCTAGCTACAGAGAAATCTCGATGG';
    case 'cftr-g542x':
      return comparison.mutatedDna === 'ATGCTGAGTTGAGGTCAACGA';
    case 'insulin-codon-opt':
      return (
        comparison.classification === 'silent' &&
        comparison.operation.type === 'substitute' &&
        comparison.operation.index === 5
      );
    case 'utr-start-scan':
      return comparison.classification === 'start-lost';
    case 'frameshift-lab':
      return comparison.classification === 'frameshift';
    default:
      return comparison.classification === scenario.targetClassification;
  }
}

export type MutationQuizClass = 'silent' | 'missense' | 'nonsense' | 'frameshift';

export interface MutationQuizChallenge {
  readonly id: string;
  readonly title: string;
  readonly dna: string;
  readonly operation: MutationOperation;
  readonly editDescription: string;
}

export const MUTATION_QUIZ_CHALLENGES: readonly MutationQuizChallenge[] = [
  {
    id: 'mq-1',
    title: 'Wobble-position substitution',
    dna: 'ATGGCCTAA',
    operation: { type: 'substitute', index: 5, newBase: 'T' },
    editDescription: 'Base #6 changed from C to T (codon 2: GCC → GCT)',
  },
  {
    id: 'mq-2',
    title: 'Human beta-globin (HBB) variant',
    dna: BETA_GLOBIN_START,
    operation: { type: 'substitute', index: 19, newBase: 'T' },
    editDescription: 'Base #20 changed from A to T (codon 7: GAG → GTG)',
  },
  {
    id: 'mq-3',
    title: 'Tryptophan codon point mutation',
    dna: 'ATGTGGAAATAA',
    operation: { type: 'substitute', index: 4, newBase: 'A' },
    editDescription: 'Base #5 changed from G to A (codon 2: TGG → TAG)',
  },
  {
    id: 'mq-4',
    title: 'Single-base insertion after ATG',
    dna: 'ATGAAACCCGGGTAA',
    operation: { type: 'insert', index: 3, newBase: 'A' },
    editDescription: 'Inserted 1 letter (A) immediately after base #3 (ATG)',
  },
  {
    id: 'mq-5',
    title: 'Single-base deletion inside gene',
    dna: 'ATGAAACCCGGGTAA',
    operation: { type: 'delete', index: 6 },
    editDescription: 'Deleted base #7 (first C of codon 3 CCC)',
  },
  {
    id: 'mq-6',
    title: 'Cystic Fibrosis-Style Premature Stop',
    dna: 'ATGCTGAGTGGAGGTCAACGA',
    operation: { type: 'substitute', index: 9, newBase: 'T' },
    editDescription:
      "CFTR LSGGQR signature (residues 548 to 553): base #10 changed from G to T (codon 4, Gly550: GGA → TGA), modeling the same GGA → TGA premature stop change as G542X",
  },
] as const;

const RANDOM_QUIZ_POOL: readonly MutationQuizChallenge[] = [
  ...MUTATION_QUIZ_CHALLENGES,
  {
    id: 'mq-r1',
    title: 'Insulin wobble edit',
    dna: 'ATGGCCCTGTGGATGCGCTAA',
    operation: { type: 'substitute', index: 5, newBase: 'G' },
    editDescription: 'Base #6 changed from C to G (codon 2: GCC → GCG)',
  },
  {
    id: 'mq-r2',
    title: 'BRAF V600E oncogene edit',
    dna: 'ATGGGTCTAGCTACAGTGAAATCTCGATGG',
    operation: { type: 'substitute', index: 16, newBase: 'A' },
    editDescription: 'Base #17 changed from T to A (codon 6: GTG → GAG)',
  },
  {
    id: 'mq-r3',
    title: 'Phenylalanine codon swap',
    dna: 'ATGTTTGGGTGA',
    operation: { type: 'substitute', index: 5, newBase: 'C' },
    editDescription: 'Base #6 changed from T to C (codon 2: TTT → TTC)',
  },
  {
    id: 'mq-r4',
    title: 'Glutamine to Stop edit',
    dna: 'ATGCAGAAATAA',
    operation: { type: 'substitute', index: 3, newBase: 'T' },
    editDescription: 'Base #4 changed from C to T (codon 2: CAG → TAG)',
  },
  {
    id: 'mq-r5',
    title: 'Glycine to Valine swap',
    dna: 'ATGTTTGGGTGA',
    operation: { type: 'substitute', index: 7, newBase: 'T' },
    editDescription: 'Base #8 changed from G to T (codon 3: GGG → GTG)',
  },
  {
    id: 'mq-r6',
    title: 'Single-base deletion in codon 2',
    dna: 'ATGGCCTTTGAGTAA',
    operation: { type: 'delete', index: 4 },
    editDescription: 'Deleted base #5 (middle C of codon 2 GCC)',
  },
] as const;

/**
 * Pick a random valid mutation quiz challenge distinct from `excludeId`.
 */
export function generateRandomMutationChallenge(
  excludeId?: string,
): MutationQuizChallenge {
  const candidates = RANDOM_QUIZ_POOL.filter((item) => item.id !== excludeId);
  const pool = candidates.length > 0 ? candidates : RANDOM_QUIZ_POOL;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return pick;
}

export type RestrictionEndType = '5-overhang' | '3-overhang' | 'blunt';

export interface RestrictionEnzyme {
  readonly id: string;
  readonly name: string;
  readonly organism: string;
  /** Recognition sequence on 5'->3' strand (A/C/G/T, plus N for any base) */
  readonly recognition: string;
  /** Formatted cut pattern on 5'->3' strand, e.g. G^AATTC */
  readonly cutNotation: string;
  /** 0-based cleavage offset on the top (5'->3') coding strand */
  readonly topCutIndex: number;
  /** 0-based cleavage offset on the bottom (3'->5') template strand */
  readonly bottomCutIndex: number;
  readonly endType: RestrictionEndType;
  readonly overhangLength: number;
  readonly clinicalNote?: string;
}

export interface RestrictionSiteMatch {
  readonly enzyme: RestrictionEnzyme;
  /** 0-based start index of the recognition site on the coding strand */
  readonly startIndex: number;
  /** 0-based exclusive end index of the recognition site */
  readonly endIndex: number;
  /** 1-based start position on the coding strand */
  readonly startPosition1Based: number;
  /** 0-based cleavage index on the top strand (bases [0..cutIndex-1] left, [cutIndex..len-1] right) */
  readonly topCutPosition: number;
  /** 0-based cleavage index on the bottom strand */
  readonly bottomCutPosition: number;
  /** Actual matched DNA letters from the strand (resolves N wildcards) */
  readonly matchedSequence: string;
}

export interface DigestFragment {
  readonly index: number;
  readonly startPosition1Based: number;
  readonly endPosition1Based: number;
  readonly lengthBp: number;
  readonly sequence: string;
  readonly leftEnzyme: string | null;
  readonly rightEnzyme: string | null;
}

export interface RestrictionRflpDiff {
  readonly lost: RestrictionSiteMatch[];
  readonly gained: RestrictionSiteMatch[];
}

export const RESTRICTION_DEMO_DNA = 'ATGGGATCCGAATTCAAGCTTGGCCATTAA';

/**
 * Curated panel of standard Type II restriction endonucleases taught in AP Biology
 * and college molecular biology (cloning cutters + Sickle Cell RFLP diagnostic enzymes).
 */
export const RESTRICTION_ENZYMES: readonly RestrictionEnzyme[] = Object.freeze([
  {
    id: 'ecori',
    name: 'EcoRI',
    organism: 'E. coli',
    recognition: 'GAATTC',
    cutNotation: 'G^AATTC',
    topCutIndex: 1,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 4,
  },
  {
    id: 'bamhi',
    name: 'BamHI',
    organism: 'Bacillus amyloliquefaciens',
    recognition: 'GGATCC',
    cutNotation: 'G^GATCC',
    topCutIndex: 1,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 4,
  },
  {
    id: 'hindiii',
    name: 'HindIII',
    organism: 'Haemophilus influenzae',
    recognition: 'AAGCTT',
    cutNotation: 'A^AGCTT',
    topCutIndex: 1,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 4,
  },
  {
    id: 'psti',
    name: 'PstI',
    organism: 'Providencia stuartii',
    recognition: 'CTGCAG',
    cutNotation: 'CTGCA^G',
    topCutIndex: 5,
    bottomCutIndex: 1,
    endType: '3-overhang',
    overhangLength: 4,
  },
  {
    id: 'ecorv',
    name: 'EcoRV',
    organism: 'E. coli',
    recognition: 'GATATC',
    cutNotation: 'GAT^ATC',
    topCutIndex: 3,
    bottomCutIndex: 3,
    endType: 'blunt',
    overhangLength: 0,
  },
  {
    id: 'smai',
    name: 'SmaI',
    organism: 'Serratia marcescens',
    recognition: 'CCCGGG',
    cutNotation: 'CCC^GGG',
    topCutIndex: 3,
    bottomCutIndex: 3,
    endType: 'blunt',
    overhangLength: 0,
  },
  {
    id: 'xbai',
    name: 'XbaI',
    organism: 'Xanthomonas badrii',
    recognition: 'TCTAGA',
    cutNotation: 'T^CTAGA',
    topCutIndex: 1,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 4,
  },
  {
    id: 'sali',
    name: 'SalI',
    organism: 'Streptomyces albus',
    recognition: 'GTCGAC',
    cutNotation: 'G^TCGAC',
    topCutIndex: 1,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 4,
  },
  {
    id: 'kpni',
    name: 'KpnI',
    organism: 'Klebsiella pneumoniae',
    recognition: 'GGTACC',
    cutNotation: 'GGTAC^C',
    topCutIndex: 5,
    bottomCutIndex: 1,
    endType: '3-overhang',
    overhangLength: 4,
  },
  {
    id: 'ncoi',
    name: 'NcoI',
    organism: 'Nocardia corallina',
    recognition: 'CCATGG',
    cutNotation: 'C^CATGG',
    topCutIndex: 1,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 4,
    clinicalNote:
      'Contains an embedded ATG start codon (C^CATGG), often used at translation starts in expression vectors.',
  },
  {
    id: 'mstii',
    name: 'MstII (Bsu36I)',
    organism: 'Microcoleus sp.',
    recognition: 'CCTNAGG',
    cutNotation: 'CC^TNAGG',
    topCutIndex: 2,
    bottomCutIndex: 5,
    endType: '5-overhang',
    overhangLength: 3,
    clinicalNote:
      'Classic RFLP diagnostic site in human HBB (CCTGAGG); the sickle cell GAG → GTG mutation destroys this cut site.',
  },
  {
    id: 'ddei',
    name: 'DdeI',
    organism: 'Desulfovibrio desulfuricans',
    recognition: 'CTNAG',
    cutNotation: 'C^TNAG',
    topCutIndex: 1,
    bottomCutIndex: 4,
    endType: '5-overhang',
    overhangLength: 3,
    clinicalNote:
      'Classic AP Bio / clinical RFLP enzyme: cuts normal beta-globin (CTGAG) but fails to cut sickle cell DNA (CTGTG).',
  },
  {
    id: 'haeiii',
    name: 'HaeIII',
    organism: 'Haemophilus aegyptius',
    recognition: 'GGCC',
    cutNotation: 'GG^CC',
    topCutIndex: 2,
    bottomCutIndex: 2,
    endType: 'blunt',
    overhangLength: 0,
  },
  {
    id: 'alui',
    name: 'AluI',
    organism: 'Arthrobacter luteus',
    recognition: 'AGCT',
    cutNotation: 'AG^CT',
    topCutIndex: 2,
    bottomCutIndex: 2,
    endType: 'blunt',
    overhangLength: 0,
  },
  {
    id: 'taqi',
    name: 'TaqI',
    organism: 'Thermus aquaticus',
    recognition: 'TCGA',
    cutNotation: 'T^CGA',
    topCutIndex: 1,
    bottomCutIndex: 3,
    endType: '5-overhang',
    overhangLength: 2,
  },
  {
    id: 'mboi',
    name: 'MboI',
    organism: 'Moraxella bovis',
    recognition: 'GATC',
    cutNotation: '^GATC',
    topCutIndex: 0,
    bottomCutIndex: 4,
    endType: '5-overhang',
    overhangLength: 4,
  },
]);

function matchesPatternAt(dna: string, start: number, pattern: string): boolean {
  if (start + pattern.length > dna.length) return false;
  for (let i = 0; i < pattern.length; i += 1) {
    const p = pattern[i];
    if (p === 'N') continue;
    if (dna[start + i] !== p) return false;
  }
  return true;
}

/**
 * Scan a cleaned 5'->3' DNA coding strand for all matching Type II restriction sites,
 * sorted by 5'->3' position (then longer recognition site first).
 */
export function findRestrictionSites(
  rawDna: string,
  enzymes: readonly RestrictionEnzyme[] = RESTRICTION_ENZYMES,
): RestrictionSiteMatch[] {
  const dna = rawDna.replace(/\s+/g, '').toUpperCase();
  const matches: RestrictionSiteMatch[] = [];

  for (const enzyme of enzymes) {
    const patLen = enzyme.recognition.length;
    if (patLen === 0 || dna.length < patLen) continue;
    for (let i = 0; i <= dna.length - patLen; i += 1) {
      if (matchesPatternAt(dna, i, enzyme.recognition)) {
        matches.push({
          enzyme,
          startIndex: i,
          endIndex: i + patLen,
          startPosition1Based: i + 1,
          topCutPosition: i + enzyme.topCutIndex,
          bottomCutPosition: i + enzyme.bottomCutIndex,
          matchedSequence: dna.slice(i, i + patLen),
        });
      }
    }
  }

  matches.sort((a, b) => {
    if (a.startIndex !== b.startIndex) return a.startIndex - b.startIndex;
    if (b.enzyme.recognition.length !== a.enzyme.recognition.length) {
      return b.enzyme.recognition.length - a.enzyme.recognition.length;
    }
    return a.enzyme.name.localeCompare(b.enzyme.name);
  });

  return matches;
}

/**
 * Compute linear DNA digest fragments (in base pairs) produced by cutting a DNA strand
 * at the top-strand cleavage coordinates of the given restriction site matches.
 */
export function simulateRestrictionDigest(
  rawDna: string,
  matches: readonly RestrictionSiteMatch[],
): DigestFragment[] {
  const dna = rawDna.replace(/\s+/g, '').toUpperCase();
  if (dna.length === 0) return [];

  // Deduplicate exact internal cleavage positions (ignore cuts at 0 or dna.length that produce 0-bp pieces)
  const cutMap = new Map<number, string>();
  for (const match of matches) {
    const pos = match.topCutPosition;
    if (pos > 0 && pos < dna.length) {
      const existing = cutMap.get(pos);
      cutMap.set(
        pos,
        existing ? `${existing}/${match.enzyme.name}` : match.enzyme.name,
      );
    }
  }

  const cutPositions = Array.from(cutMap.keys()).sort((a, b) => a - b);
  const boundaries = [0, ...cutPositions, dna.length];
  const fragments: DigestFragment[] = [];

  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    fragments.push({
      index: i + 1,
      startPosition1Based: start + 1,
      endPosition1Based: end,
      lengthBp: end - start,
      sequence: dna.slice(start, end),
      leftEnzyme: i > 0 ? (cutMap.get(start) ?? null) : null,
      rightEnzyme: i < boundaries.length - 2 ? (cutMap.get(end) ?? null) : null,
    });
  }

  return fragments;
}

/**
 * Compare restriction sites before and after a mutation to detect RFLP sites lost or gained.
 */
export function compareRestrictionSites(
  originalDna: string,
  mutatedDna: string,
): RestrictionRflpDiff {
  const origSites = findRestrictionSites(originalDna);
  const mutSites = findRestrictionSites(mutatedDna);

  const countByEnzyme = (sites: RestrictionSiteMatch[]) => {
    const map = new Map<string, RestrictionSiteMatch[]>();
    for (const s of sites) {
      const list = map.get(s.enzyme.id) ?? [];
      list.push(s);
      map.set(s.enzyme.id, list);
    }
    return map;
  };

  const origMap = countByEnzyme(origSites);
  const mutMap = countByEnzyme(mutSites);

  const lost: RestrictionSiteMatch[] = [];
  const gained: RestrictionSiteMatch[] = [];

  for (const [id, list] of origMap.entries()) {
    const mutList = mutMap.get(id) ?? [];
    if (list.length > mutList.length) {
      const remaining = [...mutList];
      for (const s of list) {
        const idx = remaining.findIndex(
          (m) => m.startIndex === s.startIndex && m.matchedSequence === s.matchedSequence,
        );
        if (idx >= 0) {
          remaining.splice(idx, 1);
        } else {
          lost.push(s);
        }
      }
    }
  }

  for (const [id, list] of mutMap.entries()) {
    const origList = origMap.get(id) ?? [];
    if (list.length > origList.length) {
      const remaining = [...origList];
      for (const s of list) {
        const idx = remaining.findIndex(
          (o) => o.startIndex === s.startIndex && o.matchedSequence === s.matchedSequence,
        );
        if (idx >= 0) {
          remaining.splice(idx, 1);
        } else {
          gained.push(s);
        }
      }
    }
  }

  return { lost, gained };
}


