import { describe, expect, it } from 'vitest';
import { spanLabel } from './span-label';

function span(name: string, attributes: Record<string, unknown> = {}) {
  return { name, attributes };
}

describe('spanLabel', () => {
  it('splits the span name into a muted lead word and the rest', () => {
    expect(spanLabel(span('fetch GET /'))).toEqual({ lead: 'fetch', rest: 'GET /' });
    expect(spanLabel(span('kv USER put'))).toEqual({ lead: 'kv', rest: 'USER put' });
  });

  it('shows a one-word name whole, with no lead', () => {
    expect(spanLabel(span('handler'))).toEqual({ lead: '', rest: 'handler' });
  });

  it('names an HTTP span by its method and path', () => {
    expect(spanLabel(span('GET', { 'http.method': 'GET', 'http.target': '/prod/pokemon/Nidorino' }))).toEqual({
      lead: 'GET',
      rest: '/prod/pokemon/Nidorino',
    });
    expect(spanLabel(span('GET', { 'http.method': 'GET', 'http.url': 'https://api.example.com/users?page=2' }))).toEqual({
      lead: 'GET',
      rest: '/users',
    });
  });

  it('names a database span by its operation and table', () => {
    expect(spanLabel(span('query', { 'db.operation': 'SELECT', 'db.sql.table': 'users' }))).toEqual({
      lead: 'SELECT',
      rest: 'users',
    });
  });

  it('names an RPC span by its method', () => {
    expect(spanLabel(span('grpc', { 'rpc.method': 'GetUser' }))).toEqual({ lead: '', rest: 'GetUser' });
  });
});
