import {
  calculateGcContent,
  calculateProteinProperties,
  calculatePurinePyrimidineStats,
  compareRestrictionSites,
  findRestrictionSites,
  formatProteinOne,
  formatProteinThree,
  simulateRestrictionDigest,
  type MutationComparison,
  type TranslationResult,
} from './biology.ts';
import { AMINO_GROUP_VISUALS } from './theme.ts';

export interface LabPdfOptions {
  translation: TranslationResult;
  sequenceTitle: string;
  mutationComparison: MutationComparison | null;
  studentName?: string;
  classPeriod?: string;
}

function describeMutationOp(comparison: MutationComparison): string {
  const { operation, originalDna } = comparison;
  if (operation.type === 'substitute') {
    const oldBase = originalDna[operation.index];
    return `Substituted base #${operation.index + 1} (${oldBase} -> ${operation.newBase})`;
  }
  if (operation.type === 'insert') {
    if (operation.index === 0) {
      return `Inserted ${operation.newBase} before base #1`;
    }
    return `Inserted ${operation.newBase} after base #${operation.index}`;
  }
  const removed = originalDna[operation.index];
  return `Deleted base #${operation.index + 1} (${removed})`;
}

function formatEndType(endType: '5-overhang' | '3-overhang' | 'blunt'): string {
  if (endType === '5-overhang') return "5' sticky";
  if (endType === '3-overhang') return "3' sticky";
  return 'Blunt';
}

/**
 * Generate and download a clean, structured multi-page Student Lab Report PDF offline.
 * Lazily imports jsPDF so initial page load on phones stays fast.
 */
export async function downloadLabReportPdf({
  translation,
  sequenceTitle,
  mutationComparison,
  studentName = '',
  classPeriod = '',
}: LabPdfOptions): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const maxWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 18;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, marginX, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
  };

  const drawKeyValue = (
    label: string,
    value: string,
    options?: { mono?: boolean },
  ) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const labelWidth = 42;
    const valueWidth = maxWidth - labelWidth;

    doc.setFont(options?.mono ? 'courier' : 'helvetica', 'normal');
    doc.setFontSize(options?.mono ? 9 : 9.5);
    const lines = doc.splitTextToSize(value, valueWidth) as string[];
    const blockHeight = Math.max(5.5, lines.length * 4.5 + 1);
    ensureSpace(blockHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(label, marginX, y);

    doc.setFont(options?.mono ? 'courier' : 'helvetica', 'normal');
    doc.setFontSize(options?.mono ? 9 : 9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(lines, marginX + labelWidth, y);
    y += blockHeight;
  };

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const gcStats = calculateGcContent(translation.dna);
  const purineStats = calculatePurinePyrimidineStats(translation.dna);
  const proteinProps = translation.hasStartCodon
    ? calculateProteinProperties(translation.aminoAcids)
    : null;
  const restrictionSites = findRestrictionSites(translation.dna);
  const digestFragments =
    restrictionSites.length > 0
      ? simulateRestrictionDigest(translation.dna, restrictionSites)
      : [];

  // Title banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text('DNA to Protein Lab - Lab Report', marginX, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Sample: ${sequenceTitle}   |   Date: ${formattedDate}   |   Standard 64-codon genetic code`,
    marginX,
    y,
  );
  y += 6.5;

  // Student & Class fill-in row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Student:', marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(studentName.trim() || '______________________________', marginX + 18, y);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text('Class / Section:', marginX + 95, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(classPeriod.trim() || '________________________', marginX + 124, y);
  y += 5;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  // 1. DNA Strands, GC Content & Transcription
  drawSectionHeading('1. DNA Strands, GC Content & Transcription (mRNA)');
  drawKeyValue('DNA coding (5\'->3\'):', `5'-${translation.dna}-3' (${translation.dna.length} bp)`, {
    mono: true,
  });
  drawKeyValue('DNA template (3\'->5\'):', `3'-${translation.template}-5'`, {
    mono: true,
  });
  drawKeyValue('mRNA strand (5\'->3\'):', `5'-${translation.mrna}-3'`, {
    mono: true,
  });
  drawKeyValue(
    'GC content & Tm:',
    `${gcStats.gcPercent.toFixed(1)}% GC (${gcStats.gcCount} G/C, ${gcStats.atCount} A/T) | ${gcStats.stabilityLabel} | ${gcStats.totalHydrogenBonds} duplex H-bonds | Est. Tm ${gcStats.estimatedTmC.toFixed(1)} C (${gcStats.tmFormulaLabel})`,
  );
  drawKeyValue(
    'Purines / Pyrimidines:',
    `${purineStats.purineCount} purines A+G (${purineStats.purinePercent.toFixed(1)}%) vs. ${purineStats.pyrimidineCount} pyrimidines C+T (${purineStats.pyrimidinePercent.toFixed(1)}%)`,
  );

  // 2. Restriction Enzyme Cut Sites
  drawSectionHeading('2. Restriction Enzyme Cut Sites');
  if (restrictionSites.length === 0) {
    ensureSpace(8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'No recognition sites from the standard 16-enzyme Type II library were found in this strand.',
      marginX,
      y,
    );
    y += 6;
  } else {
    const siteSummary = restrictionSites
      .map(
        (s) =>
          `${s.enzyme.name} (${s.enzyme.cutNotation}, bp ${s.startPosition1Based}-${s.endIndex}, ${formatEndType(s.enzyme.endType)})`,
      )
      .join('; ');
    drawKeyValue(`Sites found (${restrictionSites.length}):`, siteSummary);
    drawKeyValue(
      'All-enzyme digest:',
      `${digestFragments.length} linear fragments: ${digestFragments
        .map((f) => `${f.lengthBp} bp`)
        .join(' + ')}`,
    );
  }

  // 3. Translation Summary & Protein Properties
  drawSectionHeading('3. Translation Summary & Protein Properties');
  if (translation.hasStartCodon) {
    const codonRibbon = `${translation.codons.map((c) => c.codon).join(' ')}${
      translation.leftoverBases ? ` + ${translation.leftoverBases}` : ''
    }`;
    drawKeyValue(
      'Reading frame:',
      `Starts at base #${translation.startPosition1Based} (${translation.startIndex} nt 5' UTR skipped) | ${translation.codons.length} codons (${translation.codons.length * 3} nt) | ${
        translation.reachedStopCodon
          ? `Stopped at ${translation.stopCodon?.codon}`
          : 'No stop codon reached'
      }`,
    );
    drawKeyValue('mRNA codons:', codonRibbon, { mono: true });
    drawKeyValue('3-letter chain:', formatProteinThree(translation));
    drawKeyValue('1-letter code:', formatProteinOne(translation), { mono: true });

    if (proteinProps) {
      const mwStr =
        proteinProps.molecularWeightDa >= 1000
          ? `${proteinProps.molecularWeightKda.toFixed(2)} kDa (${proteinProps.molecularWeightDa.toFixed(1)} Da)`
          : `${proteinProps.molecularWeightDa.toFixed(1)} Da`;
      const chargeSign = proteinProps.netChargeAtPh74 > 0 ? '+' : '';
      drawKeyValue(
        'Biophysical stats:',
        `${proteinProps.residueCount} residues | MW ${mwStr} | Est. pI ${proteinProps.isoelectricPoint.toFixed(2)} | Net charge (pH 7.4): ${chargeSign}${proteinProps.netChargeAtPh74.toFixed(2)}`,
      );
      drawKeyValue(
        'Chemical groups:',
        `Nonpolar ${proteinProps.groupCounts.nonpolar} (${proteinProps.hydrophobicPercent.toFixed(0)}%) | Polar ${proteinProps.groupCounts.polar} | Acidic ${proteinProps.groupCounts.acidic} | Basic ${proteinProps.groupCounts.basic}`,
      );
    }

    // Codon-by-codon breakdown table
    y += 2;
    ensureSpace(14);
    const cols = [
      { label: 'Codon #', x: marginX },
      { label: 'DNA', x: marginX + 18 },
      { label: 'mRNA', x: marginX + 36 },
      { label: 'Amino acid', x: marginX + 56 },
      { label: 'Code', x: marginX + 106 },
      { label: 'Chemical group', x: marginX + 132 },
    ];

    const drawCodonTableHeader = () => {
      doc.setFillColor(241, 245, 249);
      doc.rect(marginX, y - 3.8, maxWidth, 6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      for (const col of cols) {
        doc.text(col.label, col.x + 1, y);
      }
      y += 4.5;
    };

    drawCodonTableHeader();

    for (const c of translation.codons) {
      if (y + 5 > bottomLimit) {
        doc.addPage();
        y = 18;
        drawCodonTableHeader();
      }
      doc.setFont('courier', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(String(c.codonIndex), cols[0].x + 1, y);
      doc.text(c.dnaCodon, cols[1].x + 1, y);
      doc.setFont('courier', 'bold');
      doc.text(c.codon, cols[2].x + 1, y);

      doc.setFont('helvetica', 'normal');
      doc.text(c.entry.name, cols[3].x + 1, y);
      doc.setFont('courier', 'normal');
      doc.text(`${c.entry.three} (${c.entry.one})`, cols[4].x + 1, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(AMINO_GROUP_VISUALS[c.entry.group].label, cols[5].x + 1, y);

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(marginX, y + 1.5, pageWidth - marginX, y + 1.5);
      y += 5;
    }
  } else {
    ensureSpace(8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(translation.statusMessage, marginX, y);
    y += 6;
  }

  // 4. Mutation Analysis
  drawSectionHeading('4. Mutation Analysis');
  if (mutationComparison) {
    drawKeyValue('Classification:', mutationComparison.label);
    drawKeyValue('Edit applied:', describeMutationOp(mutationComparison));
    drawKeyValue('Effect summary:', mutationComparison.summary);
    if (mutationComparison.sickleCellNote) {
      drawKeyValue('Clinical note:', mutationComparison.sickleCellNote);
    }

    const rflp = compareRestrictionSites(
      mutationComparison.originalDna,
      mutationComparison.mutatedDna,
    );
    if (rflp.lost.length > 0 || rflp.gained.length > 0) {
      const parts: string[] = [];
      if (rflp.lost.length > 0) {
        parts.push(
          `Lost: ${rflp.lost.map((s) => `${s.enzyme.name} (${s.matchedSequence})`).join(', ')}`,
        );
      }
      if (rflp.gained.length > 0) {
        parts.push(
          `Gained: ${rflp.gained.map((s) => `${s.enzyme.name} (${s.matchedSequence})`).join(', ')}`,
        );
      }
      drawKeyValue('RFLP site change:', parts.join(' | '));
    }

    drawKeyValue('Original DNA:', mutationComparison.originalDna, { mono: true });
    drawKeyValue(
      'Original protein:',
      mutationComparison.original.hasStartCodon
        ? `${formatProteinThree(mutationComparison.original)} (${
            mutationComparison.original.reachedStopCodon
              ? `stop ${mutationComparison.original.stopCodon?.codon}`
              : 'no stop'
          })`
        : 'No protein',
    );
    drawKeyValue('Mutated DNA:', mutationComparison.mutatedDna, { mono: true });
    drawKeyValue(
      'Mutated protein:',
      mutationComparison.mutated.hasStartCodon
        ? `${formatProteinThree(mutationComparison.mutated)} (${
            mutationComparison.mutated.reachedStopCodon
              ? `stop ${mutationComparison.mutated.stopCodon?.codon}`
              : 'no stop'
          })`
        : 'No protein',
    );
  } else {
    ensureSpace(8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'No mutation was tested on this sequence. Apply an edit in Section 4 (Mutation Mode) to include a side-by-side comparison.',
      marginX,
      y,
    );
    y += 6;
  }

  // Footers with page numbering on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'DNA to Protein Lab v0.1 | Standard nuclear genetic code (no introns or 3D folding modeled)',
      marginX,
      pageHeight - 8.5,
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8.5,
      { align: 'right' },
    );
  }

  const safeSlug =
    sequenceTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'dna-to-protein-lab';
  doc.save(`${safeSlug}-lab-report.pdf`);
}
