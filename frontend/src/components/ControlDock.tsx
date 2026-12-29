import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GitFork,
  Pause,
  Play,
  RotateCcw,
  Tag,
} from 'lucide-react';
import {
  BfsStep,
  CameraPreset,
  GraphPreset,
  LabelMode,
  VisualMode,
} from '../bfs/types';

interface ControlDockProps {
  presets: GraphPreset[];
  preset: GraphPreset;
  startId: string;
  step: BfsStep;
  totalSteps: number;
  isPlaying: boolean;
  speed: number;
  labelMode: LabelMode;
  visualMode: VisualMode;
  treeOnly: boolean;
  cameraPreset: CameraPreset;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onReset: () => void;
  onSeekStep: (index: number) => void;
  onSpeedChange: (speed: number) => void;
  onPresetChange: (presetId: string) => void;
  onStartChange: (vertexId: string) => void;
  onLabelModeChange: (mode: LabelMode) => void;
  onVisualModeChange: (mode: VisualMode) => void;
  onToggleTreeOnly: () => void;
  onCameraPreset: (cam: CameraPreset) => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: 'Hero' },
  { id: 'top', label: 'Top' },
  { id: 'queue', label: 'Queue' },
  { id: 'side', label: 'Side' },
];

const LABEL_OPTIONS: { id: LabelMode; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'vertices', label: 'Nodes' },
  { id: 'off', label: 'Off' },
];

export function ControlDock({
  presets,
  preset,
  startId,
  step,
  totalSteps,
  isPlaying,
  speed,
  labelMode,
  visualMode,
  treeOnly,
  cameraPreset,
  collapsed,
  onToggleCollapse,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onReset,
  onSeekStep,
  onSpeedChange,
  onPresetChange,
  onStartChange,
  onLabelModeChange,
  onVisualModeChange,
  onToggleTreeOnly,
  onCameraPreset,
}: ControlDockProps) {
  const maxStep = Math.max(0, totalSteps - 1);

  return (
    <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] flex flex-col items-center pointer-events-none">
      {/* Collapse / Expand toggle tab attached to top edge of dock */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-controls="bfs-control-dock"
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-300 bg-[#f8fafc] px-3 py-1 text-[11px] font-medium text-slate-700 hover:text-slate-900 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            Hide Controls
          </>
        )}
      </button>

      {/* Main collapsible control dock (solid rgba surface — zero backdrop-filter over WebGL) */}
      <section
        id="bfs-control-dock"
        aria-label="BFS traversal controls"
        className={`pointer-events-auto w-full rounded-xl border border-slate-300/90 bg-[#f8fafc]/96 shadow-md transition-transform duration-200 origin-bottom ${
          collapsed ? 'translate-y-[140%] pointer-events-none h-0 overflow-hidden border-0 py-0' : 'translate-y-0 px-3.5 sm:px-4 py-3'
        }`}
      >
        {/* Row 1: Output sequence & Live FIFO Queue readout */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200/90 text-xs">
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto">
            <span className="font-semibold text-slate-700 whitespace-nowrap shrink-0 tabular-nums">
              Output ({step.visitedOrder.length}/{preset.vertices.length}):
            </span>
            <span
              data-testid="visit-order-readout"
              className="font-mono text-[12px] font-medium text-emerald-800 tabular-nums whitespace-nowrap"
            >
              {step.visitedOrder.length > 0 ? step.visitedOrder.join(' → ') : 'None yet'}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0 overflow-x-auto sm:border-l sm:border-slate-200 sm:pl-3">
            <span className="font-semibold text-slate-700 whitespace-nowrap shrink-0">
              Queue:
            </span>
            <span
              data-testid="queue-readout"
              className="font-mono text-[12px] font-medium text-amber-800 tabular-nums whitespace-nowrap"
            >
              {step.queue.length > 0 ? `[ ${step.queue.join(', ')} ]` : 'Empty'}
            </span>
          </div>
        </div>

        {/* Row 2: Playback buttons + Scrubber + Speed */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset traversal"
              title="Reset (R)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStepBack}
              disabled={step.index <= 0}
              aria-label="Previous step"
              title="Step Back (←)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause traversal' : 'Play traversal'}
              title="Play / Pause (Space)"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0f4c5c] px-3 text-xs font-semibold text-white hover:bg-[#0a3946] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  {step.index >= maxStep ? 'Replay' : 'Play'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onStepForward}
              disabled={step.index >= maxStep}
              aria-label="Next step"
              title="Step Forward (→)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Timeline scrubber */}
          <div className="flex-1 min-w-[140px] flex items-center gap-2">
            <label htmlFor="bfs-step-scrubber" className="sr-only">
              Traversal step
            </label>
            <input
              id="bfs-step-scrubber"
              type="range"
              min={0}
              max={maxStep}
              value={step.index}
              onChange={(e) => onSeekStep(Number(e.target.value))}
              className="bfs-slider w-full"
            />
            <span className="font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap shrink-0">
              {step.index}/{maxStep}
            </span>
          </div>

          {/* Speed selector */}
          <div className="flex items-center gap-1.5 shrink-0">
            <label htmlFor="bfs-speed-select" className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
              Speed
            </label>
            <select
              id="bfs-speed-select"
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-mono text-slate-800 cursor-pointer"
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={1.5}>1.5×</option>
              <option value={2.5}>2.5×</option>
            </select>
          </div>
        </div>

        {/* Row 3: Graph preset, Start vertex, Labels mode, Tree filter, Camera views */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/90 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <label htmlFor="bfs-preset-select" className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
                Graph
              </label>
              <select
                id="bfs-preset-select"
                value={preset.id}
                onChange={(e) => onPresetChange(e.target.value)}
                className="h-7 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 cursor-pointer"
              >
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="bfs-start-select" className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
                Start
              </label>
              <select
                id="bfs-start-select"
                value={startId}
                onChange={(e) => onStartChange(e.target.value)}
                className="h-7 rounded-md border border-slate-300 bg-white px-2 text-xs font-mono font-medium text-slate-800 cursor-pointer"
              >
                {preset.vertices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id}
                  </option>
                ))}
              </select>
            </div>

            {/* Visual metaphor toggle: 3D Nutrient Tree vs Flat Level Table */}
            <div className="flex items-center gap-0.5 bg-slate-200/80 p-0.5 rounded-md" role="group" aria-label="Model style">
              <button
                type="button"
                onClick={() => onVisualModeChange('tree')}
                aria-pressed={visualMode === 'tree'}
                className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                  visualMode === 'tree'
                    ? 'bg-white text-emerald-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tree
              </button>
              <button
                type="button"
                onClick={() => onVisualModeChange('table')}
                aria-pressed={visualMode === 'table'}
                className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                  visualMode === 'table'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Table
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleTreeOnly}
              aria-pressed={treeOnly}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                treeOnly
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <GitFork className="w-3 h-3" aria-hidden="true" />
              Hide Cross
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Label visibility mode */}
            <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-md" role="group" aria-label="Label mode">
              <span className="pl-1.5 pr-0.5 text-slate-600" aria-hidden="true">
                <Tag className="w-3 h-3" />
              </span>
              {LABEL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onLabelModeChange(opt.id)}
                  aria-pressed={labelMode === opt.id}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Camera view presets */}
            <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-md" role="group" aria-label="Camera views">
              {CAMERA_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onCameraPreset(opt.id)}
                  aria-pressed={cameraPreset === opt.id}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
