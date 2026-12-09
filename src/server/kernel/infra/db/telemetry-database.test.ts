import { describe, expect, it } from 'vitest';
import { telemetryConfigOf } from './telemetry-database.js';

describe('telemetryConfigOf', () => {
  it('reads the ClickHouse of the app from the environment, with the default user and database', () => {
    expect(telemetryConfigOf({ CLICKHOUSE_URL: 'https://clickhouse.test' })).toEqual({
      url: 'https://clickhouse.test',
      username: 'default',
      password: '',
      database: 'tracklime',
    });
    expect(
      telemetryConfigOf({ CLICKHOUSE_URL: 'https://clickhouse.test', CLICKHOUSE_USER: 'app', CLICKHOUSE_PASSWORD: 'secret', CLICKHOUSE_DATABASE: 'tl' }),
    ).toEqual({ url: 'https://clickhouse.test', username: 'app', password: 'secret', database: 'tl' });
  });

  it('has no ClickHouse without its URL', () => {
    expect(telemetryConfigOf({})).toBeNull();
  });
});
