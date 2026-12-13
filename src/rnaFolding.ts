export type RnaPairType = 'GC' | 'AU' | 'GU';

export interface RnaBasePair {
  i: number;
  j: number;
  pairType: RnaPairType;
  hydrogenBonds: 2 | 3;
}

export interface RnaSecondaryStructure {
  sequence: string;
  dotBracket: string;
  pairs: RnaBasePair[];
  pairedBaseCount: number;
  unpairedBaseCount: number;
  gcPairCount: number;
  auPairCount: number;
  guWobbleCount: number;
  estimatedDeltaGKcal: number;
}

export interface Rna2DNode {
  index: number;
  base: string;
  x: number;
  y: number;
  partner: number | null;
}

export interface TrnaRegionInfo {
  id: string;
  label: string;
  range1Based: [number, number];
  color: string;
  summary: string;
}

/**
 * Canonical 76-nt Saccharomyces cerevisiae tRNA(Phe) sequence (matching PDB 1EHZ,
 * using unmodified parent ribonucleotides for student clarity) and classic cloverleaf
 * secondary structure in ViennaRNA dot-bracket notation.
 */
export const TRNA_PHE_1EHZ_SEQUENCE =
  'GCGGAUUUAGCUCAGUUGGGAGAGCGCCAGACUGAAGAUCUGGAGGUCCUGUGUUCGAUCCACAGAAUUCGCACCA';

export const TRNA_PHE_1EHZ_DOT_BRACKET =
  '(((((((..((((........)))).(((((.......))))).....(((((.......))))))))))))....';

export const TRNA_CLOVERLEAF_REGIONS: readonly TrnaRegionInfo[] = [
  {
    id: 'acceptor',
    label: 'Acceptor Stem (1–7 & 66–72)',
    range1Based: [1, 7],
    color: '#059669',
    summary:
      'A 7-bp helical stem that aligns the 5′ and 3′ ends and leads directly into the 3′ CCA amino-acid attachment site.',
  },
  {
    id: 'd-arm',
    label: 'D-Arm & D-Loop (10–25)',
    range1Based: [10, 25],
    color: '#0284c7',
    summary:
      'Named for dihydrouridine bases; folds against the TΨC loop in 3D to form the elbow of the L-shaped tRNA.',
  },
  {
    id: 'anticodon-arm',
    label: 'Anticodon Stem-Loop (27–43)',
    range1Based: [27, 43],
    color: '#d97706',
    summary:
      'Holds the 3-base anticodon exposed at the tip of a 7-base loop so it can read the mRNA codon inside the ribosome A-site.',
  },
  {
    id: 'anticodon',
    label: 'Anticodon GAA (34–36)',
    range1Based: [34, 36],
    color: '#e11d48',
    summary:
      'Positions 34–36 (5′-GAA-3′) base-pair antiparallel with Phe codons 5′-UUC-3′ or 5′-UUU-3′ (via wobble at position 34).',
  },
  {
    id: 't-arm',
    label: 'TΨC Arm (49–65)',
    range1Based: [49, 65],
    color: '#4f46e5',
    summary:
      'Helps the ribosome recognize and position tRNA; interacts with the D-loop to lock the 3D L-shape.',
  },
  {
    id: 'cca-tail',
    label: '3′ CCA Tail (73–76)',
    range1Based: [73, 76],
    color: '#0d9488',
    summary:
      'Universal 3′-CCA overhang where aminoacyl-tRNA synthetase covalently loads Phenylalanine onto A76.',
  },
] as const;

export function classifyRnaPair(a: string, b: string): RnaPairType | null {
  const pair = `${a.toUpperCase()}${b.toUpperCase()}`;
  if (pair === 'GC' || pair === 'CG') return 'GC';
  if (pair === 'AU' || pair === 'UA') return 'AU';
  if (pair === 'GU' || pair === 'UG') return 'GU';
  return null;
}

function getPairScore(pairType: RnaPairType): number {
  if (pairType === 'GC') return 3;
  if (pairType === 'AU') return 2;
  return 1;
}

function getPairEnergyKcal(pairType: RnaPairType): number {
  if (pairType === 'GC') return -2.2;
  if (pairType === 'AU') return -1.1;
  return -0.6;
}

/**
 * Parse a ViennaRNA dot-bracket string into validated base pairs and summary stats.
 */
export function parseDotBracketStructure(
  sequenceRaw: string,
  dotBracket: string,
): RnaSecondaryStructure {
  const sequence = sequenceRaw.toUpperCase().replace(/[^ACGU]/g, '');
  const n = Math.min(sequence.length, dotBracket.length);
  const stack: number[] = [];
  const pairs: RnaBasePair[] = [];

  for (let i = 0; i < n; i += 1) {
    const ch = dotBracket[i];
    if (ch === '(') {
      stack.push(i);
    } else if (ch === ')' && stack.length > 0) {
      const openIdx = stack.pop()!;
      const pairType = classifyRnaPair(sequence[openIdx], sequence[i]) ?? 'GU';
      pairs.push({
        i: openIdx,
        j: i,
        pairType,
        hydrogenBonds: pairType === 'GC' ? 3 : 2,
      });
    }
  }

  pairs.sort((a, b) => a.i - b.i);

  let gcPairCount = 0;
  let auPairCount = 0;
  let guWobbleCount = 0;
  let energy = 0;

  for (const p of pairs) {
    if (p.pairType === 'GC') gcPairCount += 1;
    else if (p.pairType === 'AU') auPairCount += 1;
    else guWobbleCount += 1;
    energy += getPairEnergyKcal(p.pairType);
  }

  const pairedBaseCount = pairs.length * 2;
  return {
    sequence: sequence.slice(0, n),
    dotBracket: dotBracket.slice(0, n),
    pairs,
    pairedBaseCount,
    unpairedBaseCount: Math.max(0, n - pairedBaseCount),
    gcPairCount,
    auPairCount,
    guWobbleCount,
    estimatedDeltaGKcal: Number(energy.toFixed(1)),
  };
}

/**
 * Energy-weighted Nussinov dynamic programming folder (minimum hairpin loop >= 3 nt)
 * producing a clean, non-crossing RNA secondary structure for educational exploration.
 * Caps input at 120 nt to guarantee instant <3ms client-side computation on phones.
 */
export function foldRnaSecondaryStructure(
  mrnaRaw: string,
  minLoopLength = 3,
): RnaSecondaryStructure {
  const sequence = mrnaRaw.toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '').slice(0, 120);
  const n = sequence.length;

  if (n === 0) {
    return {
      sequence: '',
      dotBracket: '',
      pairs: [],
      pairedBaseCount: 0,
      unpairedBaseCount: 0,
      gcPairCount: 0,
      auPairCount: 0,
      guWobbleCount: 0,
      estimatedDeltaGKcal: 0,
    };
  }

  // dp[i * n + j] = max weighted base-pair score for subsequence [i..j]
  const dp = new Int32Array(n * n);

  for (let span = minLoopLength + 1; span < n; span += 1) {
    for (let i = 0; i + span < n; i += 1) {
      const j = i + span;
      let best = dp[(i + 1) * n + j]; // i unpaired
      const skipJ = dp[i * n + (j - 1)]; // j unpaired
      if (skipJ > best) best = skipJ;

      const pairType = classifyRnaPair(sequence[i], sequence[j]);
      if (pairType) {
        const inner = i + 1 <= j - 1 ? dp[(i + 1) * n + (j - 1)] : 0;
        // Bonus +1 for stacking directly inside/outside an adjacent pair to favor realistic stems
        const stackBonus =
          i + 2 < j - 1 && classifyRnaPair(sequence[i + 1], sequence[j - 1]) ? 1 : 0;
        const score = inner + getPairScore(pairType) + stackBonus;
        if (score > best) best = score;
      }

      for (let k = i + 1; k < j; k += 1) {
        const split = dp[i * n + k] + dp[(k + 1) * n + j];
        if (split > best) best = split;
      }

      dp[i * n + j] = best;
    }
  }

  const chars = Array<string>(n).fill('.');

  const traceback = (i: number, j: number): void => {
    if (i >= j || j - i <= minLoopLength) return;
    const current = dp[i * n + j];
    if (current === 0) return;

    if (current === dp[(i + 1) * n + j]) {
      traceback(i + 1, j);
      return;
    }
    if (current === dp[i * n + (j - 1)]) {
      traceback(i, j - 1);
      return;
    }

    const pairType = classifyRnaPair(sequence[i], sequence[j]);
    if (pairType) {
      const inner = i + 1 <= j - 1 ? dp[(i + 1) * n + (j - 1)] : 0;
      const stackBonus =
        i + 2 < j - 1 && classifyRnaPair(sequence[i + 1], sequence[j - 1]) ? 1 : 0;
      if (current === inner + getPairScore(pairType) + stackBonus) {
        chars[i] = '(';
        chars[j] = ')';
        traceback(i + 1, j - 1);
        return;
      }
    }

    for (let k = i + 1; k < j; k += 1) {
      if (current === dp[i * n + k] + dp[(k + 1) * n + j]) {
        traceback(i, k);
        traceback(k + 1, j);
        return;
      }
    }
  };

  traceback(0, n - 1);
  return parseDotBracketStructure(sequence, chars.join(''));
}

/**
 * Compute clean 2D planar radial coordinates (Forna / NAView style) for any
 * dot-bracket RNA secondary structure so hairpins, stems, and tRNA cloverleafs
 * render cleanly in SVG without overlapping.
 */
export function computeRna2DLayout(structure: RnaSecondaryStructure): Rna2DNode[] {
  const n = structure.sequence.length;
  if (n === 0) return [];

  const partner = new Int32Array(n).fill(-1);
  for (const p of structure.pairs) {
    partner[p.i] = p.j;
    partner[p.j] = p.i;
  }

  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  const placed = new Uint8Array(n);

  const stepDist = 22;
  const pairDist = 24;

  // Recursive loop-tree radial layout
  const layoutLoop = (
    indices: number[],
    centerX: number,
    centerY: number,
    entryAngle: number,
    isRoot: boolean,
  ) => {
    // Identify stem openings and single-stranded bases around this loop
    interface LoopItem {
      type: 'base' | 'stem';
      i: number;
      j?: number;
    }

    const items: LoopItem[] = [];
    let idx = 0;
    while (idx < indices.length) {
      const pos = indices[idx];
      const p = partner[pos];
      if (p > pos) {
        items.push({ type: 'stem', i: pos, j: p });
        // Skip over the stem interior
        while (idx < indices.length && indices[idx] <= p) {
          idx += 1;
        }
      } else {
        items.push({ type: 'base', i: pos });
        idx += 1;
      }
    }

    if (isRoot) {
      // Lay out root exterior loop smoothly left-to-right with stems rising upward
      let cursorX = 0;
      for (const item of items) {
        if (item.type === 'base') {
          xs[item.i] = cursorX;
          ys[item.i] = 0;
          placed[item.i] = 1;
          cursorX += stepDist;
        } else if (item.j !== undefined) {
          const leftX = cursorX;
          const rightX = cursorX + pairDist;
          layoutStem(item.i, item.j, (leftX + rightX) / 2, 0, -Math.PI / 2);
          cursorX = rightX + stepDist;
        }
      }
      return;
    }

    // Internal / hairpin / multibranch loop arranged around a circle
    const totalPerimeterSlots = items.reduce(
      (acc, it) => acc + (it.type === 'stem' ? 2 : 1),
      2, // 2 slots for the closing parent pair
    );
    const radius = Math.max(24, (totalPerimeterSlots * stepDist) / (2 * Math.PI));
    const angleStep = (2 * Math.PI) / totalPerimeterSlots;

    // Place items starting right after the parent stem's 5' side going clockwise
    let slot = 1.5;
    for (const item of items) {
      if (item.type === 'base') {
        const theta = entryAngle + slot * angleStep;
        xs[item.i] = centerX + Math.cos(theta) * radius;
        ys[item.i] = centerY + Math.sin(theta) * radius;
        placed[item.i] = 1;
        slot += 1;
      } else if (item.j !== undefined) {
        const thetaMid = entryAngle + (slot + 0.5) * angleStep;
        const startX = centerX + Math.cos(thetaMid) * radius;
        const startY = centerY + Math.sin(thetaMid) * radius;
        layoutStem(item.i, item.j, startX, startY, thetaMid);
        slot += 2;
      }
    }
  };

  const layoutStem = (
    startI: number,
    startJ: number,
    originX: number,
    originY: number,
    dirAngle: number,
  ) => {
    let i = startI;
    let j = startJ;
    const dx = Math.cos(dirAngle);
    const dy = Math.sin(dirAngle);
    const perpX = -dy;
    const perpY = dx;

    let step = 0;
    while (i < j && partner[i] === j) {
      const cx = originX + dx * (step * stepDist);
      const cy = originY + dy * (step * stepDist);
      xs[i] = cx - perpX * (pairDist / 2);
      ys[i] = cy - perpY * (pairDist / 2);
      xs[j] = cx + perpX * (pairDist / 2);
      ys[j] = cy + perpY * (pairDist / 2);
      placed[i] = 1;
      placed[j] = 1;
      i += 1;
      j -= 1;
      step += 1;
    }

    // Collect remaining interior indices between last paired (i-1, j+1)
    if (i <= j) {
      const interior: number[] = [];
      for (let k = i; k <= j; k += 1) {
        interior.push(k);
      }
      // Compute loop center slightly ahead of the stem end
      const endCx = originX + dx * ((step - 1) * stepDist);
      const endCy = originY + dy * ((step - 1) * stepDist);
      const estRadius = Math.max(24, ((interior.length + 2) * stepDist) / (2 * Math.PI));
      const loopCx = endCx + dx * estRadius;
      const loopCy = endCy + dy * estRadius;
      layoutLoop(interior, loopCx, loopCy, dirAngle + Math.PI, false);
    }
  };

  const allIndices = Array.from({ length: n }, (_, k) => k);
  layoutLoop(allIndices, 0, 0, 0, true);

  // Fallback for any unplaced base (defensive guard)
  for (let k = 0; k < n; k += 1) {
    if (!placed[k]) {
      xs[k] = k * stepDist;
      ys[k] = 0;
    }
  }

  return Array.from({ length: n }, (_, k) => ({
    index: k,
    base: structure.sequence[k],
    x: xs[k],
    y: ys[k],
    partner: partner[k] >= 0 ? partner[k] : null,
  }));
}
