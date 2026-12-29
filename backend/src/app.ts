import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { formatOutputSequence, generateBfsTrace } from './bfs/engine.js';
import { findPresetById, GRAPH_PRESETS } from './bfs/presets.js';
import { createCorsMiddleware } from './cors.js';

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function buildTraceResponse(presetIdRaw: unknown, startIdRaw: unknown) {
  if (!isNonEmptyString(presetIdRaw)) {
    return { status: 400 as const, body: { error: 'presetId must be a non-empty string' } };
  }

  const presetId = presetIdRaw.trim();
  const preset = findPresetById(presetId);
  if (!preset) {
    return { status: 404 as const, body: { error: `Unknown graph preset: ${presetId}` } };
  }

  const startId = isNonEmptyString(startIdRaw)
    ? startIdRaw.trim()
    : preset.defaultStartId;

  const hasVertex = preset.vertices.some((v) => v.id === startId);
  if (!hasVertex) {
    return {
      status: 400 as const,
      body: { error: `Start vertex "${startId}" does not exist in preset "${preset.id}"` },
    };
  }

  const steps = generateBfsTrace(preset, startId);
  const lastStep = steps[steps.length - 1];

  return {
    status: 200 as const,
    body: {
      presetId: preset.id,
      startId,
      preset,
      totalSteps: steps.length,
      outputOrder: lastStep ? lastStep.visitedOrder : [],
      outputSequence: lastStep ? formatOutputSequence(lastStep.visitedOrder) : '',
      steps,
    },
  };
}

/**
 * Creates the Express API router mounted under `/api`.
 * Can be mounted directly inside a standalone Render backend server
 * or inside the unified AI Studio root server.
 */
export function createApiRouter(): express.Router {
  const router = express.Router();

  // Security headers + strict allowlist CORS for Vercel <-> Render requests
  router.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  router.use(createCorsMiddleware());

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'bfs-3d-backend',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/presets', (_req: Request, res: Response) => {
    res.json({ presets: GRAPH_PRESETS });
  });

  router.get('/presets/:id', (req: Request, res: Response) => {
    const preset = findPresetById(req.params.id.trim());
    if (!preset) {
      res.status(404).json({ error: `Unknown graph preset: ${req.params.id}` });
      return;
    }
    res.json({ preset });
  });

  router.get('/bfs/trace', (req: Request, res: Response) => {
    const presetId = req.query.presetId ?? GRAPH_PRESETS[0].id;
    const startId = req.query.startId;
    const result = buildTraceResponse(presetId, startId);
    res.status(result.status).json(result.body);
  });

  router.post('/bfs/trace', (req: Request, res: Response) => {
    const payload = (req.body ?? {}) as Record<string, unknown>;
    const result = buildTraceResponse(payload.presetId, payload.startId);
    res.status(result.status).json(result.body);
  });

  router.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  return router;
}

/**
 * Standalone Express application for deploying `backend/` to Render.
 */
export function createBackendApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/', (_req: Request, res: Response) => {
    res.json({
      service: 'bfs-3d-backend',
      status: 'ok',
      endpoints: ['/api/health', '/api/presets', '/api/bfs/trace'],
    });
  });

  app.use('/api', createApiRouter());

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({ error: 'Invalid JSON request body' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
