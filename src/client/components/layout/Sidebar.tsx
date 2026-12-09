import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  FileText,
  BarChart3,
  Search,
  AlertTriangle,
  Settings,
  Key,
  Server,
  Home,
  LayoutDashboard,
  Network,
  Users,
  Rocket,
  BookText,
  HeartPulse,
  Megaphone,
  BookOpen,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { activeHrefOf } from './active-nav-item';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { ASSISTANT_PATH, DEPLOYMENTS_PATH, DOCS_PATH, END_USERS_PATH, OVERVIEW_PATH, RUNBOOKS_PATH, STATUS_PAGE_SETTINGS_PATH, UPTIME_PATH } from '../../lib/app-paths';

// Grouped like the docs: what runs, what went wrong, and who it reached. A rule between groups.
const navigationGroups: NavigationItem[][] = [
  [
    { name: 'Overview', href: OVERVIEW_PATH, icon: Home },
    { name: 'Assistant', href: ASSISTANT_PATH, icon: Sparkles },
    { name: 'Dashboards', href: '/dashboards', icon: LayoutDashboard },
    { name: 'Services', href: '/services', icon: Server },
    { name: 'Service Map', href: '/services/map', icon: Network },
  ],
  [
    { name: 'Requests', href: '/traces', icon: Activity },
    { name: 'Logs', href: '/logs', icon: FileText },
    { name: 'Metrics', href: '/metrics', icon: BarChart3 },
    { name: 'Errors', href: '/errors', icon: AlertTriangle },
    { name: 'Queries', href: '/queries', icon: Search },
  ],
  [
    { name: 'End users', href: END_USERS_PATH, icon: Users },
    { name: 'Deployments', href: DEPLOYMENTS_PATH, icon: Rocket },
    { name: 'Uptime', href: UPTIME_PATH, icon: HeartPulse },
    { name: 'Status page', href: STATUS_PAGE_SETTINGS_PATH, icon: Megaphone },
    { name: 'Runbooks', href: RUNBOOKS_PATH, icon: BookOpen },
  ],
];

const settingsNavigation: NavigationItem[] = [
  { name: 'Settings', href: '/settings', icon: Settings },
  { name: 'API Keys', href: '/settings/api-keys', icon: Key },
  { name: 'Docs', href: DOCS_PATH, icon: BookText, external: true },
];

type NavigationItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  external?: boolean;
};

function SidebarLink({ item, isActive }: { item: NavigationItem; isActive: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={item.href}
          // The docs are a public site of their own: they open beside the app, not in place of it.
          {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          aria-label={item.name}
          aria-current={isActive ? 'page' : undefined}
          className={cn(
            'relative mx-auto flex h-10 w-10 items-center justify-center transition-colors',
            isActive
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          )}
        >
          <item.icon className="h-5 w-5" aria-hidden />
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right">{item.name}</TooltipContent>
    </Tooltip>
  );
}

export function Sidebar() {
  const location = useLocation();
  const activeHref = activeHrefOf(location.pathname, [...navigationGroups.flat(), ...settingsNavigation].map((item) => item.href));

  return (
    <TooltipProvider delayDuration={150} skipDelayDuration={300}>
      <div className="flex h-full w-16 shrink-0 flex-col border-r-2 bg-card">
        <div className="flex h-14 shrink-0 items-center justify-center border-b-2">
          <img src="/assets/logo-icon.svg" alt="Tracklime" className="h-8 w-8" />
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main">
          {navigationGroups.map((group, index) => (
            <div key={group[0].name} className={cn('space-y-1', index > 0 && 'mt-3 border-t-2 border-border pt-3')}>
              {group.map((item) => (
                <SidebarLink key={item.name} item={item} isActive={item.href === activeHref} />
              ))}
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t-2 px-2 py-3">
          {settingsNavigation.map((item) => (
            <SidebarLink key={item.name} item={item} isActive={item.href === activeHref} />
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}
