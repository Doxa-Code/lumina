import { describe, expect, it } from 'vitest';
import { authorizationRequestFrom, loginPathFor, safeNextPath } from './oauth-authorization';

describe('authorizationRequestFrom', () => {
  it('reads the OAuth authorization request from the query of /oauth/authorize', () => {
    const query = new URLSearchParams(
      'response_type=code&client_id=c1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb&code_challenge=abc&code_challenge_method=S256&scope=read+write&state=xyz',
    );
    expect(authorizationRequestFrom(query)).toEqual({
      clientId: 'c1',
      redirectUri: 'https://claude.ai/cb',
      responseType: 'code',
      codeChallenge: 'abc',
      codeChallengeMethod: 'S256',
      scope: 'read write',
      state: 'xyz',
    });
  });

  it('reads missing parameters as empty, and a missing scope or state as none', () => {
    expect(authorizationRequestFrom(new URLSearchParams(''))).toEqual({
      clientId: '',
      redirectUri: '',
      responseType: '',
      codeChallenge: '',
      codeChallengeMethod: '',
      scope: null,
      state: null,
    });
  });
});

describe('safeNextPath', () => {
  it('takes a path of this app', () => {
    expect(safeNextPath('/oauth/authorize?client_id=c1')).toBe('/oauth/authorize?client_id=c1');
  });

  it('refuses anything that could leave the app', () => {
    for (const next of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)']) {
      expect(safeNextPath(next)).toBeNull();
    }
  });
});

describe('loginPathFor', () => {
  it('sends the user to sign in and back to where they were', () => {
    expect(loginPathFor('/oauth/authorize?client_id=c1&state=a b')).toBe('/login?next=%2Foauth%2Fauthorize%3Fclient_id%3Dc1%26state%3Da%20b');
  });
});
