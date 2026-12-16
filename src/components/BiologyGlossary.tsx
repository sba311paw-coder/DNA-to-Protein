import { useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Search, X } from 'lucide-react';

export type GlossaryCategory =
  | 'all'
  | 'dna'
  | 'rna'
  | 'protein'
  | 'mutations';

interface GlossaryEntry {
  id: string;
  term: string;
  category: Exclude<GlossaryCategory, 'all'>;
  categoryLabel: string;
  definition: string;
  analogy: string;
  sectionId: 'input' | 'transcribe' | 'translate' | 'mutate' | 'structures';
  sectionLabel: string;
}

const GLOSSARY_CATEGORIES: readonly { id: GlossaryCategory; label: string }[] = [
  { id: 'all', label: 'All (20)' },
  { id: 'dna', label: 'DNA & Cutting' },
  { id: 'rna', label: 'RNA & Folding' },
  { id: 'protein', label: 'Proteins & Chemistry' },
  { id: 'mutations', label: 'Mutations & 3D' },
] as const;

const GLOSSARY_ENTRIES: readonly GlossaryEntry[] = [
  {
    id: 'coding-vs-template',
    term: 'Coding Strand vs. Template Strand',
    category: 'dna',
    categoryLabel: 'DNA & Cutting',
    definition:
      'DNA has two opposite strands. RNA polymerase reads the 3′→5′ template strand to build mRNA, which ends up matching the 5′→3′ coding strand (with U in place of T).',
    analogy:
      'Think of the template strand as a rubber stamp and the mRNA as the stamped print—which matches the original coding strand.',
    sectionId: 'input',
    sectionLabel: 'Step 1: DNA Input',
  },
  {
    id: 'directionality',
    term: '5′ to 3′ Directionality',
    category: 'dna',
    categoryLabel: 'DNA & Cutting',
    definition:
      'Every DNA and RNA strand has a chemical direction from its 5-prime (phosphate) end to its 3-prime (hydroxyl) end. Enzymes always build new strands 5′→3′.',
    analogy:
      'Like reading English from left to right—reading the same letters backwards gives a completely different message.',
    sectionId: 'input',
    sectionLabel: 'Step 1: DNA Input',
  },
  {
    id: 'purines-pyrimidines',
    term: 'Purines (A, G) vs. Pyrimidines (C, T, U)',
    category: 'dna',
    categoryLabel: 'DNA & Cutting',
    definition:
      'Purines (Adenine, Guanine) have two carbon-nitrogen rings; pyrimidines (Cytosine, Thymine, Uracil) have one ring. Pairing one large purine with one small pyrimidine keeps the DNA helix width even.',
    analogy:
      'Like pairing a wide puzzle piece with a narrow one on every rung so the ladder never bulges or pinches.',
    sectionId: 'input',
    sectionLabel: 'Step 1: DNA Input',
  },
  {
    id: 'gc-content',
    term: 'GC Content & Melting Temperature (Tm)',
    category: 'dna',
    categoryLabel: 'DNA & Cutting',
    definition:
      'The percentage of bases in a DNA strand that are G or C. Because G–C pairs share 3 hydrogen bonds (vs. 2 for A–T), GC-rich DNA needs more heat to separate.',
    analogy:
      'Like a zipper with triple-locked teeth—higher GC content holds the two DNA strands together more tightly.',
    sectionId: 'input',
    sectionLabel: 'Step 1: DNA Input',
  },
  {
    id: 'restriction-enzyme',
    term: 'Restriction Enzyme & Sticky Ends',
    category: 'dna',
    categoryLabel: 'DNA & Cutting',
    definition:
      'Bacterial proteins like EcoRI recognize short palindromic DNA sequences (e.g. GAATTC) and cut both strands, often leaving short single-stranded overhangs called sticky ends.',
    analogy:
      'Molecular scissors that only cut at one exact keyword—used in labs to splice genes together or detect mutations.',
    sectionId: 'input',
    sectionLabel: 'Step 1: Restriction Sites',
  },
  {
    id: 'transcription',
    term: 'Transcription & RNA Polymerase',
    category: 'rna',
    categoryLabel: 'RNA & Folding',
    definition:
      'The process of copying a gene from DNA into a single-stranded messenger RNA (mRNA) molecule inside the nucleus, carried out by the enzyme RNA polymerase.',
    analogy:
      'Hand-copying one recipe from a locked reference book in the library so you can carry the copy into the kitchen.',
    sectionId: 'transcribe',
    sectionLabel: 'Step 2: Transcription',
  },
  {
    id: 'mrna-hairpin',
    term: 'RNA Secondary Structure (Hairpins & Loops)',
    category: 'rna',
    categoryLabel: 'RNA & Folding',
    definition:
      'Because RNA is single-stranded, complementary regions on the same strand fold back and pair (G–C, A–U, and G–U wobble), creating stems, hairpins, and exposed loops.',
    analogy:
      'Like a strip of tape folding onto itself whenever sticky patches meet, shaping how fast ribosomes can read it.',
    sectionId: 'transcribe',
    sectionLabel: 'Step 2: 2D RNA Folding',
  },
  {
    id: 'trna-anticodon',
    term: 'tRNA Anticodon & L-Shaped 3D Fold',
    category: 'rna',
    categoryLabel: 'RNA & Folding',
    definition:
      'Transfer RNA is a ~76-base adapter molecule. Its 2D cloverleaf folds into a 3D L-shape with an anticodon triplet on one tip and a specific amino acid on the 3′ CCA tip.',
    analogy:
      'A bilingual courier carrying an amino acid in one hand and a 3-letter barcode scanner (anticodon) in the other.',
    sectionId: 'transcribe',
    sectionLabel: 'Step 2: tRNA Cloverleaf',
  },
  {
    id: 'introns-exons',
    term: 'Introns vs. Exons (RNA Splicing)',
    category: 'rna',
    categoryLabel: 'RNA & Folding',
    definition:
      'In eukaryotes, raw pre-mRNA contains non-coding stretches (introns) that are snipped out before the protein-coding pieces (exons) are stitched together for translation.',
    analogy:
      'Editing commercial breaks out of a recorded show before watching the continuous story.',
    sectionId: 'transcribe',
    sectionLabel: 'Step 2: Transcription',
  },
  {
    id: 'codon-start-stop',
    term: 'Codon, Start (AUG) & Stop Signals',
    category: 'protein',
    categoryLabel: 'Proteins & Chemistry',
    definition:
      'A codon is a 3-letter mRNA triplet. AUG starts translation and codes for Methionine (Met); UAA, UAG, and UGA signal the ribosome to release the finished chain.',
    analogy:
      'Three-letter words with a green "GO" word (AUG) and three red "PERIOD" stops (UAA, UAG, UGA).',
    sectionId: 'translate',
    sectionLabel: 'Step 3: Translation',
  },
  {
    id: 'open-reading-frame',
    term: 'Open Reading Frame (ORF)',
    category: 'protein',
    categoryLabel: 'Proteins & Chemistry',
    definition:
      'The stretch of mRNA starting at the first AUG start codon and read in non-overlapping groups of three until the first in-frame stop codon is reached.',
    analogy:
      'The exact sentence between the capital letter and the period—shifting by even one letter scrambles every word after it.',
    sectionId: 'translate',
    sectionLabel: 'Step 3: Translation',
  },
  {
    id: 'wobble-redundancy',
    term: 'Genetic Code Redundancy & Wobble',
    category: 'protein',
    categoryLabel: 'Proteins & Chemistry',
    definition:
      'There are 61 amino-acid codons for only 20 amino acids, so most amino acids have multiple codons—often differing only in the 3rd ("wobble") position.',
    analogy:
      'Synonyms in language: "fast" and "quick" spell different letters yet deliver the exact same meaning.',
    sectionId: 'translate',
    sectionLabel: 'Step 3: Codon Table',
  },
  {
    id: 'hydrophobicity',
    term: 'Hydrophobic vs. Hydrophilic Side Chains',
    category: 'protein',
    categoryLabel: 'Proteins & Chemistry',
    definition:
      'Nonpolar (hydrophobic) amino acids avoid water and tuck into a protein’s core, whereas polar and charged (hydrophilic) amino acids stay on the watery surface.',
    analogy:
      'Oil droplets clustering away from water—this push-and-pull is the main force that folds a protein into its 3D shape.',
    sectionId: 'translate',
    sectionLabel: 'Step 3: Protein Properties',
  },
  {
    id: 'pka-pi',
    term: 'pKa & Isoelectric Point (pI)',
    category: 'protein',
    categoryLabel: 'Proteins & Chemistry',
    definition:
      'pKa is the pH at which an ionizable group is half protonated and half deprotonated. A protein’s isoelectric point (pI) is the pH where its positive and negative charges balance to zero.',
    analogy:
      'The balance point on a seesaw between acid (−) and base (+) charges along the protein chain.',
    sectionId: 'translate',
    sectionLabel: 'Step 3: pKa Table',
  },
  {
    id: 'ribosome-sites',
    term: 'Ribosome (A, P, and E Sites)',
    category: 'protein',
    categoryLabel: 'Proteins & Chemistry',
    definition:
      'A molecular machine built of rRNA and proteins. New tRNAs arrive at the A site, the growing protein chain sits in the P site, and empty tRNAs leave from the E site.',
    analogy:
      'An assembly line with three stations: Arrive (A), Peptide-link (P), and Exit (E).',
    sectionId: 'translate',
    sectionLabel: 'Step 3: Ribosome Slides',
  },
  {
    id: 'silent-mutation',
    term: 'Silent (Synonymous) Mutation',
    category: 'mutations',
    categoryLabel: 'Mutations & 3D',
    definition:
      'A single-base DNA substitution that changes a codon into a synonym coding for the exact same amino acid, leaving the protein sequence unchanged.',
    analogy:
      'Changing "color" to "colour"—the spelling shifts, yet the finished protein reads identically.',
    sectionId: 'mutate',
    sectionLabel: 'Step 4: Mutation Mode',
  },
  {
    id: 'missense-mutation',
    term: 'Missense Mutation',
    category: 'mutations',
    categoryLabel: 'Mutations & 3D',
    definition:
      'A single-base substitution that swaps one amino acid for a different one—such as Glu6→Val6 in beta-globin, which creates a sticky hydrophobic patch causing sickle cell disease.',
    analogy:
      'Swapping one load-bearing brick in an arch for a slick marble block—the rest of the sentence stays aligned, but the shape or chemistry changes.',
    sectionId: 'mutate',
    sectionLabel: 'Step 4: Mutation Mode',
  },
  {
    id: 'nonsense-mutation',
    term: 'Nonsense (Premature Stop) Mutation',
    category: 'mutations',
    categoryLabel: 'Mutations & 3D',
    definition:
      'A DNA change that converts an amino-acid codon (like GGA for Glycine) into a stop codon (UGA), cutting translation short and producing a truncated protein.',
    analogy:
      'Dropping a period into the middle of an instruction manual so the worker stops halfway through.',
    sectionId: 'mutate',
    sectionLabel: 'Step 4: Mutation Mode',
  },
  {
    id: 'frameshift-mutation',
    term: 'Frameshift Mutation (Insertion / Deletion)',
    category: 'mutations',
    categoryLabel: 'Mutations & 3D',
    definition:
      'Adding or removing 1 or 2 bases (any number not divisible by 3) shifts the triplet reading frame, scrambling every downstream amino acid and often hitting an early stop codon.',
    analogy:
      'Deleting the "C" from "THE CAT ATE RAT" turns the rest into "THE ATA TER AT"—pure gibberish from that point on.',
    sectionId: 'mutate',
    sectionLabel: 'Step 4: Mutation Mode',
  },
  {
    id: 'pdb-alphafold',
    term: 'RCSB PDB & AlphaFold DB',
    category: 'mutations',
    categoryLabel: 'Mutations & 3D',
    definition:
      'Free, public archives storing real 3D atomic coordinates of biomolecules: RCSB PDB holds experimentally solved X-ray/cryo-EM structures, while AlphaFold DB provides AI-predicted full-length protein folds.',
    analogy:
      'Open-access blueprints of life’s microscopic machines—free for every student and scientist worldwide.',
    sectionId: 'structures',
    sectionLabel: 'Real 3D Structures',
  },
];

export interface BiologyGlossaryProps {
  onJumpToSection: (sectionId: string) => void;
}

export function BiologyGlossary({ onJumpToSection }: BiologyGlossaryProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlossaryCategory>('all');
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.definition.toLowerCase().includes(q) ||
        entry.analogy.toLowerCase().includes(q) ||
        entry.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const isFiltered = query.trim().length > 0 || category !== 'all';
  const visibleEntries =
    isFiltered || showAll ? filtered : filtered.slice(0, 6);

  return (
    <section
      id="glossary"
      aria-labelledby="glossary-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2
            id="glossary-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2"
          >
            <BookOpen className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>Student Biology Glossary &amp; Study Guide</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Plain-English definitions, everyday analogies, and direct jump links into the lab—built
            in 100% offline so no paid textbook is needed.
          </p>
        </div>

        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {filtered.length} of {GLOSSARY_ENTRIES.length} concepts
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        {/* Search & Category Filter Row */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="glossary-search" className="sr-only">
              Search biology glossary terms
            </label>
            <input
              id="glossary-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any concept (e.g. codon, wobble, hairpin, missense, pI)…"
              className="w-full min-h-[44px] pl-9 pr-10 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-600"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear glossary search"
                className="absolute right-0 top-0 bottom-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-sky-600 rounded-r-lg"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter glossary by topic"
          >
            {GLOSSARY_CATEGORIES.map((cat) => {
              const isActive = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  aria-pressed={isActive}
                  className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    isActive
                      ? 'bg-sky-700 dark:bg-sky-600 text-white border-sky-800 dark:border-sky-500'
                      : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Glossary Cards */}
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-6 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No glossary terms match “{query}”.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/60 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              Show all 20 concepts
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                      {entry.categoryLabel}
                    </div>
                    <h3 className="text-sm font-bold text-slate-950 dark:text-slate-50 leading-snug">
                      {entry.term}
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {entry.definition}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-200/70 dark:border-slate-800">
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">
                        Analogy:
                      </strong>{' '}
                      {entry.analogy}
                    </p>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => onJumpToSection(entry.sectionId)}
                      className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/60 hover:border-sky-300 dark:hover:border-sky-700 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <span>See in {entry.sectionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {!isFiltered && filtered.length > 6 && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  {showAll
                    ? 'Show fewer terms'
                    : `Show all ${filtered.length} glossary concepts`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
