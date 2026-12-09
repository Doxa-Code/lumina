import { describe, expect, it } from 'vitest';
import { insertBatchesOf, telemetryConfigOf } from './telemetry-database.js';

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

describe('insertBatchesOf', () => {
  const row = (text: string) => ({ text });
  const size = (value: object) => JSON.stringify(value).length + 1;

  it('keeps the rows in order, in batches whose JSON lines stay under the size', () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((letter) => row(letter.repeat(10)));
    const batches = insertBatchesOf(rows, size(rows[0] as object) * 2);

    expect(batches).toEqual([rows.slice(0, 2), rows.slice(2, 4), rows.slice(4)]);
  });

  it('sends a row larger than the size alone, and nothing when there are no rows', () => {
    const big = row('x'.repeat(100));
    expect(insertBatchesOf([row('a'), big, row('b')], 20)).toEqual([[row('a')], [big], [row('b')]]);
    expect(insertBatchesOf([], 20)).toEqual([]);
  });
});
