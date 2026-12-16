import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Printer, X } from 'lucide-react';
import {
  calculateGcContent,
  calculateProteinProperties,
  compareRestrictionSites,
  findRestrictionSites,
  formatProteinOne,
  formatProteinThree,
  simulateRestrictionDigest,
  type MutationComparison,
  type TranslationResult,
} from '../biology.ts';
import { downloadLabReportPdf } from '../pdfExport.ts';
import { AMINO_GROUP_VISUALS, MUTATION_STYLES } from '../theme.ts';

interface LabReportViewProps {
  translation: TranslationResult;
  sequenceTitle: string;
  mutationComparison: MutationComparison | null;
  onClose: () => void;
}

function describeOperation(comparison: MutationComparison): string {
  const { operation, originalDna } = comparison;
  if (operation.type === 'substitute') {
    const oldBase = originalDna[operation.index];
    return `Substituted base #${operation.index + 1} (${oldBase} → ${operation.newBase})`;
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

export function LabReportView({
  translation,
  sequenceTitle,
  mutationComparison,
  onClose,
}: LabReportViewProps) {
  const [studentName, setStudentName] = useState('');
  const [classPeriod, setClassPeriod] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);
  const pdfTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (pdfTimerRef.current !== null) {
        window.clearTimeout(pdfTimerRef.current);
      }
    };
  }, [onClose]);

  const formattedDate = new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const proteinThree = formatProteinThree(translation);
  const proteinOne = formatProteinOne(translation);
  const gcStats = calculateGcContent(translation.dna);
  const proteinProps = useMemo(
    () =>
      translation.hasStartCodon
        ? calculateProteinProperties(translation.aminoAcids)
        : null,
    [translation],
  );
  const restrictionSites = useMemo(
    () => findRestrictionSites(translation.dna),
    [translation.dna],
  );
  const digestFragments = useMemo(
    () =>
      restrictionSites.length > 0
        ? simulateRestrictionDigest(translation.dna, restrictionSites)
        : [],
    [translation.dna, restrictionSites],
  );
  const rflpDiff = useMemo(() => {
    if (!mutationComparison) return null;
    const diff = compareRestrictionSites(
      mutationComparison.originalDna,
      mutationComparison.mutatedDna,
    );
    return diff.lost.length > 0 || diff.gained.length > 0 ? diff : null;
  }, [mutationComparison]);

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadLabReportPdf({
        translation,
        sequenceTitle,
        mutationComparison,
        studentName,
        classPeriod,
      });
      setPdfSaved(true);
      if (pdfTimerRef.current !== null) {
        window.clearTimeout(pdfTimerRef.current);
      }
      pdfTimerRef.current = window.setTimeout(() => {
        setPdfSaved(false);
        pdfTimerRef.current = null;
      }, 2200);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 overflow-y-auto p-4 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-report-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-w-4xl mx-auto space-y-4 print:max-w-none print:space-y-0">
        {/* Screen-only action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 shadow-sm print:hidden">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Printable Lab Report Preview
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Optionally add your name or class below, then download a PDF or print.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              aria-live="polite"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              {pdfSaved ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>PDF saved</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{isExportingPdf ? 'Building PDF...' : 'Download PDF'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Printable Lab Sheet */}
        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6 text-slate-900 print:border-0 print:rounded-none print:shadow-none print:p-0">
          {/* Sheet Header */}
          <header className="border-b border-slate-300 pb-4 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h1
                  id="lab-report-title"
                  className="text-xl sm:text-2xl font-bold text-slate-950 tracking-tight"
                >
                  DNA to Protein Lab — Summary Sheet
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  Sample: {sequenceTitle} · Date: {formattedDate}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                Standard 64-codon genetic code
              </span>
            </div>

            {/* Student / Class fill-in row (interactive on screen, clean ruled lines in print) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <label className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 shrink-0">
                  Student:
                </span>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Optional name"
                  className="flex-1 min-h-[44px] px-2 py-1 text-sm text-slate-900 rounded border-b border-slate-300 focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 print:placeholder:text-transparent"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 shrink-0">
                  Class / Section:
                </span>
                <input
                  type="text"
                  value={classPeriod}
                  onChange={(e) => setClassPeriod(e.target.value)}
                  placeholder="Optional class"
                  className="flex-1 min-h-[44px] px-2 py-1 text-sm text-slate-900 rounded border-b border-slate-300 focus:border-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 print:placeholder:text-transparent"
                />
              </label>
            </div>
          </header>

          {/* 1. DNA Strands & 2. mRNA */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-sm font-bold text-slate-950 border-b border-slate-200 pb-1">
              1. DNA Strands &amp; Transcription (mRNA)
            </h2>
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 items-baseline">
                <span className="font-semibold text-slate-700">
                  DNA coding (5&prime;&rarr;3&prime;):
                </span>
                <span className="font-mono tracking-wider text-slate-950 break-all">
                  5&prime;-{translation.dna}-3&prime;{' '}
                  <span className="font-sans text-xs text-slate-500 tabular-nums">
                    ({translation.dna.length} bases · {gcStats.gcPercent.toFixed(1)}% GC,{' '}
                    {gcStats.gcCount} G/C &amp; {gcStats.atCount} A/T)
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 items-baseline">
                <span className="font-semibold text-slate-700">
                  DNA template (3&prime;&rarr;5&prime;):
                </span>
                <span className="font-mono tracking-wider text-slate-800 break-all">
                  3&prime;-{translation.template}-5&prime;
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 items-baseline">
                <span className="font-semibold text-slate-700">
                  mRNA (5&prime;&rarr;3&prime;):
                </span>
                <span className="font-mono tracking-wider text-slate-950 break-all">
                  5&prime;-{translation.mrna}-3&prime;
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 items-baseline">
                <span className="font-semibold text-slate-700">Reading frame:</span>
                <span className="text-slate-800">
                  {translation.hasStartCodon ? (
                    <>
                      Starts at base {translation.startPosition1Based}:{' '}
                      <span className="font-mono font-semibold text-slate-950">
                        {translation.codons.map((c) => c.codon).join(' ')}
                        {translation.leftoverBases
                          ? ` + ${translation.leftoverBases}`
                          : ''}
                      </span>
                    </>
                  ) : (
                    translation.statusMessage
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 items-baseline">
                <span className="font-semibold text-slate-700">Restriction sites:</span>
                <span className="text-slate-800">
                  {restrictionSites.length > 0 ? (
                    <>
                      {restrictionSites
                        .map(
                          (s) =>
                            `${s.enzyme.name} (${s.enzyme.cutNotation} at bp ${s.startPosition1Based})`,
                        )
                        .join(', ')}{' '}
                      <span className="text-slate-500 font-mono text-xs tabular-nums">
                        · Digest: {digestFragments.map((f) => `${f.lengthBp} bp`).join(' + ')}
                      </span>
                    </>
                  ) : (
                    'None matched in 16-enzyme library'
                  )}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Protein Chain */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-sm font-bold text-slate-950 border-b border-slate-200 pb-1">
              2. Translated Protein Chain
            </h2>

            {translation.hasStartCodon ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div>
                    <span className="text-slate-600 block text-xs">
                      3-letter sequence
                    </span>
                    <span className="font-semibold text-slate-950 break-words">
                      {proteinThree}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 block text-xs">
                      1-letter sequence · Stop status
                    </span>
                    <span className="font-mono font-semibold text-slate-950">
                      {proteinOne}
                    </span>
                    <span className="text-slate-600 ml-2 text-xs">
                      (
                      {translation.reachedStopCodon
                        ? `stopped at ${translation.stopCodon?.codon}`
                        : 'no stop codon reached'}
                      )
                    </span>
                  </div>
                  {proteinProps && (
                    <div className="sm:col-span-2 pt-2 border-t border-slate-200 text-xs text-slate-700 tabular-nums">
                      <strong>Biophysical summary:</strong> {proteinProps.residueCount} residues ·{' '}
                      {proteinProps.molecularWeightDa >= 1000
                        ? `${proteinProps.molecularWeightKda.toFixed(2)} kDa`
                        : `${proteinProps.molecularWeightDa.toFixed(1)} Da`}{' '}
                      · Est. pI {proteinProps.isoelectricPoint.toFixed(2)} · Net charge (pH 7.4):{' '}
                      {proteinProps.netChargeAtPh74 > 0 ? '+' : ''}
                      {proteinProps.netChargeAtPh74.toFixed(2)}
                    </div>
                  )}
                </div>

                {/* Stacked codon breakdown on small phones (no sideways scroll) */}
                <div className="sm:hidden print:hidden space-y-2">
                  {translation.codons.map((c) => (
                    <div
                      key={`${c.codonIndex}-${c.rnaStartIndex}`}
                      className="rounded-lg border border-slate-200 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          #{c.codonIndex} · DNA {c.dnaCodon} → mRNA {c.codon}
                        </span>
                        <span className="font-mono text-slate-700">
                          {c.entry.three} ({c.entry.one})
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-slate-600">
                        <span className="font-medium text-slate-900">{c.entry.name}</span>
                        <span>{AMINO_GROUP_VISUALS[c.entry.group].label}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Codon-by-codon table (sm+ and print) */}
                <div className="hidden sm:block print:block">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 text-slate-600">
                        <th className="py-1.5 pr-3 font-semibold">Codon #</th>
                        <th className="py-1.5 pr-3 font-semibold">DNA</th>
                        <th className="py-1.5 pr-3 font-semibold">mRNA</th>
                        <th className="py-1.5 pr-3 font-semibold">Amino acid</th>
                        <th className="py-1.5 pr-3 font-semibold">Code</th>
                        <th className="py-1.5 font-semibold">Chemical group</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {translation.codons.map((c) => (
                        <tr key={`${c.codonIndex}-${c.rnaStartIndex}`}>
                          <td className="py-1.5 pr-3 font-mono tabular-nums text-slate-600">
                            {c.codonIndex}
                          </td>
                          <td className="py-1.5 pr-3 font-mono">{c.dnaCodon}</td>
                          <td className="py-1.5 pr-3 font-mono font-semibold">
                            {c.codon}
                          </td>
                          <td className="py-1.5 pr-3 font-medium text-slate-900">
                            {c.entry.name}
                          </td>
                          <td className="py-1.5 pr-3 font-mono">
                            {c.entry.three} ({c.entry.one})
                          </td>
                          <td className="py-1.5 text-slate-700">
                            {AMINO_GROUP_VISUALS[c.entry.group].label}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-700">{translation.statusMessage}</p>
            )}
          </section>

          {/* 3. Mutation Analysis */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-sm font-bold text-slate-950 border-b border-slate-200 pb-1">
              3. Mutation Analysis
            </h2>

            {mutationComparison ? (
              <div className="space-y-3 text-xs sm:text-sm">
                <div className="rounded-lg border border-slate-300 bg-slate-50 text-slate-900 px-3.5 py-2.5 space-y-1">
                  <div className="font-bold">
                    {MUTATION_STYLES[mutationComparison.classification].symbol}{' '}
                    Classification: {mutationComparison.label}
                  </div>
                  <p className="text-xs sm:text-sm">
                    <strong>Edit made:</strong> {describeOperation(mutationComparison)}
                  </p>
                  <p className="text-xs sm:text-sm">{mutationComparison.summary}</p>
                  {mutationComparison.sickleCellNote && (
                    <p className="text-xs sm:text-sm font-medium pt-1 border-t border-amber-300/60">
                      {mutationComparison.sickleCellNote}
                    </p>
                  )}
                  {rflpDiff && (
                    <p className="text-xs sm:text-sm pt-1 border-t border-slate-200">
                      <strong>RFLP site impact:</strong>{' '}
                      {rflpDiff.lost.length > 0 &&
                        `Destroyed ${rflpDiff.lost.map((s) => `${s.enzyme.name} (${s.matchedSequence})`).join(', ')}. `}
                      {rflpDiff.gained.length > 0 &&
                        `Created ${rflpDiff.gained.map((s) => `${s.enzyme.name} (${s.matchedSequence})`).join(', ')}.`}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                    <div className="font-bold text-slate-900">Original</div>
                    <div className="font-mono break-all text-slate-700">
                      DNA: {mutationComparison.originalDna}
                    </div>
                    <div className="font-mono break-all text-slate-700">
                      mRNA:{' '}
                      {mutationComparison.original.hasStartCodon
                        ? `${mutationComparison.original.codons.map((c) => c.codon).join(' ')}${mutationComparison.original.leftoverBases ? ` + ${mutationComparison.original.leftoverBases}` : ''}`
                        : mutationComparison.original.mrna}
                    </div>
                    <div className="text-slate-900">
                      <strong>Protein:</strong>{' '}
                      {mutationComparison.original.hasStartCodon
                        ? `${formatProteinThree(mutationComparison.original)} (${mutationComparison.original.reachedStopCodon ? `stop ${mutationComparison.original.stopCodon?.codon}` : 'no stop reached'})`
                        : 'No protein'}
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                    <div className="font-bold text-slate-900">Mutated</div>
                    <div className="font-mono break-all text-slate-700">
                      DNA: {mutationComparison.mutatedDna}
                    </div>
                    <div className="font-mono break-all text-slate-700">
                      mRNA:{' '}
                      {mutationComparison.mutated.hasStartCodon
                        ? `${mutationComparison.mutated.codons.map((c) => c.codon).join(' ')}${mutationComparison.mutated.leftoverBases ? ` + ${mutationComparison.mutated.leftoverBases}` : ''}`
                        : mutationComparison.mutated.mrna}
                    </div>
                    <div className="text-slate-900">
                      <strong>Protein:</strong>{' '}
                      {mutationComparison.mutated.hasStartCodon
                        ? `${formatProteinThree(mutationComparison.mutated)} (${mutationComparison.mutated.reachedStopCodon ? `stop ${mutationComparison.mutated.stopCodon?.codon}` : 'no stop reached'})`
                        : 'No protein'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-slate-600">
                No mutation has been applied yet. Close this sheet and tap a base in
                Section 4 (Mutation Mode) to include a side-by-side mutation analysis on
                this report.
              </p>
            )}
          </section>

          <footer className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>
              Generated by DNA to Protein Lab v0.1 (standard nuclear genetic code; no
              introns or protein folding modeled).
            </span>
          </footer>
        </article>
      </div>
    </div>
  );
}
