import { createHmac } from 'node:crypto';
import { type Either, left, right } from '../../../../../../shared/either.js';
import { HelpdeskUnreachableError } from '../../../application/usecases/helpdesk-errors.js';
import type { HelpdeskWebhook } from '../../../application/usecases/helpdesk-ports.js';
import type { HelpdeskTicketRequest } from '../../../domain/helpdesk-ticket-request.js';

const TIMEOUT_MS = 10_000;
export const SIGNATURE_HEADER = 'x-tracklime-signature';

/** `sha256=<hex>`: the HMAC-SHA256 of the raw body with the signing secret, as the help desk recomputes it. */
export function signatureOf(body: string, signingSecret: string): string {
  return `sha256=${createHmac('sha256', signingSecret).update(body).digest('hex')}`;
}

/** The ticket link in the answer, when it is JSON with `ticketUrl` or `url`. */
async function ticketUrlIn(response: Response): Promise<string | null> {
  const text = await response.text();
  if (text.trim() === '') return null;
  const parsed: unknown = await Promise.resolve(text)
    .then((raw) => JSON.parse(raw) as unknown)
    .catch(() => null);
  if (typeof parsed !== 'object' || parsed === null) return null;
  const answer = parsed as Record<string, unknown>;
  const url = answer.ticketUrl ?? answer.url;
  return typeof url === 'string' ? url : null;
}

/** Posts the ticket request as JSON, signed, and takes any 2xx as the ticket opened. */
export class SignedHelpdeskWebhook implements HelpdeskWebhook {
  constructor(private readonly request: typeof fetch = fetch) {}

  async send(webhookUrl: string, signingSecret: string, ticketRequest: HelpdeskTicketRequest): Promise<Either<HelpdeskUnreachableError, { ticketUrl: string | null }>> {
    const body = JSON.stringify(ticketRequest);
    try {
      const response = await this.request(webhookUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': 'Tracklime-Helpdesk/1.0',
          'x-tracklime-event': ticketRequest.event,
          [SIGNATURE_HEADER]: signatureOf(body, signingSecret),
        },
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return left(new HelpdeskUnreachableError(`HTTP ${response.status}`));
      }
      return right({ ticketUrl: await ticketUrlIn(response) });
    } catch (cause) {
      const timedOut = cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
      return left(new HelpdeskUnreachableError(timedOut ? `timed out after ${TIMEOUT_MS} ms` : cause instanceof Error ? cause.message : String(cause)));
    }
  }
}
