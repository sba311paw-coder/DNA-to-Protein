# DNA to Protein Lab (v0.1)

A free, offline-ready browser lab for high school and college biology students and teachers. Enter a DNA coding strand, watch transcription build the matching mRNA step by step, translate codons into a 3D or 2D amino-acid bead chain, explore single-base mutations side by side, and check your understanding with a 5-question quiz.

No install, no account, no API keys, no AI calls, and no network requests after the page loads.

## What it does

1. **DNA Input**: Accepts a `5' → 3'` DNA coding strand (upper or lower case, spaces ignored), validates that only `A`, `C`, `G`, and `T` are used, shows the complementary `3' → 5'` template strand below, and includes 4 ready examples (including the human beta-globin start).
2. **Transcription**: Steps through copying DNA into mRNA (`T` becomes `U`) with Play, Pause, Step, Finish, and Reset controls.
3. **Translation**: Starts at the first `AUG` codon, reads triplets with the standard 64-codon genetic code, stops at `UAA`, `UAG`, or `UGA`, and displays colored 3D beads (Three.js) labeled with 3-letter and 1-letter amino-acid names. Includes a fast **2D View** switch for slower devices.
4. **Mutation Mode**: Tap any DNA base to substitute, insert, or delete a single letter. Compares the original and mutated proteins side by side and classifies the change as **Silent**, **Missense**, **Nonsense**, or **Frameshift** (including a sickle cell **E6V** note on human beta-globin codon 7 `GAG → GTG`).
5. **Quick Check**: 5 multiple-choice questions with plain-language explanations.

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
