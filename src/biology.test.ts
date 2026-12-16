import assert from 'node:assert/strict';
import {
  AMINO_ACID_PKA_TABLE,
  BETA_GLOBIN_START,
  CODON_TABLE,
  MAX_DNA_LENGTH,
  MUTATION_QUIZ_CHALLENGES,
  PRACTICE_SCENARIOS,
  READY_EXAMPLES,
  RESTRICTION_DEMO_DNA,
  SICKLE_CELL_MUTATED,
  calculateGcContent,
  calculateProteinProperties,
  calculatePurinePyrimidineStats,
  compareMutation,
  compareRestrictionSites,
  findRestrictionSites,
  formatProteinThree,
  generateRandomMutationChallenge,
  getBasePairHydrogenBonds,
  getRnaAnticodon,
  isSickleCellMutation,
  limitDnaInput,
  matchesCodonFilter,
  simulateRestrictionDigest,
  translateDna,
  validateDnaStrand,
} from './biology.ts';
import {
  MOLECULAR_STRUCTURES,
  MUTATION_COMPARISON_PAIRS,
  STRUCTURE_STAGES,
  buildAlphaFoldApiUrl,
  buildMolstarEmbedUrl,
  buildOfflineBdnaPdb,
  buildOfflineFallbackPdbForStructure,
  buildOfflinePeptidePdb,
  buildOfflineTrnaPdb,
  buildRcsbDownloadUrl,
  getRecommendedStructureId,
  getStructureById,
  mapLabCodonToStructureResidue,
  normalizeExternalStructureId,
} from './molecularStructures.ts';
import {
  TRNA_PHE_1EHZ_DOT_BRACKET,
  TRNA_PHE_1EHZ_SEQUENCE,
  computeRna2DLayout,
  foldRnaSecondaryStructure,
  parseDotBracketStructure,
} from './rnaFolding.ts';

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
  {
    name: 'Expanded GC meter & translation properties: duplex H-bonds, Tm, group breakdown, and net charge at pH 7.4',
    run: () => {
      const gc = calculateGcContent('ATGGCCTAA');
      // 4 GC * 3 + 5 AT * 2 = 22 H-bonds; Wallace Tm = 2*5 + 4*4 = 26 °C
      assert.equal(gc.totalHydrogenBonds, 22);
      assert.equal(gc.estimatedTmC, 26);

      const betaGlobin = translateDna('ATGGTGCATCTGACTCCTGAGGAGAAG');
      const props = calculateProteinProperties(betaGlobin.aminoAcids);
      assert.ok(props !== null);
      assert.equal(props.residueCount, 9);
      // Met(np), Val(np), His(basic), Leu(np), Thr(polar), Pro(np), Glu(acidic), Glu(acidic), Lys(basic)
      assert.deepEqual(props.groupCounts, {
        nonpolar: 4,
        polar: 1,
        acidic: 2,
        basic: 2,
      });
      assert.equal(props.chargedCount, 4);
      assert.ok(Math.abs(props.hydrophobicPercent - (4 / 9) * 100) < 0.001);
      // At pH 7.4, 2 Glu (-2) + 1 Lys (+1) + ~0.11 His + termini (~-0.06) -> slightly negative
      assert.ok(props.netChargeAtPh74 < 0 && props.netChargeAtPh74 > -2);
    },
  },
  {
    name: 'Restriction sites & virtual digest: detects MstII/DdeI sickle cell RFLP loss and MCS cloning cutters',
    run: () => {
      const hbbSites = findRestrictionSites(BETA_GLOBIN_START);
      const hbbNames = hbbSites.map((s) => s.enzyme.id);
      assert.ok(hbbNames.includes('mstii'));
      assert.ok(hbbNames.includes('ddei'));

      // Sickle cell E6V (GAG -> GTG) abolishes both MstII and DdeI sites
      const rflp = compareRestrictionSites(BETA_GLOBIN_START, SICKLE_CELL_MUTATED);
      const lostIds = rflp.lost.map((s) => s.enzyme.id);
      assert.ok(lostIds.includes('mstii'));
      assert.ok(lostIds.includes('ddei'));
      assert.equal(rflp.gained.length, 0);

      // Short starter gene ATGGCCTAA has HaeIII (GG^CC) at index 2 -> cut at 4 -> 4 bp + 5 bp
      const shortSites = findRestrictionSites('ATGGCCTAA');
      assert.equal(shortSites.length, 1);
      assert.equal(shortSites[0].enzyme.name, 'HaeIII');
      const shortFrags = simulateRestrictionDigest('ATGGCCTAA', shortSites);
      assert.deepEqual(
        shortFrags.map((f) => f.lengthBp),
        [4, 5],
      );

      // Cloning site demo contains BamHI, EcoRI, HindIII, HaeIII, and MboI
      const demoSites = findRestrictionSites(RESTRICTION_DEMO_DNA);
      const demoIds = new Set(demoSites.map((s) => s.enzyme.id));
      assert.ok(demoIds.has('bamhi'));
      assert.ok(demoIds.has('ecori'));
      assert.ok(demoIds.has('hindiii'));
      assert.ok(demoIds.has('haeiii'));
      const demoFrags = simulateRestrictionDigest(RESTRICTION_DEMO_DNA, demoSites);
      const sumBp = demoFrags.reduce((acc, f) => acc + f.lengthBp, 0);
      assert.equal(sumBp, RESTRICTION_DEMO_DNA.length);
    },
  },
  {
    name: 'Real molecular structures: 4-stage PDB catalog, scenario mapping, codon-to-residue sync, and ID validation',
    run: () => {
      // Every stage has at least one curated experimental structure with checkpoints
      for (const stage of STRUCTURE_STAGES) {
        const items = MOLECULAR_STRUCTURES.filter((s) => s.stage === stage.id);
        assert.ok(items.length >= 1, `Expected structures for stage ${stage.id}`);
        for (const item of items) {
          assert.ok(item.checkpoints.length >= 1);
        }
      }

      // Scenario & mutation-aware recommendations
      assert.equal(getRecommendedStructureId('sickle-cell-hbb', false), 'hbb-normal-2hhb');
      assert.equal(getRecommendedStructureId('sickle-cell-hbb', true), 'hbb-sickle-2hbs');
      assert.equal(getRecommendedStructureId('braf-v600e', false), 'braf-4mne');
      assert.equal(getRecommendedStructureId('cftr-g542x', false), 'cftr-5uak');
      assert.equal(getRecommendedStructureId('insulin-codon-opt', false), 'insulin-4ins');

      // 1D <-> 3D codon-to-residue mappings
      const hbb = getStructureById('hbb-normal-2hhb')!;
      assert.deepEqual(mapLabCodonToStructureResidue(hbb, 7), { chain: 'B', resi: 6 });
      assert.equal(mapLabCodonToStructureResidue(hbb, 1), null); // initiator Met cleaved

      const braf = getStructureById('braf-4mne')!;
      assert.deepEqual(mapLabCodonToStructureResidue(braf, 6), { chain: 'B', resi: 600 });

      const cftr = getStructureById('cftr-5uak')!;
      assert.deepEqual(mapLabCodonToStructureResidue(cftr, 4), { chain: 'A', resi: 550 });

      // PDB & UniProt ID validation + URL builders
      assert.deepEqual(normalizeExternalStructureId('rcsb', ' 1gfl '), { valid: true, id: '1GFL' });
      assert.equal(normalizeExternalStructureId('rcsb', '0ABC').valid, false);
      assert.equal(normalizeExternalStructureId('rcsb', 'TOOLONG').valid, false);
      assert.deepEqual(normalizeExternalStructureId('alphafold', 'p68871'), {
        valid: true,
        id: 'P68871',
      });
      assert.equal(normalizeExternalStructureId('alphafold', 'P1').valid, false);
      assert.equal(
        buildRcsbDownloadUrl('2hhb', 'pdb'),
        'https://files.rcsb.org/download/2HHB.pdb',
      );
      assert.equal(
        buildAlphaFoldApiUrl('p68871'),
        'https://alphafold.ebi.ac.uk/api/prediction/P68871',
      );
    },
  },
  {
    name: '2D RNA folding, offline atomic B-DNA/peptide PDB builders, Mol* embed, and side-by-side mutant pairs',
    run: () => {
      // Hairpin sequence GGGAAACCC forms clean stem-loop
      const hairpin = foldRnaSecondaryStructure('GGGAAACCC');
      assert.equal(hairpin.pairs.length, 3);
      assert.equal(hairpin.gcPairCount, 3);
      assert.equal(hairpin.dotBracket, '(((...)))');
      const hairpinNodes = computeRna2DLayout(hairpin);
      assert.equal(hairpinNodes.length, 9);
      assert.ok(hairpinNodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));

      // Canonical 76-nt Yeast tRNA(Phe) 1EHZ cloverleaf
      const trna = parseDotBracketStructure(
        TRNA_PHE_1EHZ_SEQUENCE,
        TRNA_PHE_1EHZ_DOT_BRACKET,
      );
      assert.equal(trna.sequence.length, 76);
      assert.equal(trna.pairs.length, 21);
      const trnaNodes = computeRna2DLayout(trna);
      assert.equal(trnaNodes.length, 76);

      // Offline atomic B-DNA double-helix PDB generator (with CONECT bonds & 1BNA-style Strand B numbering)
      const bdnaPdb = buildOfflineBdnaPdb('ATGGCCTAA');
      assert.ok(bdnaPdb.includes('ATOM'));
      assert.ok(bdnaPdb.includes('CONECT'));
      assert.ok(bdnaPdb.includes(' DA A   1'));
      assert.ok(bdnaPdb.includes(' DT B  18'));

      // Offline atomic alpha-helix & beta-strand peptide PDB builders (with CONECT bonds & chain/offset)
      const alphaPdb = buildOfflinePeptidePdb('MVHLTPEEK', 'alpha');
      assert.ok(alphaPdb.includes('HELIX'));
      assert.ok(alphaPdb.includes('CONECT'));
      assert.ok(alphaPdb.includes(' MET A   1'));
      assert.ok(alphaPdb.includes(' GLU A   7'));

      const betaPdb = buildOfflinePeptidePdb('MVHLTPEEK', 'beta');
      assert.ok(betaPdb.includes('SHEET'));
      assert.ok(betaPdb.includes('CONECT'));

      // Offline 76-nt L-shaped tRNA builder
      const trnaPdb = buildOfflineTrnaPdb();
      assert.ok(trnaPdb.includes('ATOM'));
      assert.ok(trnaPdb.includes('CONECT'));
      assert.ok(trnaPdb.includes(' A  34'));

      // Every curated structure has a valid, connected offline 3D fallback model
      for (const entry of MOLECULAR_STRUCTURES) {
        const fallback = buildOfflineFallbackPdbForStructure(entry);
        assert.ok(fallback.data.includes('ATOM'), `Missing ATOM records for ${entry.id}`);
        assert.ok(fallback.data.includes('CONECT'), `Missing CONECT records for ${entry.id}`);
        assert.ok(fallback.notice.length > 10, `Missing offline notice for ${entry.id}`);
      }

      // Mol* BinaryCIF embed & Human 80S Ribosome + BRAF V600E side-by-side pairs
      assert.equal(
        buildMolstarEmbedUrl('6qzp'),
        'https://molstar.org/viewer/?pdb=6QZP&hide-controls=1',
      );
      assert.ok(getStructureById('ribosome-80s-6qzp') !== undefined);
      assert.ok(getStructureById('braf-v600e-3og7') !== undefined);
      for (const pair of MUTATION_COMPARISON_PAIRS) {
        assert.ok(getStructureById(pair.normalId) !== undefined);
        assert.ok(getStructureById(pair.mutantId) !== undefined);
      }
    },
  },
  {
    name: 'F1: editing ATG to ACG at the start of the insulin example is start-lost, not nonsense',
    run: () => {
      const insulin = PRACTICE_SCENARIOS.find((s) => s.id === 'insulin-codon-opt')!;
      const cmp = compareMutation(insulin.dna, { type: 'substitute', index: 1, newBase: 'C' });
      assert.equal(cmp.classification, 'start-lost');
      assert.equal(cmp.label, 'Start codon lost');
      const braf = PRACTICE_SCENARIOS.find((s) => s.id === 'braf-v600e')!;
      const cmpBraf = compareMutation(braf.dna, { type: 'substitute', index: 1, newBase: 'C' });
      assert.equal(cmpBraf.classification, 'start-lost');
    },
  },
  {
    name: 'F3: deleting a base of the start ATG is start-lost, not frameshift',
    run: () => {
      for (const dna of ['ATGGCCTAA', 'ATGTGGAAATAA']) {
        const cmp = compareMutation(dna, { type: 'delete', index: 0 });
        assert.equal(cmp.classification, 'start-lost', dna);
      }
    },
  },
  {
    name: 'F2: stop codon turned into an amino acid uses stop-loss wording even if a later stop is reached',
    run: () => {
      // TAA -> TAC (Tyr); translation then continues to the later TGA
      const cmp = compareMutation('ATGAAATAAGGGTGA', { type: 'substitute', index: 8, newBase: 'C' });
      assert.equal(cmp.mutated.reachedStopCodon, true);
      assert.ok(
        cmp.summary.includes('The stop codon changed into an amino acid'),
        cmp.summary,
      );
      assert.ok(!cmp.summary.includes('changed from an amino acid'), cmp.summary);
    },
  },
  {
    name: 'F4: DNA input is capped at MAX_DNA_LENGTH bases and every shipped example fits',
    run: () => {
      assert.equal(MAX_DNA_LENGTH, 10000);
      const long = 'ACGT'.repeat(3000);
      const cut = limitDnaInput(long);
      assert.equal(cut.truncated, true);
      assert.equal(cut.text.length, MAX_DNA_LENGTH);
      const spaced = limitDnaInput('AT GC '.repeat(3000));
      assert.equal(spaced.text.replace(/\s+/g, '').length, MAX_DNA_LENGTH);
      assert.deepEqual(limitDnaInput('ATGGCCTAA'), { text: 'ATGGCCTAA', truncated: false });
      const shipped = [
        ...READY_EXAMPLES.map((e) => e.dna),
        ...PRACTICE_SCENARIOS.map((s) => s.dna),
        ...MUTATION_QUIZ_CHALLENGES.map((c) => c.dna),
        BETA_GLOBIN_START,
        RESTRICTION_DEMO_DNA,
      ];
      for (const dna of shipped) {
        assert.equal(limitDnaInput(dna).truncated, false, dna);
      }
    },
  },
  {
    name: 'F6: sickle-cell alert is based on sickleCellNote, not on the summary text',
    run: () => {
      const sickle = compareMutation(BETA_GLOBIN_START, { type: 'substitute', index: 19, newBase: 'T' });
      assert.equal(isSickleCellMutation(sickle), true);
      const other = compareMutation(BETA_GLOBIN_START, { type: 'substitute', index: 3, newBase: 'A' });
      assert.equal(isSickleCellMutation(other), false);
      assert.equal(isSickleCellMutation(null), false);
    },
  },
  {
    name: 'Substitution before the start codon is silent, outside the coding region',
    run: () => {
      const cmp = compareMutation('CCATGGGCTAG', {
        type: 'substitute',
        index: 0,
        newBase: 'A',
      });
      assert.equal(cmp.mutatedDna, 'ACATGGGCTAG');
      assert.equal(formatProteinThree(cmp.mutated), 'Met-Gly');
      assert.equal(cmp.classification, 'silent');
      assert.equal(
        cmp.summary,
        'This edit fell outside the translated coding region, so the protein chain stayed the same.',
      );
    },
  },
  {
    name: 'Substitution after the stop codon is silent, outside the coding region',
    run: () => {
      const cmp = compareMutation('ATGGCCTAAC', {
        type: 'substitute',
        index: 9,
        newBase: 'G',
      });
      assert.equal(cmp.mutatedDna, 'ATGGCCTAAG');
      assert.equal(formatProteinThree(cmp.mutated), 'Met-Ala');
      assert.equal(cmp.classification, 'silent');
      assert.equal(
        cmp.summary,
        'This edit fell outside the translated coding region, so the protein chain stayed the same.',
      );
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
