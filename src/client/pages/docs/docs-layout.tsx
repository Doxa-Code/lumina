import { Suspense, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { PageLoading } from '../../components/ui/page-loading';
import { SiteLogo } from '../../components/layout/site-logo';
import { BROWSER_SDK_PATH, FEATURE_DOCS_PATH, INSTRUMENTATION_DOCS_PATH, MCP_DOCS_PATH, QUERIES_DOCS_PATH, featureDocPath } from '../../lib/app-paths';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';
import { landingActions, type LandingAction } from '../landing/landing-actions';
import { DOCS_COPY } from './docs-copy';
import { DOCS_LOCALES, DOCS_LOCALE_NAMES, DOCS_LOCALE_TAGS, useDocsLocaleStore } from './docs-locale';
import { FEATURE_GROUPS, featureDocsOf, featureGroupTitle, featureNavTitle } from './feature-docs';

/** The docs as markdown for language models; every page also has a `.md` version, listed in llms.txt. */
const LLMS_FILES = ['/llms.txt', '/llms-full.txt'] as const;

const navLinkClass =({ isActive }: { isActive: boolean }) =>
  cn(
    'block truncate whitespace-nowrap px-3 py-1.5 text-sm transition-colors',
    isActive ? 'bg-primary font-medium text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
  );

/** The public docs: open to everyone, outside the app, with a way into it, in English or Portuguese. */
export function DocsLayout() {
  const signedIn = useAuthStore((state) => Boolean(state.token));
  const actions = landingActions(signedIn);
  const locale = useDocsLocaleStore((state) => state.locale);
  const copy = DOCS_COPY[locale];
  const actionLabel = (action: LandingAction) => copy.actions[action.href] ?? action.label;
  const getStarted = [
    { name: copy.allFeatures, href: FEATURE_DOCS_PATH, end: true },
    { name: copy.instrumentation, href: INSTRUMENTATION_DOCS_PATH, end: false },
    { name: copy.queries, href: QUERIES_DOCS_PATH, end: false },
    { name: 'Browser SDK', href: BROWSER_SDK_PATH, end: false },
    { name: copy.mcp, href: MCP_DOCS_PATH, end: false },
  ];

  return (
    <div lang={DOCS_LOCALE_TAGS[locale]} className="flex h-screen flex-col bg-background text-foreground">
      <header className="shrink-0 border-b-2 border-border bg-background">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <SiteLogo />
            <span className="hidden text-xs uppercase tracking-widest text-primary sm:inline">{copy.docs}</span>
          </div>
          <div className="flex items-center gap-2">
            <DocsLocaleSwitch label={copy.language} />
            {actions.secondary && (
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link to={actions.secondary.href}>{actionLabel(actions.secondary)}</Link>
              </Button>
            )}
            <Button asChild size="sm">
              <Link to={actions.primary.href}>{actionLabel(actions.primary)}</Link>
            </Button>
          </div>
        </div>
        {/* Every name in the menus fits in one line (DOCS_NAV_MAX_LENGTH). Small screens have no sidebar: the top pages are reached from here, and every feature from "All features". */}
        <nav aria-label={copy.sectionsNav} className="flex gap-1 overflow-x-auto border-t-2 border-border px-4 py-2 md:hidden">
          {getStarted.map((item) => (
            <NavLink key={item.href} to={item.href} end={item.end} className={(state) => cn(navLinkClass(state), 'whitespace-nowrap')}>
              {item.name}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav aria-label={copy.docs} className="hidden w-60 shrink-0 space-y-6 overflow-y-auto border-r-2 border-border px-3 py-6 md:block">
          <DocsNavGroup title={copy.getStarted}>
            {getStarted.map((item) => (
              <NavLink key={item.href} to={item.href} end={item.end} className={navLinkClass}>
                {item.name}
              </NavLink>
            ))}
          </DocsNavGroup>
          {FEATURE_GROUPS.map((group) => (
            <DocsNavGroup key={group} title={featureGroupTitle(group, locale)}>
              {featureDocsOf(group, locale).map((feature) => (
                <NavLink key={feature.slug} to={featureDocPath(feature.slug)} className={navLinkClass}>
                  {featureNavTitle(feature)}
                </NavLink>
              ))}
            </DocsNavGroup>
          ))}
          {/* Served by the server, not by the router: plain links, in a new tab. */}
          <DocsNavGroup title={copy.forLanguageModels}>
            {LLMS_FILES.map((file) => (
              <a key={file} href={file} target="_blank" rel="noreferrer" className={navLinkClass({ isActive: false })}>
                {file.slice(1)}
              </a>
            ))}
          </DocsNavGroup>
        </nav>
        <main className="min-h-0 min-w-0 flex-1">
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/** The language the docs are read in, one button per language, each named in its own language. */
function DocsLocaleSwitch({ label }: { label: string }) {
  const locale = useDocsLocaleStore((state) => state.locale);
  const setLocale = useDocsLocaleStore((state) => state.setLocale);
  return (
    <div role="group" aria-label={label} className="flex border-2 border-border">
      {DOCS_LOCALES.map((candidate) => (
        <button
          key={candidate}
          type="button"
          lang={DOCS_LOCALE_TAGS[candidate]}
          title={DOCS_LOCALE_NAMES[candidate]}
          aria-label={DOCS_LOCALE_NAMES[candidate]}
          aria-pressed={candidate === locale}
          onClick={() => setLocale(candidate)}
          className={cn(
            'px-2 py-1 text-xs font-bold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            candidate === locale ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {candidate}
        </button>
      ))}
    </div>
  );
}

function DocsNavGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 truncate whitespace-nowrap px-3 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{title}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}
