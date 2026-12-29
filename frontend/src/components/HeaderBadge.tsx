import { BfsStep, GraphPreset } from '../bfs/types';

interface HeaderBadgeProps {
  preset: GraphPreset;
  startId: string;
  step: BfsStep;
  totalSteps: number;
}

export function HeaderBadge({ preset, startId, step, totalSteps }: HeaderBadgeProps) {
  return (
    <header className="pointer-events-none fixed left-4 top-4 sm:left-6 sm:top-5 z-20 max-w-[min(360px,84vw)]">
      <div className="rounded-lg bg-[#f8fafc]/92 border border-slate-300/80 px-4 py-3 shadow-sm">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-[var(--font-display)] text-base sm:text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            Breadth-First Search
          </h1>
          <span className="font-mono text-[11px] font-medium text-[#0f4c5c] tabular-nums whitespace-nowrap shrink-0">
            Step {step.index}/{totalSteps - 1}
          </span>
        </div>

        <p className="mt-0.5 text-[11px] text-slate-600">
          {preset.name}
          <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
          Start {startId}
          <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
          Level {step.currentLevel}
        </p>

        <div className="mt-2 pt-2 border-t border-slate-200/90">
          <p className="text-xs font-semibold text-slate-900 leading-snug">
            {step.title}
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-600 leading-relaxed">
            {step.detail}
          </p>
        </div>

        {/* Clean static color legend with explicit text labels (no hue-only signaling) */}
        <div className="mt-2.5 pt-2 border-t border-slate-200/90 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-medium text-slate-700">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-slate-400" aria-hidden="true" />
            Unvisited
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
            Queued
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-sky-600" aria-hidden="true" />
            Visiting
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-600" aria-hidden="true" />
            Visited
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="inline-block w-2.5 h-1.5 rounded-sm bg-amber-500" aria-hidden="true" />
            Backtrack
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="inline-block w-2.5 h-1.5 rounded-sm bg-indigo-500" aria-hidden="true" />
            Cross Edge
          </span>
        </div>
      </div>
    </header>
  );
}
