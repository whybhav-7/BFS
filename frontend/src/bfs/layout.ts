import { buildAdjacencyList } from './engine';
import { GraphLayout, GraphPreset, Vec3 } from './types';

const RING_STEP = 2.65;
const MIN_BOARD_RADIUS = 8.4;

/**
 * Computes a clean concentric radial layout centered on `startId` so that
 * every BFS depth level sits neatly on its own architectural ring.
 * Siblings within a level are ordered by their parent's angular position
 * to minimize edge crossings and make level waves visually unmistakable.
 */
export function computeRadialBfsLayout(
  preset: GraphPreset,
  startId: string,
): GraphLayout {
  const validStart = preset.vertices.some((v) => v.id === startId)
    ? startId
    : preset.defaultStartId;

  const adjacency = buildAdjacencyList(preset);
  const levels: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  const groups: string[][] = [];

  const queue: string[] = [validStart];
  levels[validStart] = 0;
  parent[validStart] = null;

  while (queue.length > 0) {
    const id = queue.shift()!;
    const lvl = levels[id];
    if (!groups[lvl]) groups[lvl] = [];
    groups[lvl].push(id);

    for (const neighbor of adjacency[id] ?? []) {
      if (levels[neighbor] === undefined) {
        levels[neighbor] = lvl + 1;
        parent[neighbor] = id;
        queue.push(neighbor);
      }
    }
  }

  // Handle any disconnected vertices gracefully by placing them on an outer ring
  const maxConnectedLevel = Math.max(0, groups.length - 1);
  for (const v of preset.vertices) {
    if (levels[v.id] === undefined) {
      const outer = maxConnectedLevel + 1;
      levels[v.id] = outer;
      parent[v.id] = null;
      if (!groups[outer]) groups[outer] = [];
      groups[outer].push(v.id);
    }
  }

  const maxLevel = Math.max(0, groups.length - 1);
  const levelRadii: number[] = [];
  for (let lvl = 0; lvl <= maxLevel; lvl++) {
    levelRadii.push(lvl === 0 ? 0 : lvl * RING_STEP);
  }

  const positions: Record<string, Vec3> = {};
  const angles: Record<string, number> = {};

  // Place Level 0 at the center slightly shifted toward -Z so the front FIFO queue rail stays open
  positions[validStart] = { x: 0, y: 0, z: 0 };
  angles[validStart] = -Math.PI / 2;

  for (let lvl = 1; lvl <= maxLevel; lvl++) {
    const ringNodes = [...(groups[lvl] ?? [])];
    if (ringNodes.length === 0) continue;

    // Sort by parent angle first, then vertex id alphabetically for balanced tree fan-out
    if (lvl > 1) {
      ringNodes.sort((a, b) => {
        const pa = parent[a];
        const pb = parent[b];
        const aa = pa !== null ? (angles[pa] ?? 0) : 0;
        const ab = pb !== null ? (angles[pb] ?? 0) : 0;
        if (Math.abs(aa - ab) > 1e-4) return aa - ab;
        return a.localeCompare(b);
      });
    } else {
      ringNodes.sort((a, b) => a.localeCompare(b));
    }

    const r = levelRadii[lvl];
    const count = ringNodes.length;
    // Slight angular offset per ring so conduits fan attractively without lining up behind one another
    const phase = lvl === 1 ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / (count * 2);

    for (let i = 0; i < count; i++) {
      const id = ringNodes[i];
      // Distribute nicely across the full circle with an even sweep
      const angle = phase + (i * Math.PI * 2) / count;
      angles[id] = angle;
      positions[id] = {
        x: Math.cos(angle) * r,
        y: 0,
        z: Math.sin(angle) * r,
      };
    }
  }

  // Ensure every node fits comfortably inside the board rim
  const boardRadius = Math.max(MIN_BOARD_RADIUS, maxLevel * RING_STEP + 1.85);

  return {
    positions,
    levels,
    parents: parent,
    maxLevel,
    levelRadii,
    boardRadius,
  };
}

/**
 * Computes a sculpted 3D botanical tree layout where Level 0 sits at the
 * base trunk, primary/secondary BFS children branch upward and outward inside
 * dedicated angular sub-sectors so no branches overlap, and leaves crown the top.
 */
export function computeBotanicalTreeLayout(
  preset: GraphPreset,
  startId: string,
): GraphLayout {
  const validStart = preset.vertices.some((v) => v.id === startId)
    ? startId
    : preset.defaultStartId;

  const adjacency = buildAdjacencyList(preset);
  const levels: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const children: Record<string, string[]> = {};
  for (const v of preset.vertices) children[v.id] = [];

  const queue: string[] = [validStart];
  levels[validStart] = 0;
  parents[validStart] = null;

  let maxLevel = 0;
  while (queue.length > 0) {
    const id = queue.shift()!;
    const lvl = levels[id];
    maxLevel = Math.max(maxLevel, lvl);
    for (const neighbor of adjacency[id] ?? []) {
      if (levels[neighbor] === undefined) {
        levels[neighbor] = lvl + 1;
        parents[neighbor] = id;
        children[id].push(neighbor);
        queue.push(neighbor);
      }
    }
  }

  // Handle disconnected nodes cleanly on the outer rim
  for (const v of preset.vertices) {
    if (levels[v.id] === undefined) {
      const outer = maxLevel + 1;
      levels[v.id] = outer;
      parents[v.id] = null;
      children[validStart].push(v.id);
    }
  }

  // Count subtree leaf weights so wider sub-trees receive proportionally wider angular sectors
  const weightCache: Record<string, number> = {};
  const getWeight = (id: string): number => {
    if (weightCache[id] !== undefined) return weightCache[id];
    const ch = children[id] ?? [];
    if (ch.length === 0) {
      weightCache[id] = 1;
      return 1;
    }
    const sum = ch.reduce((acc, cid) => acc + getWeight(cid), 0);
    weightCache[id] = sum;
    return sum;
  };
  getWeight(validStart);

  const positions: Record<string, Vec3> = {};
  const levelRadii: number[] = [0];

  // Height progression tuned for balanced sculptural proportion (Base -> Boughs -> Branches -> Leaves)
  const levelHeight = (lvl: number): number => {
    if (lvl === 0) return 0.78;
    return 0.78 + lvl * 2.15;
  };

  const levelRadius = (lvl: number): number => {
    if (lvl === 0) return 0;
    if (lvl === 1) return 3.95;
    if (lvl === 2) return 5.25;
    if (lvl === 3) return 6.25;
    return 6.25 + (lvl - 3) * 0.95;
  };

  for (let lvl = 1; lvl <= maxLevel; lvl++) {
    levelRadii.push(levelRadius(lvl));
  }

  positions[validStart] = { x: 0, y: levelHeight(0), z: 0 };

  // Open front-facing 3D botanical fan (158° span) so no branch hides behind another from the hero camera
  const sweepStart = -Math.PI * 0.94;
  const sweepEnd = -Math.PI * 0.06;

  const assignSubtree = (id: string, angleStart: number, angleEnd: number, depthParity: number) => {
    const ch = children[id] ?? [];
    if (ch.length === 0) return;

    const totalW = ch.reduce((acc, cid) => acc + getWeight(cid), 0);
    let cursor = angleStart;
    ch.forEach((cid, idx) => {
      const share = (getWeight(cid) / totalW) * (angleEnd - angleStart);
      const mid = cursor + share / 2;
      const lvl = levels[cid];
      const r = levelRadius(lvl);
      const y = levelHeight(lvl);

      // Gentle normalized crescent X + subtle alternating 3D Z stagger so every branch reads clearly in 3D
      const norm = (mid - sweepStart) / (sweepEnd - sweepStart); // 0 (left) .. 1 (right)
      const spreadX = (norm - 0.5) * 2 * r;
      const arcBackZ = -Math.sin(norm * Math.PI) * (lvl === 1 ? 0.9 : 1.35);
      const staggerZ = ((idx + depthParity) % 2 === 0 ? 0.42 : -0.36);

      positions[cid] = {
        x: spreadX,
        y,
        z: arcBackZ + staggerZ,
      };

      assignSubtree(cid, cursor, cursor + share, depthParity + idx);
      cursor += share;
    });
  };

  assignSubtree(validStart, sweepStart, sweepEnd, 0);

  const boardRadius = Math.max(6.8, levelRadius(maxLevel) + 0.9);

  return {
    positions,
    levels,
    parents,
    maxLevel,
    levelRadii,
    boardRadius,
  };
}

