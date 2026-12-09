import assert from 'node:assert/strict';
import {
  CODON_TABLE,
  compareMutation,
  formatProteinThree,
  translateDna,
  validateDnaStrand,
} from './biology.ts';

interface TestCase {
  name: string;
  run: () => void;
}

const tests: TestCase[] = [
  {
    name: 'Sanity: Standard genetic code has all 64 codons',
    run: () => {
      assert.equal(Object.keys(CODON_TABLE).length, 64);
    },
  },
  {
    name: 'Example 1: ATGGCCTAA -> mRNA AUG GCC UAA -> Met-Ala, then stop',
    run: () => {
      const res = translateDna('ATGGCCTAA');
      assert.equal(res.mrna, 'AUGGCCUAA');
      assert.deepEqual(
        res.codons.map((c) => c.codon),
        ['AUG', 'GCC', 'UAA'],
      );
      assert.equal(formatProteinThree(res), 'Met-Ala');
      assert.equal(res.reachedStopCodon, true);
      assert.equal(res.stopCodon?.codon, 'UAA');
    },
  },
  {
    name: 'Example 2: ATGTTTGGGTGA -> AUG UUU GGG UGA -> Met-Phe-Gly, then stop',
    run: () => {
      const res = translateDna('ATGTTTGGGTGA');
      assert.equal(res.mrna, 'AUGUUUGGGUGA');
      assert.deepEqual(
        res.codons.map((c) => c.codon),
        ['AUG', 'UUU', 'GGG', 'UGA'],
      );
      assert.equal(formatProteinThree(res), 'Met-Phe-Gly');
      assert.equal(res.reachedStopCodon, true);
      assert.equal(res.stopCodon?.codon, 'UGA');
    },
  },
  {
    name: 'Example 3: Human beta-globin GAG -> GTG -> Glu becomes Val (missense, sickle cell E6V note)',
    run: () => {
      const dna = 'ATGGTGCATCTGACTCCTGAGGAGAAG';
      const base = translateDna(dna);
      assert.equal(
        formatProteinThree(base),
        'Met-Val-His-Leu-Thr-Pro-Glu-Glu-Lys',
      );
      // Codon 7 is GAG at indices 18, 19, 20; change A (index 19) to T -> GTG
      const cmp = compareMutation(dna, {
        type: 'substitute',
        index: 19,
        newBase: 'T',
      });
      assert.equal(
        formatProteinThree(cmp.mutated),
        'Met-Val-His-Leu-Thr-Pro-Val-Glu-Lys',
      );
      assert.equal(cmp.classification, 'missense');
      assert.ok(cmp.sickleCellNote && cmp.sickleCellNote.includes('E6V'));
    },
  },
  {
    name: 'Example 4: ATGGCCTAA, change GCC to GCT -> still Met-Ala, then stop: silent',
    run: () => {
      const cmp = compareMutation('ATGGCCTAA', {
        type: 'substitute',
        index: 5,
        newBase: 'T',
      });
      assert.equal(cmp.mutatedDna, 'ATGGCTTAA');
      assert.equal(formatProteinThree(cmp.mutated), 'Met-Ala');
      assert.equal(cmp.mutated.reachedStopCodon, true);
      assert.equal(cmp.classification, 'silent');
    },
  },
  {
    name: 'Example 5: ATGTGGAAATAA, change TGG to TAG -> Met, then stop: nonsense',
    run: () => {
      const orig = translateDna('ATGTGGAAATAA');
      assert.equal(formatProteinThree(orig), 'Met-Trp-Lys');
      assert.equal(orig.reachedStopCodon, true);

      const cmp = compareMutation('ATGTGGAAATAA', {
        type: 'substitute',
        index: 4,
        newBase: 'A',
      });
      assert.equal(cmp.mutatedDna, 'ATGTAGAAATAA');
      assert.equal(formatProteinThree(cmp.mutated), 'Met');
      assert.equal(cmp.mutated.reachedStopCodon, true);
      assert.equal(cmp.mutated.stopCodon?.codon, 'UAG');
      assert.equal(cmp.classification, 'nonsense');
    },
  },
  {
    name: 'Example 6: ATGAAACCCGGGTAA, insert A after ATG -> Met-Lys-Thr-Arg-Val + A, no stop: frameshift',
    run: () => {
      const orig = translateDna('ATGAAACCCGGGTAA');
      assert.equal(formatProteinThree(orig), 'Met-Lys-Pro-Gly');
      assert.equal(orig.reachedStopCodon, true);

      const cmp = compareMutation('ATGAAACCCGGGTAA', {
        type: 'insert',
        index: 3,
        newBase: 'A',
      });
      assert.deepEqual(
        cmp.mutated.codons.map((c) => c.codon),
        ['AUG', 'AAA', 'ACC', 'CGG', 'GUA'],
      );
      assert.equal(cmp.mutated.leftoverBases, 'A');
      assert.equal(formatProteinThree(cmp.mutated), 'Met-Lys-Thr-Arg-Val');
      assert.equal(cmp.mutated.reachedStopCodon, false);
      assert.equal(cmp.classification, 'frameshift');
    },
  },
  {
    name: 'Example 7: ATGAAACCCGGGTAA, delete first C of CCC -> Met-Lys-Pro-Gly + AA, no stop: frameshift',
    run: () => {
      const cmp = compareMutation('ATGAAACCCGGGTAA', {
        type: 'delete',
        index: 6,
      });
      assert.deepEqual(
        cmp.mutated.codons.map((c) => c.codon),
        ['AUG', 'AAA', 'CCG', 'GGU'],
      );
      assert.equal(cmp.mutated.leftoverBases, 'AA');
      assert.equal(formatProteinThree(cmp.mutated), 'Met-Lys-Pro-Gly');
      assert.equal(cmp.mutated.reachedStopCodon, false);
      assert.equal(cmp.classification, 'frameshift');
    },
  },
  {
    name: 'Example 8: GCCTTTAAA -> "No start codon (ATG) found."',
    run: () => {
      const res = translateDna('GCCTTTAAA');
      assert.equal(res.hasStartCodon, false);
      assert.equal(res.statusMessage, 'No start codon (ATG) found.');
    },
  },
  {
    name: 'Example 9: CCATGGGCTAG -> starts at position 3: AUG GGC UAG -> Met-Gly, then stop',
    run: () => {
      const res = translateDna('CCATGGGCTAG');
      assert.equal(res.startPosition1Based, 3);
      assert.deepEqual(
        res.codons.map((c) => c.codon),
        ['AUG', 'GGC', 'UAG'],
      );
      assert.equal(formatProteinThree(res), 'Met-Gly');
      assert.equal(res.reachedStopCodon, true);
      assert.equal(res.stopCodon?.codon, 'UAG');
    },
  },
  {
    name: 'Example 10: ATGXZ -> friendly error "Only A, C, G and T are allowed." (plus lowercase & spaces accepted)',
    run: () => {
      const invalid = validateDnaStrand('ATGXZ');
      assert.equal(invalid.valid, false);
      assert.equal(invalid.error, 'Only A, C, G and T are allowed.');

      const validLowerSpaces = validateDnaStrand('  atg gcc taa  ');
      assert.equal(validLowerSpaces.valid, true);
      assert.equal(validLowerSpaces.cleaned, 'ATGGCCTAA');
    },
  },
];

let passed = 0;
for (const t of tests) {
  try {
    t.run();
    passed += 1;
    console.log(`PASS  ${t.name}`);
  } catch (err) {
    console.error(`FAIL  ${t.name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log(`\n${passed}/${tests.length} tests passed.`);
