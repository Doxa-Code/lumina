import compression from 'compression';
import express, { type RequestHandler, Router } from 'express';
import path from 'node:path';

/** Vite names every built asset after a hash of its content: a changed file always gets a new name. */
const HASHED_ASSETS = `${path.sep}assets${path.sep}`;
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;
const INDEX_FILE = 'index.html';

/**
 * Compresses the answers of clients that accept it (gzip or deflate), except event streams: compressing those
 * holds each event back until enough bytes pile up, and the MCP server answers with them.
 */
export function compressResponses(): RequestHandler {
  return compression({
    filter: (req, res) => !String(res.getHeader('Content-Type') ?? '').startsWith('text/event-stream') && compression.filter(req, res),
  });
}

/**
 * Serves the built web app: the hashed assets kept by browsers for a year, everything else checked again on each
 * visit, and the page of the app for any other path, where the client router takes over (but never for a missing asset).
 */
export function createWebAppRouter(root: string): Router {
  const webAppRouter = Router();
  webAppRouter.use(
    express.static(root, {
      setHeaders: (res, file) => {
        if (file.includes(HASHED_ASSETS)) res.setHeader('Cache-Control', `public, max-age=${ONE_YEAR_SECONDS}, immutable`);
        else if (path.basename(file) === INDEX_FILE) res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );
  // An asset the build does not have belongs to an older build: the page must not stand in for it.
  webAppRouter.use('/assets', (_req, res) => {
    res.status(404).end();
  });
  webAppRouter.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(INDEX_FILE, { root });
  });
  return webAppRouter;
}
