import { ChevronDown, ExternalLink, Play } from 'lucide-react';
import { WATCH_IT_HAPPEN_CONTENT } from '../learnContent.ts';

export function WatchItHappenPanel() {
  return (
    <details className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <summary className="list-none cursor-pointer select-none min-h-[44px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 bg-sky-50/70 dark:bg-sky-950/35 hover:bg-sky-50 dark:hover:bg-sky-950/55 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2.5 min-w-0">
          <Play
            className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0"
            aria-hidden="true"
          />
          <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {WATCH_IT_HAPPEN_CONTENT.summary}
          </span>
        </span>
        <ChevronDown
          className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0 transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="px-4 sm:px-5 py-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {WATCH_IT_HAPPEN_CONTENT.intro}
        </p>

        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {WATCH_IT_HAPPEN_CONTENT.links.map((item) => (
            <li key={item.url} className="py-2.5 first:pt-0 last:pb-0 min-w-0">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -mx-2 rounded-lg text-sm font-semibold text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              >
                <span>{item.title}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {item.sourceAndLength}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mt-0.5">
                {item.description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
