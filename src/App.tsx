import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import {
  CODON_TABLE,
  READY_EXAMPLES,
  formatProteinOne,
  formatProteinThree,
  getTemplateStrand,
  translateDna,
  validateDnaStrand,
} from './biology.ts';
import { MutationSection } from './components/MutationSection.tsx';
import { ProteinViewer } from './components/ProteinViewer.tsx';
import { QuizSection } from './components/QuizSection.tsx';
import { TranscriptionSection } from './components/TranscriptionSection.tsx';

const RNA_BASES_ORDER = ['U', 'C', 'A', 'G'] as const;

export default function App() {
  const [rawInput, setRawInput] = useState<string>(READY_EXAMPLES[0].dna);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedBead, setSelectedBead] = useState<number | null>(null);
  const [showCodonTable, setShowCodonTable] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const validation = useMemo(() => validateDnaStrand(rawInput), [rawInput]);

  const translation = useMemo(() => {
    if (!validation.valid) return null;
    return translateDna(validation.cleaned);
  }, [validation]);

  // Step-by-step transcription playback state
  const [transcribedCount, setTranscribedCount] = useState<number>(
    READY_EXAMPLES[0].dna.length,
  );
  const [isPlaying, setIsPlaying] = useState(false);

  // Sync transcription count cleanly whenever valid DNA changes
  const activeDna = validation.valid ? validation.cleaned : '';
  const [lastValidDna, setLastValidDna] = useState<string>(activeDna);
  if (activeDna !== lastValidDna) {
    setLastValidDna(activeDna);
    setTranscribedCount(activeDna.length);
    setIsPlaying(false);
    setSelectedBead(null);
  }

  useEffect(() => {
    if (!isPlaying || !translation) return;
    if (transcribedCount >= translation.dna.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setTranscribedCount((c) => Math.min(c + 1, translation.dna.length));
    }, 260);
    return () => window.clearTimeout(timer);
  }, [isPlaying, transcribedCount, translation]);

  const handlePlay = () => {
    if (!translation) return;
    if (transcribedCount >= translation.dna.length) {
      setTranscribedCount(1);
    }
    setIsPlaying(true);
  };

  const handlePause = () => setIsPlaying(false);

  const handleStep = () => {
    if (!translation) return;
    setIsPlaying(false);
    setTranscribedCount((c) => Math.min(c + 1, translation.dna.length));
  };

  const handleResetTranscription = () => {
    setIsPlaying(false);
    setTranscribedCount(0);
  };

  const handleShowAllTranscription = () => {
    if (!translation) return;
    setIsPlaying(false);
    setTranscribedCount(translation.dna.length);
  };

  const handlePickExample = (dna: string) => {
    setRawInput(dna);
  };

  const handleCopyDna = async () => {
    const textToCopy = validation.valid ? validation.cleaned : rawInput.trim();
    if (!textToCopy) return;

    let didCopy = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy) {
      const helper = document.createElement('textarea');
      helper.value = textToCopy;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        didCopy = document.execCommand('copy');
      } finally {
        document.body.removeChild(helper);
      }
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  const templatePreview = validation.valid
    ? getTemplateStrand(validation.cleaned)
    : '';

  const activeExample = READY_EXAMPLES.find(
    (ex) => validation.valid && ex.dna === validation.cleaned,
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: strict 3-zone single-row contract */}
      <header className="sticky top-0 z-30 bg-white/95 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#input"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DNA to Protein Lab
          </a>

          <nav
            aria-label="Lab sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#input"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Input
            </a>
            <a
              href="#transcribe"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Transcribe
            </a>
            <a
              href="#translate"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Translate
            </a>
            <a
              href="#mutate"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mutate
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#quiz"
              className="inline-flex items-center justify-center min-h-[44px] px-4 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Quick Check
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
        {/* Intro */}
        <section className="max-w-3xl space-y-2.5">
          <h1
            className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Turn a DNA strand into mRNA and a protein, then test one mutation
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Type or pick a DNA sequence below. Watch transcription copy it into mRNA, see
            the ribosome build a 3D amino-acid chain using the standard 64-codon table,
            and tap any letter to see what a single mutation does.
          </p>
          <p className="text-xs text-slate-500">
            Simplification note: Real eukaryotic genes also contain introns that are
            spliced out before translation, and finished proteins fold into complex 3D
            shapes.
          </p>
        </section>

        {/* Step 1: DNA Input */}
        <section
          id="input"
          aria-labelledby="input-heading"
          className="scroll-mt-20 space-y-5"
        >
          <div className="max-w-2xl">
            <h2
              id="input-heading"
              className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
            >
              1. Enter or pick a DNA coding strand
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Enter the <strong className="font-semibold text-slate-800">coding strand</strong>{' '}
              from 5&prime; to 3&prime; using A, C, G, and T. Upper or lower case and
              spaces are fine. Beneath it, the app builds the matching{' '}
              <strong className="font-semibold text-slate-800">template strand</strong>{' '}
              (3&prime; to 5&prime;, where A pairs with T and C pairs with G).
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
            {/* 4 Ready Examples */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Ready examples (tap to load):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {READY_EXAMPLES.map((ex) => {
                  const isActive = validation.valid && validation.cleaned === ex.dna;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handlePickExample(ex.dna)}
                      aria-pressed={isActive}
                      className={`min-h-[44px] text-left px-3.5 py-2.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                        isActive
                          ? 'bg-sky-50 border-sky-600 text-slate-950'
                          : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-sm font-semibold leading-snug">
                        {ex.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                        {ex.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
              {activeExample && (
                <p className="text-xs text-sky-900 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                  {activeExample.hint}
                </p>
              )}
            </div>

            {/* Text input */}
            <div className="space-y-2">
              <label
                htmlFor="dna-input"
                className="block text-sm font-semibold text-slate-800"
              >
                DNA coding strand (5&prime; &rarr; 3&prime;)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="dna-input"
                  type="text"
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  spellCheck={false}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  placeholder="Example: ATGGCCTAA"
                  aria-invalid={!validation.valid}
                  aria-describedby="dna-input-help"
                  className={`flex-1 min-h-[48px] px-3.5 py-2.5 font-mono text-base tracking-wider rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    validation.valid
                      ? 'border-slate-300 focus:border-sky-600 focus:ring-sky-600/20'
                      : 'border-red-500 focus:border-red-600 focus:ring-red-600/20'
                  }`}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyDna}
                    disabled={rawInput.trim().length === 0}
                    aria-live="polite"
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-sky-600 ${
                      copied
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copy DNA</span>
                      </>
                    )}
                  </button>
                  {rawInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawInput('');
                        setCopied(false);
                      }}
                      className="min-h-[48px] px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div id="dna-input-help">
                {!validation.valid ? (
                  <p
                    className="text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                    role="alert"
                  >
                    {validation.error}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 tabular-nums">
                    {validation.cleaned.length} bases valid · Spaces ignored, lowercase
                    converted to uppercase automatically.
                  </p>
                )}
              </div>
            </div>

            {/* Template strand shown directly under the input */}
            {validation.valid && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    Matching DNA template strand (3&prime; &rarr; 5&prime;)
                  </span>
                  <span className="text-slate-500">Base-pair complement: A&harr;T, C&harr;G</span>
                </div>
                <div className="font-mono text-sm tracking-wider text-slate-800 break-all leading-relaxed">
                  <span className="text-slate-500 mr-2 select-none">3&prime;</span>
                  {templatePreview}
                  <span className="text-slate-500 ml-2 select-none">5&prime;</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Steps 2, 3, and 4 require a valid DNA strand */}
        {translation && (
          <>
            {/* Step 2: Transcription */}
            <TranscriptionSection
              translation={translation}
              transcribedCount={transcribedCount}
              isPlaying={isPlaying}
              onPlay={handlePlay}
              onPause={handlePause}
              onStep={handleStep}
              onReset={handleResetTranscription}
              onShowAll={handleShowAllTranscription}
            />

            {/* Step 3: Translation & 3D/2D Protein Viewer */}
            <section
              id="translate"
              aria-labelledby="translate-heading"
              className="scroll-mt-20 space-y-5"
            >
              <div className="max-w-2xl">
                <h2
                  id="translate-heading"
                  className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
                >
                  3. Translation: mRNA to Protein
                </h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  In <strong className="font-semibold text-slate-800">translation</strong>,
                  a ribosome reads mRNA in 3-letter groups called{' '}
                  <strong className="font-semibold text-slate-800">codons</strong>. It
                  begins at the first <span className="font-mono font-semibold">AUG</span>{' '}
                  (Methionine), links matching{' '}
                  <strong className="font-semibold text-slate-800">amino acids</strong>{' '}
                  into a chain, and stops at{' '}
                  <span className="font-mono font-semibold">UAA</span>,{' '}
                  <span className="font-mono font-semibold">UAG</span>, or{' '}
                  <span className="font-mono font-semibold">UGA</span>.
                </p>
              </div>

              {/* Translation summary bar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                {translation.hasStartCodon ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-sm text-slate-700">
                        <span className="font-semibold text-slate-900">
                          Starts at base {translation.startPosition1Based}:
                        </span>{' '}
                        <span className="font-mono text-slate-900">
                          {translation.codons.map((c) => c.codon).join(' ')}
                        </span>
                        {translation.leftoverBases && (
                          <span className="font-mono text-amber-800 font-semibold">
                            {' '}
                            + {translation.leftoverBases}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-600">
                        {translation.reachedStopCodon
                          ? `Stop codon: ${translation.stopCodon?.codon}`
                          : 'No stop codon reached'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-slate-500 mr-1.5">3-letter chain:</span>
                        <span className="font-semibold text-slate-950">
                          {formatProteinThree(translation)}
                        </span>
                        <span className="text-slate-600">
                          {translation.reachedStopCodon
                            ? ', then stop'
                            : ', no stop codon reached'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 mr-1.5">1-letter code:</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatProteinOne(translation)}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-slate-900">
                    {translation.statusMessage}
                  </p>
                )}
              </div>

              {/* 3D / 2D Protein Bead Viewer */}
              <ProteinViewer
                aminoAcids={translation.aminoAcids}
                reachedStopCodon={translation.reachedStopCodon}
                stopCodon={translation.stopCodon}
                hasStartCodon={translation.hasStartCodon}
                statusMessage={translation.statusMessage}
                leftoverBases={translation.leftoverBases}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                selectedIndex={selectedBead}
                onSelectBead={setSelectedBead}
              />

              {/* Collapsible Standard 64-Codon Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCodonTable((v) => !v)}
                  aria-expanded={showCodonTable}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <span>Standard 64-codon table reference</span>
                  {showCodonTable ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  )}
                </button>

                {showCodonTable && (
                  <div className="px-4 pb-4 border-t border-slate-200 pt-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {RNA_BASES_ORDER.map((first) => (
                        <div
                          key={first}
                          className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-1.5"
                        >
                          <div className="text-xs font-bold text-slate-700 border-b border-slate-200 pb-1">
                            Starts with {first}
                          </div>
                          <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-xs tabular-nums">
                            {RNA_BASES_ORDER.flatMap((second) =>
                              RNA_BASES_ORDER.map((third) => {
                                const key = `${first}${second}${third}`;
                                const entry = CODON_TABLE[key];
                                const isActiveCodon = translation.codons.some(
                                  (c) => c.codon === key,
                                );
                                return (
                                  <div
                                    key={key}
                                    className={`flex items-center justify-between px-1.5 py-0.5 rounded ${
                                      isActiveCodon
                                        ? 'bg-sky-100 text-sky-950 font-semibold'
                                        : 'text-slate-700'
                                    }`}
                                  >
                                    <span>{key}</span>
                                    <span>
                                      {entry.isStop
                                        ? 'Stop'
                                        : `${entry.three} (${entry.one})`}
                                    </span>
                                  </div>
                                );
                              }),
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Step 4: Mutation Mode */}
            <MutationSection
              dna={translation.dna}
              originalTranslation={translation}
            />
          </>
        )}

        {/* Step 5: 5-Question Check */}
        <QuizSection />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>DNA to Protein Lab v0.1 · Standard genetic code</span>
          <span>Offline-ready · No accounts, no tracking · MIT License</span>
        </div>
      </footer>
    </div>
  );
}
