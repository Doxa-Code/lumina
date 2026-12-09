/** How a help desk (or a bot) asks what an end user went through, with a `read` API key. */
export function contextApiCurl(origin: string): string {
  return [
    `curl "${origin}/v1/end-users/$(printf %s 'ada@shop.test' | jq -sRr @uri)/context" \\`,
    '  -H "x-api-key: $TRACKLIME_READ_KEY"',
  ].join('\n');
}

/** Checks the signature before trusting the request: the HMAC-SHA256 of the raw body, compared in constant time. */
export const SIGNATURE_CHECK_SNIPPET = `import { createHmac, timingSafeEqual } from 'node:crypto';

// rawBody: the request body exactly as received (a Buffer), before JSON parsing.
export function isFromTracklime(rawBody, signatureHeader, signingSecret) {
  const expected = 'sha256=' + createHmac('sha256', signingSecret).update(rawBody).digest('hex');
  const received = String(signatureHeader ?? '');
  return received.length === expected.length && timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}`;

/** What the webhook receives when someone sends an error group (POST, JSON). */
export const TICKET_REQUEST_EXAMPLE = JSON.stringify(
  {
    event: 'error_group.sent',
    sentAt: '2026-12-08T12:00:00.000Z',
    projectId: '6f1d2c3b-…',
    note: 'Customer #881 could not pay',
    errorGroup: {
      id: '9a7e…',
      title: 'Card declined',
      type: 'PaymentError',
      status: 'active',
      services: ['checkout'],
      occurrences: 42,
      firstSeenAt: '2026-12-01T10:00:00.000Z',
      lastSeenAt: '2026-12-08T11:58:00.000Z',
      url: 'https://tracklime.example.com/error-groups/9a7e…',
    },
    latestOccurrence: {
      traceId: '4bf92f35…',
      serviceName: 'checkout',
      release: '1.4.0',
      occurredAt: '2026-12-08T11:58:00.000Z',
      message: 'Card declined',
      stackTrace: 'PaymentError: Card declined\n    at pay (pay.ts:10)',
      endUser: 'ada@shop.test',
      sessionId: 's-81f2',
      traceUrl: 'https://tracklime.example.com/traces/4bf92f35…',
      endUserUrl: 'https://tracklime.example.com/end-users/ada%40shop.test',
      sessionUrl: 'https://tracklime.example.com/sessions/s-81f2',
    },
  },
  null,
  2,
);

/** Masks a signing secret but its prefix and last characters, enough to tell two apart. */
export function maskedSecret(secret: string): string {
  return secret.length <= 12 ? '•'.repeat(secret.length) : `${secret.slice(0, 6)}${'•'.repeat(12)}${secret.slice(-4)}`;
}
