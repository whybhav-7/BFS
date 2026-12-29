import {
  BfsEdgeSnapshot,
  BfsStep,
  BfsVertexSnapshot,
  BotanicalRole,
  GraphPreset,
  SpanningTreeNode,
} from './types';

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
  // Sort neighbors alphabetically for deterministic BFS order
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
 * for an undirected graph starting at `startId`.
 * Every queue operation, tree edge discovery, and cross/cycle edge skip
 * is recorded as an immutable snapshot so stepping backward or scrubbing
 * is instantaneous and exact.
 */
export function generateBfsTrace(
  preset: GraphPreset,
  startId: string,
): BfsStep[] {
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

  // Step 0: Initial state before BFS begins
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

  // Enqueue start vertex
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

      // Skip the tree edge back to our own parent — already traversed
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

export function getEdgeDisplayLabel(status: BfsEdgeSnapshot['status']): string {
  switch (status) {
    case 'tree':
      return 'Tree Edge';
    case 'cross':
      return 'Cross Edge';
    case 'checking':
      return 'Inspecting';
    default:
      return 'Edge';
  }
}

export function getVertexStatusLabel(status: BfsVertexSnapshot['status']): string {
  switch (status) {
    case 'queued':
      return 'In Queue';
    case 'visiting':
      return 'Visiting';
    case 'visited':
      return 'Visited';
    default:
      return 'Unvisited';
  }
}

export interface OutputLevelGroup {
  level: number;
  vertices: { id: string; visitOrder: number }[];
}

/**
 * Groups all currently visited vertices in BFS visit order by their depth level.
 */
export function getOutputByLevel(step: BfsStep): OutputLevelGroup[] {
  const byLevel = new Map<number, { id: string; visitOrder: number }[]>();
  for (const id of step.visitedOrder) {
    const snap = step.vertices[id];
    if (!snap || snap.visitOrder === null) continue;
    const lvl = snap.level ?? 0;
    const list = byLevel.get(lvl) ?? [];
    list.push({ id, visitOrder: snap.visitOrder });
    byLevel.set(lvl, list);
  }
  return Array.from(byLevel.entries())
    .sort(([a], [b]) => a - b)
    .map(([level, vertices]) => ({ level, vertices }));
}

export function formatOutputSequence(visitedOrder: string[]): string {
  return visitedOrder.join(' → ');
}

/**
 * Computes the unique shortest path in the BFS spanning tree from `fromId`
 * back up to the lowest common ancestor and down to `toId`.
 */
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

/**
 * Builds the canonical BFS spanning tree hierarchy rooted at `startId`
 * with botanical roles (`base`, `branch`, `leaf`) derived from the full
 * graph's BFS tree topology so leaf identities stay stable during playback.
 */
export function buildSpanningTree(
  preset: GraphPreset,
  startId: string,
  step: BfsStep,
): SpanningTreeNode {
  const validStart = preset.vertices.some((v) => v.id === startId)
    ? startId
    : preset.defaultStartId;

  // Compute canonical BFS parent-child structure once so roles (Base / Branch / Leaf) remain stable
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

/**
 * Returns a lookup map from vertex ID to its canonical botanical role
 * (`base` | `branch` | `leaf`) in the BFS spanning tree.
 */
export function getBotanicalRoles(
  preset: GraphPreset,
  startId: string,
): Record<string, BotanicalRole> {
  const validStart = preset.vertices.some((v) => v.id === startId)
    ? startId
    : preset.defaultStartId;
  const adjacency = buildAdjacencyList(preset);
  const childrenCount: Record<string, number> = {};
  const levels: Record<string, number> = {};
  for (const v of preset.vertices) childrenCount[v.id] = 0;

  const q: string[] = [validStart];
  levels[validStart] = 0;
  while (q.length > 0) {
    const id = q.shift()!;
    for (const n of adjacency[id] ?? []) {
      if (levels[n] === undefined) {
        levels[n] = levels[id] + 1;
        childrenCount[id] += 1;
        q.push(n);
      }
    }
  }

  const roles: Record<string, BotanicalRole> = {};
  for (const v of preset.vertices) {
    const lvl = levels[v.id] ?? 0;
    roles[v.id] =
      lvl === 0 ? 'base' : childrenCount[v.id] > 0 ? 'branch' : 'leaf';
  }
  return roles;
}


