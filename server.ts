import path from 'node:path';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import {createApiApp} from './api/index.ts';

const ROOT_DIR = process.cwd();

const BLOCKED_WORKSPACE_PREFIXES = ['/.data', '/.env', '/.git', '/.aistudio', '/assets/aistudio'];
const BLOCKED_WORKSPACE_EXACT = new Set([
  '/server.ts',
  '/api/index.ts',
  '/vercel.json',
  '/firestore.rules',
  '/draft_firestore.rules',
  '/firestore.rules.test.ts',
  '/firebase-blueprint.json',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/tsconfig.json',
  '/vite.config.ts',
  '/eslint.config.js',
  '/metadata.json',
  '/security_spec.md',
  '/walkthrough.md',
]);

async function startServer() {
  const app = createApiApp();

  // Never serve private workspace data, dotfiles, server source, or internal docs over HTTP
  app.use((req: Request, res: Response, next: NextFunction) => {
    let decodedPath = req.path;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      res.status(400).end();
      return;
    }
    const normalizedPath = path.posix.normalize(decodedPath).toLowerCase();
    if (
      BLOCKED_WORKSPACE_PREFIXES.some(
        (prefix) =>
          normalizedPath === prefix ||
          normalizedPath.startsWith(`${prefix}/`) ||
          normalizedPath.startsWith(`${prefix}.`)
      ) ||
      BLOCKED_WORKSPACE_EXACT.has(normalizedPath)
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
