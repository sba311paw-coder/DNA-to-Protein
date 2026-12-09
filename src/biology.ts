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

const TEMPLATE_COMPLEMENT: Record<DnaBase, DnaBase> = {
  A: 'T',
  T: 'A',
  C: 'G',
  G: 'C',
};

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
    return {
      originalDna,
      mutatedDna,
      operation,
      original,
      mutated,
      classification: 'silent',
      label: 'Silent',
      summary:
        'The DNA letter changed, but the new codon still codes for the exact same amino acid.',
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
  if (
    original.reachedStopCodon &&
    !mutated.reachedStopCodon &&
    mutated.aminoAcids.length > original.aminoAcids.length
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
