import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { FetchHttpProbe } from './http/fetch-http-probe.js';
import { ChannelUptimeNotifier } from './notifications/channel-uptime-notifier.js';
import type { UptimeMonitorSnapshot } from '../../domain/uptime-monitor.js';

async function serve(handler: Parameters<typeof createServer>[1]) {
  const server = createServer(handler).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close() };
}

describe('FetchHttpProbe', () => {
  it('answers the status of the URL, a timeout and a refused connection', async () => {
    const ok = await serve((_req, res) => res.writeHead(204).end());
    const slow = await serve(() => undefined);
    const probe = new FetchHttpProbe();

    expect(await probe.probe(ok.url, 2000)).toMatchObject({ statusCode: 204 });
    expect(await probe.probe(slow.url, 1000)).toMatchObject({ failure: 'Timed out after 1000 ms' });
    ok.close();
    slow.close();
    expect(await probe.probe('http://127.0.0.1:1', 1000)).toMatchObject({ failure: expect.stringContaining('Could not connect') });
  });
});

describe('ChannelUptimeNotifier', () => {
  it('sends the down notification to the channels of the monitor and reports a channel that failed', async () => {
    const sent: string[] = [];
    const failures: string[] = [];
    const notifier = new ChannelUptimeNotifier(
      async (_projectId, ids) => ids.map((id) => ({ type: id, config: {} })),
      async (type, _config, payload) => {
        sent.push(`${type}: ${payload.state} ${payload.message}`);
        return { success: type !== 'email', message: 'mailbox full' };
      },
      (failure) => failures.push(failure),
      () => new Date('2026-12-08T12:00:00Z'),
    );
    const monitor = { id: 'm1', projectId: 'p1', name: 'API', url: 'https://api.shop.com', notificationChannelIds: ['slack', 'email'] } as UptimeMonitorSnapshot;

    await notifier.notify(monitor, 'went-down', { up: false, statusCode: null, responseMs: 1000, failureReason: 'Timed out after 1000 ms' });

    expect(sent).toEqual(['slack: firing https://api.shop.com is down: Timed out after 1000 ms', 'email: firing https://api.shop.com is down: Timed out after 1000 ms']);
    expect(failures).toEqual(['[Uptime] email not notified about API: mailbox full']);
  });
});
