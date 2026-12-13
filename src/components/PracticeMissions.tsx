import { useState } from 'react';
import { ArrowDown, CheckCircle2, HelpCircle } from 'lucide-react';
import {
  PRACTICE_SCENARIOS,
  type CurriculumLevel,
  type PracticeScenario,
} from '../biology.ts';

interface PracticeMissionsProps {
  activeScenarioId: string | null;
  solvedIds: ReadonlySet<string>;
  isActiveSolvedNow: boolean;
  onSelectScenario: (scenario: PracticeScenario) => void;
}

type LevelFilter = 'all' | CurriculumLevel;

export function PracticeMissions({
  activeScenarioId,
  solvedIds,
  isActiveSolvedNow,
  onSelectScenario,
}: PracticeMissionsProps) {
  const [filter, setFilter] = useState<LevelFilter>('all');
  const [showHint, setShowHint] = useState(false);

  const visibleScenarios =
    filter === 'all'
      ? PRACTICE_SCENARIOS
      : PRACTICE_SCENARIOS.filter((s) => s.level === filter);

  const activeScenario =
    PRACTICE_SCENARIOS.find((s) => s.id === activeScenarioId) ?? null;

  const solvedCount = solvedIds.size;
  const totalCount = PRACTICE_SCENARIOS.length;

  const handleSelect = (scenario: PracticeScenario) => {
    setShowHint(false);
    onSelectScenario(scenario);
  };

  return (
    <section
      id="scenarios"
      aria-labelledby="scenarios-heading"
      className="scroll-mt-20 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2
            id="scenarios-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            Guided Practice Scenarios
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Learn by practising real human genetics and modern biotechnology cases aligned
            to high school (AP Biology Unit 6, NGSS) and college molecular biology. Load a
            mission, inspect the highlighted start codon, and complete the target edit in
            Mutation Mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
            {solvedCount} of {totalCount} solved
          </span>

          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg"
            role="group"
            aria-label="Filter scenarios by curriculum level"
          >
            {(
              [
                { id: 'all', label: 'All (6)' },
                { id: 'high-school', label: 'High School / AP' },
                { id: 'college', label: 'College / Clinical' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={filter === tab.id}
                className={`min-h-[44px] min-w-[44px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div
        className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={solvedCount}
        aria-valuemin={0}
        aria-valuemax={totalCount}
        aria-label="Practice scenarios completed"
      >
        <div
          className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-200"
          style={{ width: `${(solvedCount / totalCount) * 100}%` }}
        />
      </div>

      {/* Scenario Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {visibleScenarios.map((scenario) => {
          const isActive = scenario.id === activeScenarioId;
          const isSolved = solvedIds.has(scenario.id);
          return (
            <button
              key={scenario.id}
              type="button"
              onClick={() => handleSelect(scenario)}
              aria-pressed={isActive}
              className={`text-left flex flex-col justify-between gap-3 p-4 rounded-xl border transition-colors min-h-[124px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                isActive
                  ? 'bg-sky-50/70 dark:bg-sky-950/50 border-sky-600 dark:border-sky-500 ring-1 ring-sky-600/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    {scenario.geneTag} · {scenario.standards}
                  </span>
                  {isSolved && (
                    <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-semibold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Solved</span>
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {scenario.title}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {scenario.missionPrompt}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  {scenario.level === 'high-school'
                    ? 'High School / AP Bio'
                    : 'College / Clinical'}
                </span>
                <span
                  className={`font-semibold ${
                    isActive
                      ? 'text-sky-800 dark:text-sky-300'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isActive ? 'Active mission' : 'Load scenario →'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Mission Brief */}
      {activeScenario && (
        <div
          className={`rounded-xl border p-4 sm:p-5 space-y-3.5 transition-colors ${
            isActiveSolvedNow || solvedIds.has(activeScenario.id)
              ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700'
              : 'bg-white dark:bg-slate-900 border-sky-300 dark:border-sky-700'
          }`}
          role="region"
          aria-label="Active practice mission"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Active mission: {activeScenario.title}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeScenario.geneTag}</span>
                <span aria-hidden="true">·</span>
                <span>{activeScenario.standards}</span>
              </div>

              <p className="text-sm sm:text-base font-semibold text-slate-950 dark:text-white leading-relaxed">
                {activeScenario.missionPrompt}
              </p>

              {activeScenario.sequenceNote && (
                <p className="text-xs text-slate-600 dark:text-slate-400">{activeScenario.sequenceNote}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                aria-expanded={showHint}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
              >
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
                <span>{showHint ? 'Hide hint' : 'Show hint'}</span>
              </button>

              <a
                href="#mutate"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-4 text-xs font-semibold text-white bg-sky-700 dark:bg-sky-600 rounded-lg hover:bg-sky-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              >
                <span>Practice in Mutation Mode</span>
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {showHint && (
            <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 bg-white/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2.5">
              <strong className="font-semibold text-slate-950 dark:text-white">Hint: </strong>
              {activeScenario.hint}
            </p>
          )}

          {(isActiveSolvedNow || solvedIds.has(activeScenario.id)) && (
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 px-4 py-3 space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>
                  {isActiveSolvedNow
                    ? 'Mission complete! You recreated the target mutation.'
                    : 'Mission solved — Modern Biology Takeaway'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeScenario.modernBiologyNote}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
