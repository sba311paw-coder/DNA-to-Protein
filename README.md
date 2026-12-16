<p align="center">
  <img src="banner.png" width="100%" alt="DNA to Protein Lab: the DNA ATG GTG CAT CTG is copied into the mRNA AUG GUG CAU CUG, then read into the protein chain Met, Val, His, Leu.">
</p>

# DNA to Protein Lab

**See how your cells turn a DNA recipe into a protein, one letter at a time.**

Every protein in your body is built from instructions written in DNA. This free lab lets you watch that happen on your screen.

1. **Start with a 1-minute guide** to how cells build proteins, then **type a DNA strand** or pick an example, like the start of a human hemoglobin gene.
2. **Watch it get copied into mRNA.** Each T becomes a U.
3. **Watch the protein get built.** Every three letters (a codon) stand for one amino acid, shown as a colored bead you can spin in 3D.
4. **Change one letter and see what happens.** Sometimes nothing changes. Sometimes one bead swaps, which is how a single change causes sickle cell disease. Sometimes the chain stops early.
5. **See real molecules.** Explore 3D models of DNA, a ribosome, hemoglobin and other molecules from public science databases.
6. **Test yourself** with a quick quiz, practice missions and a matching game.
7. **Watch it happen** in free animations from trusted science education sites.

**Open it in your browser:** [Live app](https://sba311paw-coder.github.io/DNA-to-Protein/). No download, no account and no ads. It works on phones, tablets and laptops, in light or dark mode.

Made for high school and college biology students and their teachers. It fits AP Biology Unit 6, Gene Expression.

## What it does (in detail)

1. **DNA Input**: Accepts a `5' → 3'` DNA coding strand (upper or lower case, spaces ignored), checks that only `A`, `C`, `G` and `T` are used, keeps up to 10,000 bases so the lab stays fast, shows the matching `3' → 5'` template strand below, and includes 4 ready examples (including the human beta-globin start).
2. **Where it happens in a cell**: An interactive map of a cell with four stops: DNA in the nucleus, RNA polymerase copying a gene, a ribosome reading mRNA with tRNA, and the protein folding. Tap a stop to see the step and open a real 3D molecule for it.
3. **Transcription**: Steps through copying DNA into mRNA (`T` becomes `U`) with Play, Pause, Step, Finish and Reset controls (plus optional base chimes that start muted).
4. **Translation**: Starts at the first `AUG` codon, reads triplets with the standard 64-codon genetic code, stops at `UAA`, `UAG` or `UGA`, and shows colored 3D beads (loaded only when needed) labeled with 3-letter and 1-letter amino-acid names. Includes a fast **2D View** switch and an automatic 2D fallback for slower devices.
5. **Mutation Mode**: Tap any DNA base to substitute, insert or delete a single letter. Compares the original and mutated proteins side by side and names the change as **Silent**, **Missense**, **Nonsense**, **Frameshift** or **Start codon lost**, and explains when a stop codon is turned into an amino acid (including a sickle cell **E6V** note on human beta-globin codon 7 `GAG → GTG`).
6. **Real 3D molecules**: A catalog of 12 real structures from the RCSB Protein Data Bank, including B-DNA, EcoRI cutting DNA, RNA polymerase, tRNA, the ribosome, normal and sickle hemoglobin, insulin, BRAF (normal and V600E) and the CFTR channel. Normal and mutant versions can be compared side by side. **Fold My Protein** shows a predicted 3D shape for the protein you built, and two built-in buttons show it as a simple helix or strand.
7. **Protein info panel**: For hemoglobin, insulin, BRAF and CFTR, shows a map of the protein's known regions (domains), with extra details loaded from UniProt.
8. **Quick Check**: 5 multiple-choice questions with plain-language explanations.

## Extra activities

- **Learn first**: A 1-minute, 5-step guide for beginners, from DNA to protein to sickle cell, with a link to the Glossary.
- **Watch it happen**: Links to free animations of transcription, translation, base pairing and sickle cell from the CSHL DNA Learning Center, plus an interactive from the University of Utah. They open in a new tab.
- **Practice missions**: 6 guided high school (AP Biology / NGSS) and college genetics scenarios with live completion tracking and hints.
- **Mutation quiz**: Diagnose silent, missense, nonsense and frameshift edits from highlighted DNA/mRNA differences across 6 curated cases plus random practice cases.
- **tRNA matching**: Inspect antiparallel `3' → 5'` anticodon pairing and hydrogen bonds (A↔U: 2, G↔C: 3), or match bases hands-on in Practice Match mode.
- **Ribosome slides**: Step or animate the ribosome codon by codon along the mRNA as the protein chain grows.
- **Restriction enzymes**: Finds where 16 common enzymes (such as EcoRI, BamHI and HindIII) cut your DNA, shows the cut pattern and sticky or blunt ends, and shows which sites a mutation destroys or creates, including the MstII and DdeI sites used to test for sickle cell.
- **RNA folding**: Folds an RNA strand into a 2D map of stems, hairpins and loops, with a rough energy estimate. Tap any base to see what it pairs with, and compare with the real 3D L-shaped tRNA.
- **Amino acid pKa table**: Reference table of `pKa1`, `pKa2`, side-chain `pKaR` values, free `pI` and charge at pH 7.4, linked to the chain highlighter.
- **GC content**: Live GC/AT meter with hydrogen-bond count and an estimated melting temperature, plus a purines (`A+G`) vs. pyrimidines (`C+T`) chart.
- **Glossary**: 20 key terms, each with a plain definition, an everyday comparison and a link to the part of the lab that shows it.
- **Lab report**: A summary sheet covering the DNA and mRNA strands, a codon-by-codon protein breakdown and the active mutation comparison. Print it or **Download PDF**.

## For teachers: outside services

Most of the lab runs entirely in the browser. A few parts load free public science data from outside websites, only when a student opens them:

- **3D molecules** download structure files from the **RCSB Protein Data Bank**, and predicted shapes from **AlphaFold DB**.
- **Some 3D views** open inside the **Mol\*** viewer, embedded from its own website.
- **The protein info panel** reads protein details from **UniProt**.
- **Watch it happen** is only a set of links. Nothing loads from those sites unless a student taps one, and it then opens in a new tab.
- **Fold My Protein** sends the amino-acid letters of the student's protein to **Meta's ESM Atlas** service to predict its shape. Only those letters are sent.

Each one has an offline backup: if a site can't be reached, the lab shows a built-in model or summary instead. The **Offline 3D (0 KB)** switch in the 3D section turns off all outside downloads there, which helps on school networks that block sites or on mobile data.

## How to use it

- **In the browser**: Open the app link. Pick one of the 4 ready examples or type your own DNA strand. Use **Play** or **Step** to watch transcription, drag or pinch the 3D protein chain (or switch to **2D View**), tap a letter in **Mutation Mode** to compare proteins, and finish with the **Quick Check**.
- **Run locally**:
  ```bash
  npm install
  npm run dev
  ```
- **Run the biology tests**:
  ```bash
  npm test
  ```

## Tests (`src/biology.test.ts` and `src/geneticCode.test.ts`)

25 automatic tests and a separate genetic code check run before every update goes live. The genetic code check confirms all 64 codons, that transcription only turns T into U, and that every codon translates correctly from start to end. The tests cover the full genetic code, start codon and stop codon changes, the 10,000-base limit, the sickle cell alert, GC content, tRNA pairing, codon search, the pKa table, the mutation quiz, protein properties, restriction enzyme sites, the 3D structure catalog and RNA folding. Ten of them are the core DNA-to-protein cases:

1. `ATGGCCTAA` → mRNA `AUG GCC UAA` → `Met-Ala`, then stop.
2. `ATGTTTGGGTGA` → `AUG UUU GGG UGA` → `Met-Phe-Gly`, then stop.
3. `ATGGTGCATCTGACTCCTGAGGAGAAG` → `Met-Val-His-Leu-Thr-Pro-Glu-Glu-Lys`. Change codon 7 (`GAG → GTG`) → `Glu` becomes `Val`: **missense** (with sickle cell `E6V` note).
4. `ATGGCCTAA`, change `GCC → GCT` → still `Met-Ala`, then stop: **silent**.
5. `ATGTGGAAATAA` (`Met-Trp-Lys`, stop), change `TGG → TAG` → `Met`, then stop: **nonsense**.
6. `ATGAAACCCGGGTAA` (`Met-Lys-Pro-Gly`, stop), insert `A` after `ATG` → `AUG AAA ACC CGG GUA + A` → `Met-Lys-Thr-Arg-Val`, no stop codon reached: **frameshift**.
7. `ATGAAACCCGGGTAA`, delete the first `C` of `CCC` → `AUG AAA CCG GGU + AA` → `Met-Lys-Pro-Gly`, no stop codon reached: **frameshift**.
8. `GCCTTTAAA` → `"No start codon (ATG) found."`
9. `CCATGGGCTAG` → starts at position 3: `AUG GGC UAG` → `Met-Gly`, then stop.
10. `ATGXZ` → `"Only A, C, G and T are allowed."`

## Biological limits and simplifications

- Uses the standard nuclear genetic code only (does not model mitochondrial or organism-specific codon variants).
- Treats the input as a mature open reading frame without introns, RNA splicing, 5' caps, poly-A tails or promoters.
- Shows the protein you build as a schematic bead chain. Its 3D shape from **Fold My Protein** is a computer prediction, not a measured structure, and short chains use a simple built-in helix model.
- RNA folding uses a simple pairing method with a rough energy estimate, not the full energy models used by research software.
- Mutation mode tests one single-base edit at a time against the input strand.

## License

MIT License — see [LICENSE](./LICENSE).
