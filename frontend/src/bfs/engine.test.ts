import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpanningTree,
  formatOutputSequence,
  generateBfsTrace,
  getBotanicalRoles,
  getNutrientBacktrackPath,
  getOutputByLevel,
  makeEdgeKey,
} from './engine';
import { computeBotanicalTreeLayout, computeRadialBfsLayout } from './layout';
import { GRAPH_PRESETS, getPresetById } from './presets';

test('all graph presets have unique vertex IDs and valid undirected edges without self-loops', () => {
  for (const preset of GRAPH_PRESETS) {
    const ids = new Set(preset.vertices.map((v) => v.id));
    assert.equal(ids.size, preset.vertices.length, `${preset.id} has duplicate vertex IDs`);
    assert.ok(ids.has(preset.defaultStartId), `${preset.id} defaultStartId must exist`);

    const edgeKeys = new Set<string>();
    for (const edge of preset.edges) {
      assert.ok(ids.has(edge.from), `${preset.id} edge.from ${edge.from} missing`);
      assert.ok(ids.has(edge.to), `${preset.id} edge.to ${edge.to} missing`);
      assert.notEqual(edge.from, edge.to, `${preset.id} contains self-loop on ${edge.from}`);
      const key = makeEdgeKey(edge.from, edge.to);
      assert.ok(!edgeKeys.has(key), `${preset.id} contains duplicate edge ${key}`);
      edgeKeys.add(key);
    }
  }
});

test('BFS trace on Transit Ring visits vertices in exact breadth-first level order', () => {
  const preset = getPresetById('transit-ring');
  const steps = generateBfsTrace(preset, 'A');
  const finalStep = steps[steps.length - 1];

  assert.equal(finalStep.kind, 'complete');
  assert.deepEqual(finalStep.visitedOrder, [
    'A',
    'B',
    'C',
    'D',
    'E',
    'F',
    'G',
    'H',
    'I',
    'J',
  ]);
  assert.equal(finalStep.queue.length, 0);

  // Check shortest-path depth levels
  assert.equal(finalStep.vertices.A.level, 0);
  assert.equal(finalStep.vertices.B.level, 1);
  assert.equal(finalStep.vertices.C.level, 1);
  assert.equal(finalStep.vertices.D.level, 1);
  assert.equal(finalStep.vertices.E.level, 2);
  assert.equal(finalStep.vertices.F.level, 2);
  assert.equal(finalStep.vertices.G.level, 2);
  assert.equal(finalStep.vertices.H.level, 2);
  assert.equal(finalStep.vertices.I.level, 3);
  assert.equal(finalStep.vertices.J.level, 3);

  // Tree edges must equal V - 1 = 9, cross edges must equal E - (V - 1) = 4
  const edgeValues = Object.values(finalStep.edges);
  const treeCount = edgeValues.filter((e) => e.status === 'tree').length;
  const crossCount = edgeValues.filter((e) => e.status === 'cross').length;
  assert.equal(treeCount, 9);
  assert.equal(crossCount, 4);
});

test('BFS FIFO queue invariants hold at every single step', () => {
  for (const preset of GRAPH_PRESETS) {
    const steps = generateBfsTrace(preset, preset.defaultStartId);
    assert.equal(steps[0].kind, 'ready');
    assert.equal(steps[0].visitedOrder.length, 0);
    assert.equal(steps[0].queue.length, 0);

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      assert.equal(step.index, i);

      // No duplicates inside the queue
      assert.equal(new Set(step.queue).size, step.queue.length);

      // All vertices in queue must have status 'queued'
      for (const qid of step.queue) {
        assert.equal(step.vertices[qid].status, 'queued');
      }

      // Queue levels must be monotonically non-decreasing (core BFS FIFO property)
      for (let q = 1; q < step.queue.length; q++) {
        const prevLvl = step.vertices[step.queue[q - 1]].level ?? 0;
        const currLvl = step.vertices[step.queue[q]].level ?? 0;
        assert.ok(
          currLvl >= prevLvl,
          `${preset.id} step ${i}: queue levels out of order (${prevLvl} -> ${currLvl})`,
        );
      }

      // Visited order levels must be monotonically non-decreasing
      for (let v = 1; v < step.visitedOrder.length; v++) {
        const prevLvl = step.vertices[step.visitedOrder[v - 1]].level ?? 0;
        const currLvl = step.vertices[step.visitedOrder[v]].level ?? 0;
        assert.ok(currLvl >= prevLvl);
      }
    }
  }
});

test('re-rooting BFS from a different start vertex updates levels and visit order accurately', () => {
  const preset = getPresetById('diamond-mesh');
  const stepsFromT = generateBfsTrace(preset, 'T');
  const finalStep = stepsFromT[stepsFromT.length - 1];

  assert.equal(finalStep.visitedOrder[0], 'T');
  assert.equal(finalStep.vertices.T.level, 0);
  assert.equal(finalStep.vertices.E.level, 1);
  assert.equal(finalStep.vertices.F.level, 1);
  assert.equal(finalStep.vertices.S.level, 4);
  assert.equal(finalStep.visitedOrder.length, preset.vertices.length);
});

test('Branching Tree preset produces zero cross edges', () => {
  const preset = getPresetById('campus-tree');
  const steps = generateBfsTrace(preset, 'A');
  const finalStep = steps[steps.length - 1];
  const crossCount = Object.values(finalStep.edges).filter(
    (e) => e.status === 'cross',
  ).length;
  assert.equal(crossCount, 0);
});

test('radial layout centers start vertex at origin and spaces concentric rings', () => {
  const preset = getPresetById('transit-ring');
  const layout = computeRadialBfsLayout(preset, 'A');

  assert.deepEqual(layout.positions.A, { x: 0, y: 0, z: 0 });
  assert.equal(layout.levels.A, 0);

  for (const v of preset.vertices) {
    const pos = layout.positions[v.id];
    const lvl = layout.levels[v.id];
    const dist = Math.hypot(pos.x, pos.z);
    assert.ok(
      Math.abs(dist - layout.levelRadii[lvl]) < 1e-4,
      `Vertex ${v.id} radius ${dist} does not match ring ${layout.levelRadii[lvl]}`,
    );
    assert.ok(dist < layout.boardRadius - 0.5, `Vertex ${v.id} too close to board edge`);
  }

  // Ensure no two vertices overlap spatially
  for (let i = 0; i < preset.vertices.length; i++) {
    for (let j = i + 1; j < preset.vertices.length; j++) {
      const a = layout.positions[preset.vertices[i].id];
      const b = layout.positions[preset.vertices[j].id];
      const sep = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(sep > 1.2, `Vertices too close: ${sep}`);
    }
  }
});

test('getOutputByLevel groups visited queue elements in exact BFS order per depth level', () => {
  const preset = getPresetById('transit-ring');
  const steps = generateBfsTrace(preset, 'A');
  const finalStep = steps[steps.length - 1];
  const groups = getOutputByLevel(finalStep);

  assert.equal(groups.length, 4);
  assert.deepEqual(
    groups.map((g) => ({ level: g.level, ids: g.vertices.map((v) => v.id) })),
    [
      { level: 0, ids: ['A'] },
      { level: 1, ids: ['B', 'C', 'D'] },
      { level: 2, ids: ['E', 'F', 'G', 'H'] },
      { level: 3, ids: ['I', 'J'] },
    ],
  );
  assert.equal(
    formatOutputSequence(finalStep.visitedOrder),
    'A → B → C → D → E → F → G → H → I → J',
  );
  assert.deepEqual(getOutputByLevel(steps[0]), []);
});

test('spanning tree identifies Base, Branch, and Leaf roles and computes exact backtrack paths', () => {
  const preset = getPresetById('transit-ring');
  const steps = generateBfsTrace(preset, 'A');
  const finalStep = steps[steps.length - 1];
  const tree = buildSpanningTree(preset, 'A', finalStep);
  const roles = getBotanicalRoles(preset, 'A');

  assert.equal(tree.id, 'A');
  assert.equal(tree.role, 'base');
  assert.equal(roles.A, 'base');
  assert.equal(roles.B, 'branch');
  assert.equal(roles.C, 'branch');
  assert.equal(roles.D, 'branch');
  assert.equal(roles.I, 'leaf');
  assert.equal(roles.J, 'leaf');

  // Verify LCA backtrack path from B to C routes through trunk A
  assert.deepEqual(
    getNutrientBacktrackPath('B', 'C', finalStep.vertices),
    ['B', 'A', 'C'],
  );

  // Verify every finish-vertex step with a non-empty queue produces a valid backtrack path
  const finishWithQueue = steps.filter(
    (s) => s.kind === 'finish-vertex' && s.queue.length > 0,
  );
  assert.ok(finishWithQueue.length > 0);
  for (const s of finishWithQueue) {
    assert.ok(s.backtrackPath && s.backtrackPath.length >= 2);
    assert.equal(s.backtrackPath[0], s.activeVertexId);
    assert.equal(s.backtrackPath[s.backtrackPath.length - 1], s.queue[0]);
    assert.equal(s.backtrackEdgeKeys.length, s.backtrackPath.length - 1);
  }
});

test('botanical 3D tree layout elevates each BFS level strictly upward from base trunk', () => {
  const preset = getPresetById('transit-ring');
  const layout = computeBotanicalTreeLayout(preset, 'A');

  assert.equal(layout.levels.A, 0);
  assert.equal(layout.positions.A.x, 0);
  assert.equal(layout.positions.A.z, 0);

  for (const edge of preset.edges) {
    const la = layout.levels[edge.from];
    const lb = layout.levels[edge.to];
    if (la < lb) {
      assert.ok(
        layout.positions[edge.to].y > layout.positions[edge.from].y,
        `Child ${edge.to} must sit higher than parent ${edge.from}`,
      );
    }
  }
});
