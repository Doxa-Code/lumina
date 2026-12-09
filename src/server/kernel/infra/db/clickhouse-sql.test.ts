import { describe, expect, it } from 'vitest';
import { compile, join, param, raw, sql } from './clickhouse-sql.js';

describe('ClickHouse SQL', () => {
  it('sends every value as a typed parameter, never inside the text', () => {
    const query = compile(sql`SELECT * FROM spans WHERE project_id = ${param.uuid('7a2e3c4d-0000-4000-8000-000000000001')} AND name = ${param.string("x' OR 1=1")}`);

    expect(query.query).toBe('SELECT * FROM spans WHERE project_id = {p0:UUID} AND name = {p1:String}');
    expect(query.params).toEqual({ p0: '7a2e3c4d-0000-4000-8000-000000000001', p1: "x' OR 1=1" });
  });

  it('writes a moment as UTC milliseconds, the way a DateTime64(3) parameter reads it', () => {
    const query = compile(sql`start_time >= ${param.time(new Date('2026-12-09T13:05:07.042Z'))}`);

    expect(query.query).toBe("start_time >= {p0:DateTime64(3, 'UTC')}");
    expect(query.params).toEqual({ p0: '2026-12-09 13:05:07.042' });
  });

  it('numbers the parameters of nested fragments in the order they appear', () => {
    const service = sql`service_name = ${param.string('shop')}`;
    const query = compile(sql`WHERE ${service} AND duration_ms > ${param.float(1.5)} AND trace_id IN ${param.strings(['a', 'b'])}`);

    expect(query.query).toBe('WHERE service_name = {p0:String} AND duration_ms > {p1:Float64} AND trace_id IN {p2:Array(String)}');
    expect(query.params).toEqual({ p0: 'shop', p1: 1.5, p2: ['a', 'b'] });
  });

  it('joins fragments with a separator and takes trusted text as it is', () => {
    const conditions = [sql`a = ${param.int(1)}`, sql`b = ${param.int(2)}`];
    const query = compile(sql`SELECT ${raw('count()')} WHERE ${join(conditions, ' AND ')}`);

    expect(query.query).toBe('SELECT count() WHERE a = {p0:Int64} AND b = {p1:Int64}');
    expect(query.params).toEqual({ p0: 1, p1: 2 });
  });

  it('gives no condition text when there is nothing to join', () => {
    expect(compile(join([], ' AND ')).query).toBe('');
  });
});
