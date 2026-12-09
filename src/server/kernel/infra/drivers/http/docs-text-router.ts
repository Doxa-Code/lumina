import { Router } from 'express';
import { readFile } from 'node:fs/promises';
import { withDocsOrigin } from '../../../../../shared/docs-origin.js';

/** The text files of the docs (llms.txt, llms-full.txt and a .md per page) by served path, written for the sentinel origin. */
export type DocsTextFiles = Readonly<Record<string, string>>;

/** Where `npm run build:docs-text` writes the files, for production. */
export const BUILT_DOCS_TEXT_FILE = 'dist/docs-text.json';

/**
 * Serves the docs as text for language models, with every address pointed at the origin of the request.
 * The files come from the client's docs content: generated on each request in development, read once from
 * the build in production.
 */
export function createDocsTextRouter(load: () => Promise<DocsTextFiles>): Router {
  const docsTextRouter = Router();
  docsTextRouter.get(['/llms.txt', '/llms-full.txt', '/docs/*.md'], (req, res, next) => {
    load()
      .then((files) => {
        const text = files[req.path];
        if (text === undefined) {
          next();
          return;
        }
        res.type('text/plain; charset=utf-8').send(withDocsOrigin(text, `${req.protocol}://${req.get('host')}`));
      })
      .catch(next);
  });
  return docsTextRouter;
}

/** The files written by the build, read once. */
export function builtDocsTextFiles(file = BUILT_DOCS_TEXT_FILE): () => Promise<DocsTextFiles> {
  let files: Promise<DocsTextFiles> | null = null;
  return () => {
    files ??= readFile(file, 'utf8').then((json) => JSON.parse(json) as DocsTextFiles);
    return files;
  };
}
