import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import { sendEither, sendInvalidBody } from '../../../../../kernel/infra/drivers/http/send-either.js';
import type { GetTimeline } from '../../../application/usecases/get-timeline.js';

const periodSchema = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });

/**
 * GET /v1/end-users/:identifier/context: what an end user went through, for a help desk or a bot to show
 * next to a ticket. Needs a `read` key: `authorize` puts the project of the key in res.locals.apiKeyProjectId.
 */
export function createSupportHttpRouter(getTimeline: GetTimeline, authorize: RequestHandler): Router {
  const supportRouter = Router();
  supportRouter.get('/v1/end-users/:identifier/context', authorize, (req, res, next) => {
    const period = periodSchema.safeParse(req.query);
    if (!period.success) {
      sendInvalidBody(res, 'TIMELINE_PERIOD_INVALID', period.error.issues);
      return;
    }
    getTimeline
      .execute({ projectId: String(res.locals.apiKeyProjectId), kind: 'end-user', identifier: req.params.identifier ?? '', ...period.data })
      .then((timeline) => sendEither(res, timeline))
      .catch(next);
  });
  return supportRouter;
}
