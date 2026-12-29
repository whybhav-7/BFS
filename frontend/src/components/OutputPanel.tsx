import { useState } from 'react';
import { Check, Copy, Leaf, RotateCcw, X } from 'lucide-react';
import { buildSpanningTree, formatOutputSequence } from '../bfs/engine';
import { BfsStep, GraphPreset, SpanningTreeNode } from '../bfs/types';

interface OutputPanelProps {
  preset: GraphPreset;
  startId: string;
  step: BfsStep;
  visible: boolean;
  onDismiss: () => void;
  onShow: () => void;
  onReplay: () => void;
}

/**
 * Renders the full BFS Output as an organic Base → Branch → Leaf tree
 * with live nutrient status, backtracking path callout, and exact queue sequence.
 */
function OutputTree({
  tree,
  latestId,
  backtrackSet,
}: {
  tree: SpanningTreeNode;
  latestId: string | null;
  backtrackSet: Set<string>;
}) {
  const renderBranch = (
    node: SpanningTreeNode,
    prefix: string,
    isLast: boolean,
    isRoot: boolean,
  ) => {
    const connector = isRoot ? '' : isLast ? '└─ ' : '├─ ';
    const nextPrefix = isRoot ? '' : prefix + (isLast ? '   ' : '│  ');
    const isLatest = node.id === latestId;
    const isBacktrack = backtrackSet.has(node.id);
    const roleLabel =
      node.role === 'base' ? 'Base' : node.role === 'leaf' ? 'Leaf' : 'Branch';

    const statusText =
      node.status === 'visited'
        ? node.visitOrder !== null
          ? `#${node.visitOrder} · fed`
          : 'fed'
        : node.status === 'visiting'
          ? `#${node.visitOrder} · active`
          : node.status === 'queued'
            ? 'queued'
            : 'waiting';

    const colorClass =
      node.status === 'visiting' || isLatest
        ? 'text-sky-800 font-semibold'
        : node.status === 'visited'
          ? 'text-emerald-900 font-medium'
          : node.status === 'queued'
            ? 'text-amber-900'
            : 'text-slate-500';

    return (
      <div key={node.id}>
        <div
          className={`flex items-center justify-between gap-2 text-[11px] font-mono leading-snug rounded px-1 py-0.5 ${
            isBacktrack ? 'bg-amber-100/85' : isLatest ? 'bg-sky-50' : ''
          }`}
        >
          <div className="flex items-center min-w-0 whitespace-pre">
            <span className="text-slate-400 select-none" aria-hidden="true">
              {prefix}
              {connector}
            </span>
            <span className={`${colorClass} tabular-nums`}>{node.id}</span>
            <span className="ml-1.5 text-[10px] font-sans font-medium text-slate-500 inline-flex items-center gap-0.5">
              {node.role === 'leaf' && (
                <Leaf
                  className={`w-2.5 h-2.5 ${
                    node.status === 'visited'
                      ? 'text-emerald-600'
                      : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              )}
              {roleLabel}
            </span>
          </div>
          <span
            className={`text-[10px] tabular-nums whitespace-nowrap shrink-0 ${
              node.status === 'visited'
                ? 'text-emerald-700 font-semibold'
                : node.status === 'visiting'
                  ? 'text-sky-700 font-semibold'
                  : node.status === 'queued'
                    ? 'text-amber-700'
                    : 'text-slate-400'
            }`}
          >
            {statusText}
          </span>
        </div>
        {node.children.map((child, idx) =>
          renderBranch(child, nextPrefix, idx === node.children.length - 1, false),
        )}
      </div>
    );
  };

  return <div className="space-y-0.5">{renderBranch(tree, '', true, true)}</div>;
}

export function OutputPanel({
  preset,
  startId,
  step,
  visible,
  onDismiss,
  onShow,
  onReplay,
}: OutputPanelProps) {
  const [copied, setCopied] = useState(false);

  const totalVertices = preset.vertices.length;
  const visitedCount = step.visitedOrder.length;
  const isComplete = step.kind === 'complete';
  const sequenceText = formatOutputSequence(step.visitedOrder);
  const tree = buildSpanningTree(preset, startId, step);
  const lastVisitedId =
    !isComplete && visitedCount > 0 ? step.visitedOrder[visitedCount - 1] : null;
  const backtrackSet = new Set(step.backtrackPath ?? []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sequenceText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  if (!visible) {
    return (
      <div className="fixed right-4 top-4 sm:right-6 sm:top-5 z-20">
        <button
          type="button"
          onClick={onShow}
          className="rounded-lg border border-slate-300/90 bg-[#f8fafc]/96 px-3 py-1.5 text-xs font-semibold text-[#0f4c5c] shadow-sm hover:bg-white cursor-pointer whitespace-nowrap"
        >
          Show Output Tree ({visitedCount}/{totalVertices})
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={isComplete ? 'Final BFS Output Tree' : 'BFS Output Tree'}
      data-testid="bfs-output-panel"
      data-complete={isComplete ? 'true' : 'false'}
      className={`fixed right-4 top-4 sm:right-6 sm:top-5 z-20 w-[min(320px,calc(100vw-2rem))] max-h-[calc(100vh-14.5rem)] overflow-y-auto rounded-lg border px-4 py-3 shadow-sm ${
        isComplete
          ? 'bg-[#f8fafc]/98 border-emerald-600/70'
          : 'bg-[#f8fafc]/95 border-slate-300/90'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-[var(--font-display)] text-sm font-semibold text-slate-900 leading-tight">
            {isComplete ? 'Final Output Tree' : 'Nutrient Output Tree'}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
            <span>
              {visitedCount}/{totalVertices} fed
            </span>
            <span aria-hidden="true" className="mx-1.5 text-slate-400">
              ·
            </span>
            <span>
              {isComplete
                ? 'Queue empty'
                : step.queue.length > 0
                  ? `${step.queue.length} queued`
                  : 'Queue empty'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Hide output panel"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Live Backtrack banner when nutrients return from a finished branch/leaf */}
      {step.backtrackPath && step.backtrackPath.length > 1 && (
        <div
          data-testid="backtrack-callout"
          className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-950"
        >
          <span className="font-semibold">Backtrack: </span>
          <span className="font-mono font-medium tabular-nums">
            {step.backtrackPath.join(' → ')}
          </span>
        </div>
      )}

      {/* Hierarchical Base -> Branch -> Leaf Tree representation */}
      <div className="mt-2.5 rounded-md border border-slate-200 bg-white px-2 py-2">
        <OutputTree
          tree={tree}
          latestId={lastVisitedId}
          backtrackSet={backtrackSet}
        />
      </div>

      {/* Exact linear BFS output order */}
      <div
        className={`mt-2.5 pt-2 border-t border-slate-200/90 text-[11px] ${
          isComplete ? 'text-emerald-950' : 'text-slate-700'
        }`}
      >
        <div className="font-medium text-slate-500">Queue visit order</div>
        <p
          data-testid="bfs-output-sequence"
          className="mt-0.5 font-mono font-semibold leading-relaxed tabular-nums break-words"
        >
          {sequenceText || 'None yet'}
        </p>
      </div>

      {/* Actions when every branch & leaf has received nutrients */}
      {isComplete && (
        <div className="mt-3 pt-2.5 border-t border-slate-200/90 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Output
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="flex-1 inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-[#0f4c5c] px-2.5 text-xs font-semibold text-white hover:bg-[#0a3946] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Replay
          </button>
        </div>
      )}
    </aside>
  );
}
