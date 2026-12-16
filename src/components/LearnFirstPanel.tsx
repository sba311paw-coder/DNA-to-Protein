import { BookOpen, ChevronDown } from 'lucide-react';
import { LEARN_FIRST_CONTENT } from '../learnContent.ts';

export function LearnFirstPanel() {
  return (
    <details
      open
      className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      <summary className="list-none cursor-pointer select-none min-h-[44px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 bg-sky-50/70 dark:bg-sky-950/35 hover:bg-sky-50 dark:hover:bg-sky-950/55 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-600 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2.5 min-w-0">
          <BookOpen
            className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0"
            aria-hidden="true"
          />
          <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {LEARN_FIRST_CONTENT.summary}
          </span>
        </span>
        <ChevronDown
          className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0 transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="px-4 sm:px-5 py-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
        <ol className="list-decimal list-outside pl-5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {LEARN_FIRST_CONTENT.steps.map((step) => (
            <li key={step.title} className="pl-1">
              <strong className="font-semibold text-slate-950 dark:text-slate-50">
                {step.title}
              </strong>{' '}
              {step.body}
            </li>
          ))}
        </ol>

        <div className="pt-1">
          <a
            href={LEARN_FIRST_CONTENT.glossaryHref}
            className="inline-flex items-center min-h-[44px] px-3 -ml-3 rounded-lg text-sm font-semibold text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-sky-600"
          >
            {LEARN_FIRST_CONTENT.glossaryLinkLabel}
          </a>
        </div>
      </div>
    </details>
  );
}
