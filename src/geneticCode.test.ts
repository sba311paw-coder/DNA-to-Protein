import assert from 'node:assert/strict';
import { CODON_TABLE, transcribeDna, translateDna } from './biology.ts';

/**
 * Must-not-break check: DNA to mRNA transcription and the codon table
 * must match the standard genetic code (NCBI translation table 1).
 * The reference below is written out independently of src/biology.ts.
 */
const BASES = 'UCAG';
const NCBI_TABLE_1 = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
const THREE: Record<string, string> = {
  F: 'Phe', L: 'Leu', S: 'Ser', Y: 'Tyr', C: 'Cys', W: 'Trp', P: 'Pro', H: 'His', Q: 'Gln',
  R: 'Arg', I: 'Ile', M: 'Met', T: 'Thr', N: 'Asn', K: 'Lys', V: 'Val', A: 'Ala', D: 'Asp',
  E: 'Glu', G: 'Gly', '*': 'Stop',
};

let failures = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log('PASS ' + name);
  } catch (e) {
    failures += 1;
    console.log('FAIL ' + name + ': ' + (e as Error).message.split('\n')[0]);
  }
}

check('all 64 codons match the standard genetic code', () => {
  let i = 0;
  for (const a of BASES) for (const b of BASES) for (const c of BASES) {
    const codon = a + b + c;
    const expected = NCBI_TABLE_1[i++];
    const entry = CODON_TABLE[codon];
    assert.ok(entry, 'missing codon ' + codon);
    assert.equal(entry.one, expected, codon + ' one-letter');
    assert.equal(entry.three, THREE[expected], codon + ' three-letter');
    assert.equal(entry.isStop, expected === '*', codon + ' stop flag');
  }
  assert.equal(Object.keys(CODON_TABLE).length, 64);
});

check('DNA to mRNA: only T becomes U, length and order kept', () => {
  assert.equal(transcribeDna('ATGCTTAGC'), 'AUGCUUAGC');
  assert.equal(transcribeDna('TTTT'), 'UUUU');
  assert.equal(transcribeDna('ACG'), 'ACG');
  assert.equal(transcribeDna('ATGGTGCATCTGACTCCTGAGGAGAAG'), 'AUGGUGCAUCUGACUCCUGAGGAGAAG');
});

check('end to end: every codon translates through the real pipeline', () => {
  let i = 0;
  for (const a of BASES) for (const b of BASES) for (const c of BASES) {
    const expected = NCBI_TABLE_1[i++];
    if (expected === '*') continue;
    const dna = ('ATG' + a + b + c + 'TAA').replace(/U/g, 'T');
    const res = translateDna(dna);
    assert.equal(res.aminoAcids[1]?.entry.one, expected, a + b + c);
  }
});

if (failures > 0) {
  console.log(failures + ' check(s) failed');
  process.exit(1);
}
console.log('genetic code checks passed');
