import type { NextFunction, Request, Response } from 'express';

const VERCEL_PREVIEW_PATTERN = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i;

const LOCAL_DEV_ORIGINS = new Set([
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
]);

function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export interface CorsConfig {
  exactOrigins: Set<string>;
  allowVercelPreviews: boolean;
  allowLocalDev: boolean;
}

/**
 * Builds an explicit CORS allowlist from environment variables.
 * Never reflects arbitrary origins or sends a wildcard origin header.
 */
export function buildCorsConfig(env: NodeJS.ProcessEnv = process.env): CorsConfig {
  const exactOrigins = new Set<string>();
  let hasExplicitFrontend = false;

  const configuredList = env.ALLOWED_ORIGINS ?? '';
  for (const item of configuredList.split(',')) {
    const normalized = normalizeOrigin(item);
    if (normalized) {
      exactOrigins.add(normalized);
      if (!LOCAL_DEV_ORIGINS.has(normalized)) {
        hasExplicitFrontend = true;
      }
    }
  }

  if (env.FRONTEND_URL) {
    const normalized = normalizeOrigin(env.FRONTEND_URL);
    if (normalized) {
      exactOrigins.add(normalized);
      if (!LOCAL_DEV_ORIGINS.has(normalized)) {
        hasExplicitFrontend = true;
      }
    }
  }

  if (env.APP_URL) {
    const normalized = normalizeOrigin(env.APP_URL);
    if (normalized) {
      exactOrigins.add(normalized);
    }
  }

  const allowVercelPreviews =
    env.ALLOW_VERCEL_PREVIEWS === 'true' ||
    (env.ALLOW_VERCEL_PREVIEWS !== 'false' && !hasExplicitFrontend);

  const allowLocalDev = env.NODE_ENV !== 'production';

  return {
    exactOrigins,
    allowVercelPreviews,
    allowLocalDev,
  };
}

export function isOriginAllowed(origin: string, config: CorsConfig): boolean {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  if (config.exactOrigins.has(normalized)) return true;
  if (config.allowLocalDev && LOCAL_DEV_ORIGINS.has(normalized)) return true;
  if (config.allowVercelPreviews && VERCEL_PREVIEW_PATTERN.test(normalized)) {
    return true;
  }
  return false;
}

function isSameOriginAsRequest(origin: string, req: Request): boolean {
  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader =
    typeof forwardedHost === 'string' && forwardedHost.trim().length > 0
      ? forwardedHost.split(',')[0].trim()
      : req.headers.host;
  if (!hostHeader) return false;
  try {
    return new URL(origin).host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Express CORS middleware tailored for Vercel frontend + Render backend deployments.
 * Handles preflight OPTIONS requests cleanly and sets Vary: Origin on responses.
 */
export function createCorsMiddleware(config: CorsConfig = buildCorsConfig()) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const originHeader = req.headers.origin;
    res.setHeader('Vary', 'Origin');

    // Allow non-browser / same-origin / health-check requests with no Origin header
    if (!originHeader || typeof originHeader !== 'string') {
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    const allowed =
      isSameOriginAsRequest(originHeader, req) ||
      isOriginAllowed(originHeader, config);

    if (!allowed) {
      res.status(403).json({ error: 'Origin not allowed by CORS policy' });
      return;
    }

    const safeOrigin = normalizeOrigin(originHeader)!;
    res.setHeader('Access-Control-Allow-Origin', safeOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}
