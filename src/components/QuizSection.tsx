import { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { QUIZ_QUESTIONS } from '../biology.ts';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function QuizSection() {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const answeredCount = Object.keys(answers).length;
  const correctCount = QUIZ_QUESTIONS.reduce((acc, q) => {
    return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);

  const handleSelect = (questionId: number, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleReset = () => {
    setAnswers({});
  };

  return (
    <section
      id="quiz"
      aria-labelledby="quiz-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="quiz-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            5. Quick Check (5 Questions)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Test your understanding of transcription, translation, and mutations. Pick an
            answer to see a plain-language explanation right away.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums">
            {answeredCount}/{QUIZ_QUESTIONS.length} answered · {correctCount} correct
          </span>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Try again</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {QUIZ_QUESTIONS.map((q) => {
          const picked = answers[q.id];
          const isAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <article
              key={q.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3"
            >
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {q.id}. {q.question}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {q.options.map((opt, idx) => {
                  const isThisPicked = picked === idx;
                  const isThisCorrect = idx === q.correctIndex;

                  let buttonClasses =
                    'bg-white dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
                  if (isAnswered) {
                    if (isThisCorrect) {
                      buttonClasses =
                        'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 border-emerald-500 font-semibold';
                    } else if (isThisPicked) {
                      buttonClasses =
                        'bg-red-50 dark:bg-red-950/50 text-red-950 dark:text-red-100 border-red-400 dark:border-red-700';
                    } else {
                      buttonClasses =
                        'bg-slate-50/70 dark:bg-slate-950/40 text-slate-500 dark:text-slate-500 border-slate-200 dark:border-slate-800';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelect(q.id, idx)}
                      aria-pressed={isThisPicked}
                      className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 text-left text-sm rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${buttonClasses}`}
                    >
                      <span className="font-mono text-xs font-semibold w-6 h-6 rounded flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  className={`flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-sm border ${
                    isCorrect
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                      : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                  }`}
                  role="status"
                >
                  {isCorrect ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <p className="leading-relaxed">
                    <strong className="font-semibold">
                      {isCorrect ? 'Correct. ' : 'Not quite. '}
                    </strong>
                    {q.explanation}
                  </p>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
