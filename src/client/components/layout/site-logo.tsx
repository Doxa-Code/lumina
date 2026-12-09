import { Link } from 'react-router-dom';
import { LANDING_PATH } from '../../lib/app-paths';

/** The mark and name of Tracklime on the public pages, leading back to the homepage. */
export function SiteLogo() {
  return (
    <Link to={LANDING_PATH} className="flex items-center gap-1.5 font-sans text-lg font-bold uppercase tracking-tight">
      <img src="/assets/logo-icon.svg" alt="" className="h-11 w-11" />
      Tracklime
    </Link>
  );
}
