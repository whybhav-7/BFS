import assert from 'node:assert/strict';
import test from 'node:test';
import { generateBfsTrace } from './bfs/engine.js';
import { GRAPH_PRESETS } from './bfs/presets.js';
import { buildCorsConfig, isOriginAllowed } from './cors.js';

test('allows explicitly configured ALLOWED_ORIGINS with trailing slashes stripped', () => {
  const cfg = buildCorsConfig({
    NODE_ENV: 'production',
    ALLOWED_ORIGINS: 'https://bfs-app.vercel.app/, https://demo.example.com',
    ALLOW_VERCEL_PREVIEWS: 'false',
  });

  assert.equal(isOriginAllowed('https://bfs-app.vercel.app', cfg), true);
  assert.equal(isOriginAllowed('https://demo.example.com', cfg), true);
  assert.equal(isOriginAllowed('https://other-preview.vercel.app', cfg), false);
  assert.equal(isOriginAllowed('https://evil.com', cfg), false);
  assert.equal(isOriginAllowed('http://localhost:5173', cfg), false);
});

test('allows Vercel preview URLs on fresh deploy before ALLOWED_ORIGINS is set and blocks spoofed domains', () => {
  const cfg = buildCorsConfig({
    NODE_ENV: 'production',
    APP_URL: 'https://bfs-3d-backend.onrender.com',
  });

  assert.equal(isOriginAllowed('https://my-bfs-3d.vercel.app', cfg), true);
  assert.equal(isOriginAllowed('https://evil-vercel.app', cfg), false);
  assert.equal(isOriginAllowed('https://my-bfs-3d.vercel.app.attacker.com', cfg), false);
  assert.equal(isOriginAllowed('javascript:alert(1)', cfg), false);
});

test('allows localhost origins automatically during local development', () => {
  const cfg = buildCorsConfig({
    NODE_ENV: 'development',
    ALLOWED_ORIGINS: 'https://bfs-app.vercel.app',
  });

  assert.equal(isOriginAllowed('http://localhost:5173', cfg), true);
  assert.equal(isOriginAllowed('http://localhost:3000', cfg), true);
});

test('backend BFS engine computes deterministic visit order and backtrack path', () => {
  const preset = GRAPH_PRESETS[0];
  const steps = generateBfsTrace(preset, 'A');
  const last = steps[steps.length - 1];
  assert.equal(last.kind, 'complete');
  assert.deepEqual(last.visitedOrder, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']);

  const finishB = steps.find((s) => s.kind === 'finish-vertex' && s.activeVertexId === 'B');
  assert.ok(finishB);
  assert.deepEqual(finishB.backtrackPath, ['B', 'A', 'C']);
});
