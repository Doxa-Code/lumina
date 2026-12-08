import { OVERVIEW_PATH } from '../../lib/app-paths';

export interface LandingAction {
  label: string;
  href: string;
}

export interface LandingActions {
  primary: LandingAction;
  secondary: LandingAction | null;
}

/** What the homepage offers: a visitor is invited in, a signed-in user goes back to the app. */
export function landingActions(signedIn: boolean): LandingActions {
  if (signedIn) return { primary: { label: 'Open dashboard', href: OVERVIEW_PATH }, secondary: null };
  return {
    primary: { label: 'Start for free', href: '/register' },
    secondary: { label: 'Sign in', href: '/login' },
  };
}
