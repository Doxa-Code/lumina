import { describe, expect, it } from 'vitest';
import { contextApiCurl, maskedSecret, TICKET_REQUEST_EXAMPLE } from './helpdesk-snippets';

describe('contextApiCurl', () => {
  it('calls the context of an end user on this server with a read key', () => {
    const curl = contextApiCurl('https://tracklime.example.com');

    expect(curl).toContain('https://tracklime.example.com/v1/end-users/');
    expect(curl).toContain('/context');
    expect(curl).toContain('x-api-key: $TRACKLIME_READ_KEY');
  });
});

describe('maskedSecret', () => {
  it('hides the middle of the secret', () => {
    const masked = maskedSecret(`whsec_${'a'.repeat(60)}beef`);

    expect(masked.startsWith('whsec_')).toBe(true);
    expect(masked.endsWith('beef')).toBe(true);
    expect(masked).not.toContain('aaaa');
  });
});

describe('TICKET_REQUEST_EXAMPLE', () => {
  it('is the JSON the webhook receives', () => {
    expect(JSON.parse(TICKET_REQUEST_EXAMPLE)).toMatchObject({ event: 'error_group.sent', errorGroup: { title: 'Card declined' } });
  });
});
