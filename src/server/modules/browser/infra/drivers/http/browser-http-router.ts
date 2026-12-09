import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { sendEither, sendInvalidBody } from '../../../../../kernel/infra/drivers/http/send-either.js';
import type { StoreRecordingChunk } from '../../../application/usecases/store-recording-chunk.js';
import type { UploadSourceMap } from '../../../application/usecases/upload-source-map.js';

const sourceMapBodySchema = z.object({
  release: z.string(),
  fileUrl: z.string(),
  /** The map as text, or as the parsed JSON. */
  sourceMap: z.union([z.string(), z.record(z.unknown())]),
});

const recordingBodySchema = z.object({
  sessionId: z.string(),
  sequence: z.number(),
  events: z.array(z.object({ timestamp: z.number() }).passthrough()),
});

export interface BrowserHttpUseCases {
  uploadSourceMap: UploadSourceMap;
  storeRecordingChunk: StoreRecordingChunk;
}

/**
 * The endpoints of the browser SDK and of the CI of a web application, with the project's API key:
 * POST /v1/sourcemaps (a map of a minified file of a release) and POST /v1/recordings (a chunk of a session recording).
 */
export function createBrowserHttpRouter(useCases: BrowserHttpUseCases, authorize: RequestHandler): Router {
  const browserRouter = Router();
  const projectOf = (locals: Record<string, unknown>) => String(locals.apiKeyProjectId);

  browserRouter.post('/v1/sourcemaps', authorize, (req, res, next) => {
    const parsed = sourceMapBodySchema.safeParse(req.body);
    if (!parsed.success) {
      sendInvalidBody(res, 'SOURCE_MAP_INVALID', parsed.error.issues);
      return;
    }
    const { release, fileUrl, sourceMap } = parsed.data;
    useCases.uploadSourceMap
      .execute({ projectId: projectOf(res.locals), release, fileUrl, content: typeof sourceMap === 'string' ? sourceMap : JSON.stringify(sourceMap) })
      .then((uploaded) => sendEither(res, uploaded, 201))
      .catch(next);
  });

  browserRouter.post('/v1/recordings', authorize, (req, res, next) => {
    const parsed = recordingBodySchema.safeParse(req.body);
    if (!parsed.success) {
      sendInvalidBody(res, 'SESSION_RECORDING_INVALID', parsed.error.issues);
      return;
    }
    useCases.storeRecordingChunk
      .execute({ projectId: projectOf(res.locals), ...parsed.data })
      .then((stored) => sendEither(res, stored, 202))
      .catch(next);
  });

  return browserRouter;
}
