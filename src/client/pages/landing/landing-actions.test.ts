import { describe, expect, it } from 'vitest';
import { OVERVIEW_PATH } from '../../lib/app-paths';
import { landingActions } from './landing-actions';

describe('landingActions', () => {
  it('invites a visitor to create an account or to sign in', () => {
    expect(landingActions(false)).toEqual({
      primary: { label: 'Start for free', href: '/register' },
      secondary: { label: 'Sign in', href: '/login' },
    });
  });

  it('takes a signed-in user back to the overview, with nothing else to offer', () => {
    expect(landingActions(true)).toEqual({
      primary: { label: 'Open dashboard', href: OVERVIEW_PATH },
      secondary: null,
    });
  });
});
