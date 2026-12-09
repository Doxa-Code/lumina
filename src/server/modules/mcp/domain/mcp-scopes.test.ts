import { describe, expect, it } from 'vitest';
import { McpScopes } from './mcp-scopes.js';

describe('McpScopes', () => {
  it('reads the space-separated scope of an OAuth request, ignoring unknown and repeated scopes', () => {
    expect(McpScopes.parse('write  read openid read').list).toEqual(['read', 'write']);
  });

  it('grants every scope when the request names none it knows', () => {
    expect(McpScopes.parse(undefined).list).toEqual(['read', 'write']);
    expect(McpScopes.parse('openid profile').list).toEqual(['read', 'write']);
  });

  it('always keeps read: a connection that can write can also see what it changes', () => {
    expect(McpScopes.parse('write').list).toEqual(['read', 'write']);
    expect(McpScopes.of(['write']).list).toEqual(['read', 'write']);
  });

  it('lets read run queries and write run mutations', () => {
    const readOnly = McpScopes.of(['read']);
    expect(readOnly.allows('query')).toBe(true);
    expect(readOnly.allows('mutation')).toBe(false);
    expect(McpScopes.of(['read', 'write']).allows('mutation')).toBe(true);
  });

  it('narrows to the scopes the user granted, never beyond the requested ones', () => {
    expect(McpScopes.parse('read').narrowTo(['read', 'write']).list).toEqual(['read']);
    expect(McpScopes.parse('read write').narrowTo(['read']).list).toEqual(['read']);
  });

  it('writes itself back as the OAuth scope parameter', () => {
    expect(McpScopes.of(['write', 'read']).toString()).toBe('read write');
  });
});
