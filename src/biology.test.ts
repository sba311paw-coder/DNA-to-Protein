import assert from 'node:assert/strict';
import {
  AMINO_ACID_PKA_TABLE,
  CODON_TABLE,
  MUTATION_QUIZ_CHALLENGES,
  calculateGcContent,
  calculatePurinePyrimidineStats,
  compareMutation,
  formatProteinThree,
  generateRandomMutationChallenge,
  getBasePairHydrogenBonds,
  getRnaAnticodon,
  matchesCodonFilter,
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
  {
    name: 'GC content: calculates exact G/C counts, percentages, and stability label',
    run: () => {
      const shortStats = calculateGcContent('ATGGCCTAA');
      assert.equal(shortStats.gcCount, 4);
      assert.equal(shortStats.atCount, 5);
      assert.equal(shortStats.totalBases, 9);
      assert.ok(Math.abs(shortStats.gcPercent - (4 / 9) * 100) < 0.001);
      assert.equal(shortStats.stabilityLabel, 'Balanced GC');

      const highGc = calculateGcContent('GGCCGGCC');
      assert.equal(highGc.gcPercent, 100);
      assert.equal(highGc.stabilityLabel, 'High GC');

      const lowGc = calculateGcContent('AATTTAAA');
      assert.equal(lowGc.gcPercent, 0);
      assert.equal(lowGc.stabilityLabel, 'Low GC');
    },
  },
  {
    name: 'tRNA anticodon & H-bonds: pairs A<->U (2 H-bonds) and G<->C (3 H-bonds)',
    run: () => {
      assert.equal(getRnaAnticodon('AUG'), 'UAC');
      assert.equal(getRnaAnticodon('GCC'), 'CGG');
      assert.equal(getBasePairHydrogenBonds('A', 'U'), 2);
      assert.equal(getBasePairHydrogenBonds('U', 'A'), 2);
      assert.equal(getBasePairHydrogenBonds('G', 'C'), 3);
      assert.equal(getBasePairHydrogenBonds('C', 'G'), 3);
      assert.equal(getBasePairHydrogenBonds('A', 'G'), 0);
    },
  },
  {
    name: 'Codon search & filter: matches 1-letter, 3-letter, full name, RNA/DNA codon, and group',
    run: () => {
      assert.equal(matchesCodonFilter(CODON_TABLE.GAG, 'E', 'all'), true);
      assert.equal(matchesCodonFilter(CODON_TABLE.AUG, 'E', 'all'), false);
      assert.equal(matchesCodonFilter(CODON_TABLE.GUG, 'GTG', 'all'), true);
      assert.equal(matchesCodonFilter(CODON_TABLE.GAG, 'glutamic', 'acidic'), true);
      assert.equal(matchesCodonFilter(CODON_TABLE.GAG, 'glutamic', 'basic'), false);
      assert.equal(matchesCodonFilter(CODON_TABLE.UAA, '*', 'stop'), true);
    },
  },
  {
    name: 'Purines vs. Pyrimidines & Amino Acid pKa table: accurate counts and all 20 amino acids',
    run: () => {
      const stats = calculatePurinePyrimidineStats('ATGGCCTAA');
      // A: 3, G: 2 -> 5 purines; C: 2, T: 2 -> 4 pyrimidines
      assert.equal(stats.purineCount, 5);
      assert.equal(stats.pyrimidineCount, 4);
      assert.equal(stats.aCount, 3);
      assert.equal(stats.gCount, 2);
      assert.equal(stats.cCount, 2);
      assert.equal(stats.tCount, 2);
      assert.equal(stats.purineWindowProfile.length, 9);
      assert.ok(Math.abs(stats.purinePercent - (5 / 9) * 100) < 0.001);

      assert.equal(AMINO_ACID_PKA_TABLE.length, 20);
      const ionizable = AMINO_ACID_PKA_TABLE.filter((e) => e.pkaR !== null);
      assert.equal(ionizable.length, 7);
    },
  },
  {
    name: 'Mutation Diagnosis Quiz: all curated & random cases produce valid mutation classes covering all 4 types',
    run: () => {
      const validClasses = new Set([
        'silent',
        'missense',
        'nonsense',
        'frameshift',
      ]);
      const seenClasses = new Set<string>();

      for (const challenge of MUTATION_QUIZ_CHALLENGES) {
        const cmp = compareMutation(challenge.dna, challenge.operation);
        assert.ok(
          validClasses.has(cmp.classification),
          `Unexpected class ${cmp.classification} for ${challenge.id}`,
        );
        seenClasses.add(cmp.classification);
      }

      assert.equal(seenClasses.size, 4);

      for (let i = 0; i < 12; i += 1) {
        const rnd = generateRandomMutationChallenge('mq-1');
        assert.notEqual(rnd.id, 'mq-1');
        const cmp = compareMutation(rnd.dna, rnd.operation);
        assert.ok(validClasses.has(cmp.classification));
      }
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
