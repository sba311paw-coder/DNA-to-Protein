<p align="center">
  <img src="banner.png" width="100%" alt="DNA to Protein Lab: the DNA ATG GTG CAT CTG is copied into the mRNA AUG GUG CAU CUG, then read into the protein chain Met, Val, His, Leu.">
</p>

# DNA to Protein Lab

**See how your cells turn a DNA recipe into a protein, one letter at a time.**

Every protein in your body is built from instructions written in DNA. This free lab lets you watch that happen on your screen.

1. **Type a DNA strand**, or pick an example, like the start of a human hemoglobin gene.
2. **Watch it get copied into mRNA.** Each T becomes a U.
3. **Watch the protein get built.** Every three letters (a codon) stand for one amino acid, shown as a colored bead you can spin in 3D.
4. **Change one letter and see what happens.** Sometimes nothing changes. Sometimes one bead swaps, which is how a single change causes sickle cell disease. Sometimes the chain stops early.
5. **Test yourself** with a quick quiz, practice missions and a matching game.

**Open it in your browser:** [Live app](https://sba311paw-coder.github.io/DNA-to-Protein/). No download, no account and no ads. It works on phones, tablets and laptops.

Made for high school and college biology students and their teachers. It fits AP Biology Unit 6, Gene Expression.

## What it does (in detail)

1. **DNA Input**: Accepts a `5' → 3'` DNA coding strand (upper or lower case, spaces ignored), validates that only `A`, `C`, `G`, and `T` are used, shows the complementary `3' → 5'` template strand below, and includes 4 ready examples (including the human beta-globin start).
2. **Transcription**: Steps through copying DNA into mRNA (`T` becomes `U`) with Play, Pause, Step, Finish, and Reset controls (plus optional base chimes that start muted).
3. **Translation**: Starts at the first `AUG` codon, reads triplets with the standard 64-codon genetic code, stops at `UAA`, `UAG`, or `UGA`, and displays colored 3D beads (Three.js, loaded lazily on demand) labeled with 3-letter and 1-letter amino-acid names. Includes a fast **2D View** switch and automatic 2D fallback for slower devices.
4. **Mutation Mode**: Tap any DNA base to substitute, insert, or delete a single letter. Compares the original and mutated proteins side by side and classifies the change as **Silent**, **Missense**, **Nonsense**, or **Frameshift** (including a sickle cell **E6V** note on human beta-globin codon 7 `GAG → GTG`).
5. **Quick Check**: 5 multiple-choice questions with plain-language explanations.

## Extra activities

- **Practice missions**: 6 guided high school (AP Biology / NGSS) and college genetics scenarios with live completion tracking and hints.
- **Mutation quiz**: Diagnose silent, missense, nonsense, and frameshift edits from highlighted DNA/mRNA diffs across 6 curated cases plus random practice cases.
- **tRNA matching**: Inspect antiparallel `3' → 5'` anticodon pairing and hydrogen bonds (A↔U: 2, G↔C: 3) or match bases hands-on in Practice Match mode.
- **Ribosome slides**: Step or animate the ribosome codon by codon along the mRNA as the polypeptide chain assembles.
- **Amino acid pKa table**: Reference table of `pKa1`, `pKa2`, ionizable side-chain `pKaR` values, free `pI`, and charge at pH 7.4 linked to the chain highlighter.
- **GC content**: Live GC/AT stability meter alongside a purines (`A+G`) vs. pyrimidines (`C+T`) composition chart and sparkline.
- **Lab report**: Printable / save-as-PDF summary sheet covering the DNA/mRNA strands, codon-by-codon protein breakdown, and active mutation comparison.

## How to use it

- **In the browser**: Open the app URL. Pick one of the 4 ready examples or type your own DNA strand. Use **Play** or **Step** to watch transcription, drag/pinch the 3D protein chain (or switch to **2D View**), tap a letter in **Mutation Mode** to compare proteins, and finish with the **Quick Check**.
- **Run locally**:
  ```bash
  npm install
  npm run dev
  ```
- **Run the biology tests**:
  ```bash
  npm test
  ```

## The 10 test cases (`src/biology.test.ts`)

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
- Treats the input as a mature open reading frame without introns, RNA splicing, 5' caps, poly-A tails, or promoters.
- Displays the protein as a schematic bead chain rather than simulating full 3D protein folding or post-translational processing (such as N-terminal methionine cleavage).
- Mutation mode tests one single-base edit at a time against the input strand.

## License

MIT License — see [LICENSE](./LICENSE).
