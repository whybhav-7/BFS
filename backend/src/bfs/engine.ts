import type {
  BfsEdgeSnapshot,
  BfsStep,
  BfsVertexSnapshot,
  BotanicalRole,
  GraphPreset,
  SpanningTreeNode,
} from './types.js';

export function makeEdgeKey(a: string, b: string): string {
  return a < b ? `${a}--${b}` : `${b}--${a}`;
}

export function buildAdjacencyList(preset: GraphPreset): Record<string, string[]> {
  const adjacency: Record<string, string[]> = {};
  for (const vertex of preset.vertices) {
    adjacency[vertex.id] = [];
  }
  for (const edge of preset.edges) {
    if (!adjacency[edge.from] || !adjacency[edge.to]) continue;
    if (!adjacency[edge.from].includes(edge.to)) {
      adjacency[edge.from].push(edge.to);
    }
    if (!adjacency[edge.to].includes(edge.from)) {
      adjacency[edge.to].push(edge.from);
    }
  }
  for (const id of Object.keys(adjacency)) {
    adjacency[id].sort((a, b) => a.localeCompare(b));
  }
  return adjacency;
}

function cloneVertices(
  vertices: Record<string, BfsVertexSnapshot>,
): Record<string, BfsVertexSnapshot> {
  const out: Record<string, BfsVertexSnapshot> = {};
  for (const [id, v] of Object.entries(vertices)) {
    out[id] = { ...v };
  }
  return out;
}

function cloneEdges(
  edges: Record<string, BfsEdgeSnapshot>,
): Record<string, BfsEdgeSnapshot> {
  const out: Record<string, BfsEdgeSnapshot> = {};
  for (const [key, e] of Object.entries(edges)) {
    out[key] = { ...e };
  }
  return out;
}

/**
 * Generates a deterministic, step-by-step Breadth-First Search trace
 * including botanical nutrient backtrack paths between consecutive queue items.
 */
export function generateBfsTrace(preset: GraphPreset, startId: string): BfsStep[] {
  const validStart = preset.vertices.some((v) => v.id === startId)
    ? startId
    : preset.defaultStartId;

  const adjacency = buildAdjacencyList(preset);

  const vertices: Record<string, BfsVertexSnapshot> = {};
  for (const v of preset.vertices) {
    vertices[v.id] = {
      status: 'unvisited',
      visitOrder: null,
      level: null,
      parentId: null,
    };
  }

  const edges: Record<string, BfsEdgeSnapshot> = {};
  for (const e of preset.edges) {
    const key = makeEdgeKey(e.from, e.to);
    edges[key] = {
      key,
      from: e.from,
      to: e.to,
      status: 'unexplored',
      directedFrom: null,
      directedTo: null,
    };
  }

  const steps: BfsStep[] = [];
  const queue: string[] = [];
  const visitedOrder: string[] = [];
  const discovered = new Set<string>();
  let currentMaxLevel = 0;

  const pushStep = (
    partial: Omit<
      BfsStep,
      | 'index'
      | 'queue'
      | 'visitedOrder'
      | 'maxLevel'
      | 'vertices'
      | 'edges'
      | 'backtrackPath'
      | 'backtrackEdgeKeys'
    > & {
      backtrackPath?: string[] | null;
      backtrackEdgeKeys?: string[];
    },
  ) => {
    steps.push({
      index: steps.length,
      queue: [...queue],
      visitedOrder: [...visitedOrder],
      maxLevel: currentMaxLevel,
      vertices: cloneVertices(vertices),
      edges: cloneEdges(edges),
      backtrackPath: partial.backtrackPath ?? null,
      backtrackEdgeKeys: partial.backtrackEdgeKeys ?? [],
      ...partial,
    });
  };

  pushStep({
    kind: 'ready',
    title: 'Ready to begin BFS',
    detail: `All vertices are unvisited. Enqueue start vertex ${validStart} at Depth Level 0 to launch the breadth-first wave.`,
    activeVertexId: validStart,
    activeEdgeKey: null,
    currentLevel: 0,
    dequeuedVertexId: null,
    enqueuedVertexId: null,
  });

  discovered.add(validStart);
  vertices[validStart].status = 'queued';
  vertices[validStart].level = 0;
  queue.push(validStart);

  pushStep({
    kind: 'enqueue-start',
    title: `Enqueue Source ${validStart}`,
    detail: `Vertex ${validStart} enters the rear of the FIFO queue as Level 0 (distance 0).`,
    activeVertexId: validStart,
    activeEdgeKey: null,
    currentLevel: 0,
    dequeuedVertexId: null,
    enqueuedVertexId: validStart,
  });

  let visitCounter = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    visitCounter += 1;
    const currentLevel = vertices[current].level ?? 0;

    vertices[current].status = 'visiting';
    vertices[current].visitOrder = visitCounter;
    visitedOrder.push(current);

    pushStep({
      kind: 'dequeue',
      title: `Visit ${current} (#${visitCounter})`,
      detail: `Dequeue ${current} from the front of the queue. It is visited #${visitCounter} at Depth Level ${currentLevel}.`,
      activeVertexId: current,
      activeEdgeKey: null,
      currentLevel,
      dequeuedVertexId: current,
      enqueuedVertexId: null,
    });

    const neighbors = adjacency[current] ?? [];
    for (const neighbor of neighbors) {
      const edgeKey = makeEdgeKey(current, neighbor);
      const edgeState = edges[edgeKey];
      if (!edgeState) continue;

      if (vertices[current].parentId === neighbor) {
        continue;
      }

      if (!discovered.has(neighbor)) {
        discovered.add(neighbor);
        const nextLevel = currentLevel + 1;
        currentMaxLevel = Math.max(currentMaxLevel, nextLevel);
        vertices[neighbor].status = 'queued';
        vertices[neighbor].level = nextLevel;
        vertices[neighbor].parentId = current;
        queue.push(neighbor);

        edgeState.status = 'tree';
        edgeState.directedFrom = current;
        edgeState.directedTo = neighbor;

        pushStep({
          kind: 'discover-edge',
          title: `Discover ${neighbor} via ${current} → ${neighbor}`,
          detail: `${neighbor} is unvisited. Mark tree edge ${current} → ${neighbor}, set Level ${nextLevel}, and enqueue ${neighbor} at the rear.`,
          activeVertexId: current,
          activeEdgeKey: edgeKey,
          currentLevel,
          dequeuedVertexId: null,
          enqueuedVertexId: neighbor,
        });
      } else if (edgeState.status === 'unexplored') {
        edgeState.status = 'cross';
        edgeState.directedFrom = current;
        edgeState.directedTo = neighbor;

        pushStep({
          kind: 'skip-edge',
          title: `Skip cross edge ${current} — ${neighbor}`,
          detail: `${neighbor} was already discovered at Level ${vertices[neighbor].level}. Mark as non-tree cross edge to prevent cycles.`,
          activeVertexId: current,
          activeEdgeKey: edgeKey,
          currentLevel,
          dequeuedVertexId: null,
          enqueuedVertexId: null,
        });
      }
    }

    vertices[current].status = 'visited';
    const nextInQueue = queue.length > 0 ? queue[0] : null;
    const backtrackPath =
      nextInQueue !== null
        ? getNutrientBacktrackPath(current, nextInQueue, vertices)
        : null;
    const backtrackEdgeKeys: string[] = [];
    if (backtrackPath && backtrackPath.length > 1) {
      for (let i = 0; i < backtrackPath.length - 1; i++) {
        backtrackEdgeKeys.push(makeEdgeKey(backtrackPath[i], backtrackPath[i + 1]));
      }
    }

    pushStep({
      kind: 'finish-vertex',
      title:
        nextInQueue !== null
          ? `Nutrients received at ${current} · Backtrack to ${nextInQueue}`
          : `Nutrients received at ${current}`,
      detail:
        backtrackPath && backtrackPath.length > 1
          ? `${current} has received nutrients and inspected all neighbors. Return along the branch (${backtrackPath.join(' → ')}) to feed ${nextInQueue}.`
          : `All neighbors of ${current} have received nutrients. Queue is now empty.`,
      activeVertexId: current,
      activeEdgeKey: null,
      currentLevel,
      dequeuedVertexId: null,
      enqueuedVertexId: null,
      backtrackPath,
      backtrackEdgeKeys,
    });
  }

  pushStep({
    kind: 'complete',
    title: 'Traversal complete',
    detail: `Visited all ${visitedOrder.length} reachable vertices in order: ${visitedOrder.join(' → ')}.`,
    activeVertexId: null,
    activeEdgeKey: null,
    currentLevel: currentMaxLevel,
    dequeuedVertexId: null,
    enqueuedVertexId: null,
  });

  return steps;
}

export function formatOutputSequence(visitedOrder: string[]): string {
  return visitedOrder.join(' → ');
}

export function getNutrientBacktrackPath(
  fromId: string,
  toId: string,
  vertices: Record<string, Pick<BfsVertexSnapshot, 'parentId'>>,
): string[] {
  if (fromId === toId) return [fromId];
  const ancestorsA: string[] = [];
  let cursor: string | null = fromId;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    ancestorsA.push(cursor);
    cursor = vertices[cursor]?.parentId ?? null;
  }

  const indexByAncestor = new Map<string, number>();
  ancestorsA.forEach((id, idx) => indexByAncestor.set(id, idx));

  const pathB: string[] = [];
  cursor = toId;
  const seenB = new Set<string>();
  while (cursor && !seenB.has(cursor)) {
    seenB.add(cursor);
    if (indexByAncestor.has(cursor)) {
      const meetIdx = indexByAncestor.get(cursor)!;
      const upPath = ancestorsA.slice(0, meetIdx + 1);
      pathB.reverse();
      return [...upPath, ...pathB];
    }
    pathB.push(cursor);
    cursor = vertices[cursor]?.parentId ?? null;
  }

  return [fromId, toId];
}

export function buildSpanningTree(
  preset: GraphPreset,
  startId: string,
  step: BfsStep,
): SpanningTreeNode {
  const validStart = preset.vertices.some((v) => v.id === startId)
    ? startId
    : preset.defaultStartId;

  const adjacency = buildAdjacencyList(preset);
  const canonicalParent: Record<string, string | null> = {};
  const canonicalChildren: Record<string, string[]> = {};
  for (const v of preset.vertices) {
    canonicalChildren[v.id] = [];
  }

  const q: string[] = [validStart];
  const visited = new Set<string>([validStart]);
  canonicalParent[validStart] = null;

  while (q.length > 0) {
    const id = q.shift()!;
    for (const neighbor of adjacency[id] ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        canonicalParent[neighbor] = id;
        canonicalChildren[id].push(neighbor);
        q.push(neighbor);
      }
    }
  }

  const buildNode = (id: string, level: number): SpanningTreeNode => {
    const childIds = canonicalChildren[id] ?? [];
    const role: BotanicalRole =
      level === 0 ? 'base' : childIds.length > 0 ? 'branch' : 'leaf';
    const snap = step.vertices[id];
    return {
      id,
      level,
      role,
      status: snap?.status ?? 'unvisited',
      visitOrder: snap?.visitOrder ?? null,
      parentId: canonicalParent[id] ?? null,
      children: childIds.map((cid) => buildNode(cid, level + 1)),
    };
  };

  return buildNode(validStart, 0);
}
