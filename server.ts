import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';
const isProd =
  process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';

/**
 * Loads the Express API router cleanly across both dev (`tsx server.ts`) and
 * production (`node server.ts` on Render / Node 22+ native type stripping).
 * Using dynamic loading avoids ERR_MODULE_NOT_FOUND on `.js` extension imports
 * inside TypeScript source when Node executes `server.ts` directly.
 */
async function loadCreateApiRouter(): Promise<() => express.Router> {
  const distAppPath = path.resolve(__dirname, 'backend', 'dist', 'app.js');
  const srcAppPath = path.resolve(__dirname, 'backend', 'src', 'app.ts');

  if (isProd && fs.existsSync(distAppPath)) {
    const mod = await import(pathToFileURL(distAppPath).href);
    return mod.createApiRouter;
  }

  try {
    const mod = await import(pathToFileURL(srcAppPath).href);
    return mod.createApiRouter;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (
      (code === 'ERR_MODULE_NOT_FOUND' || code === 'ERR_UNKNOWN_FILE_EXTENSION') &&
      fs.existsSync(distAppPath)
    ) {
      const mod = await import(pathToFileURL(distAppPath).href);
      return mod.createApiRouter;
    }
    throw err;
  }
}

async function startServer() {
  const createApiRouter = await loadCreateApiRouter();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Mount the standalone backend API under /api (includes CORS & security headers)
  app.use('/api', createApiRouter());

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Frontend build not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, host, () => {
    console.log(`BFS 3D full-stack server listening on http://${host}:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
