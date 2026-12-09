import { describe, expect, it } from 'vitest';
import { draftOf, EMPTY_MONITOR, settingsOf } from './uptime-monitor-form';

describe('uptime monitor form', () => {
  it('turns the draft into the settings the server takes, and back', () => {
    const settings = settingsOf({ ...EMPTY_MONITOR, name: 'API', url: ' https://api.shop.com ', intervalMinutes: '5', timeoutSeconds: '2.5' });
    expect(settings).toMatchObject({ url: 'https://api.shop.com', intervalSeconds: 300, timeoutMs: 2500, expectedStatusMin: 200 });
    expect(draftOf(settings)).toMatchObject({ intervalMinutes: '5', timeoutSeconds: '2.5' });
  });
});
