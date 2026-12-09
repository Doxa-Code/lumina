import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { GlobeFrame } from '../visualizations/globe-frame';
import { SiteLogo } from './site-logo';

/** three.js is heavy: it loads after the form, and only the wide layout shows it. */
const TraceGlobe = React.lazy(() => import('../visualizations/trace-globe'));

interface AuthShellProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  /** A line under the content, usually the way to another of these pages. */
  footer?: React.ReactNode;
}

/**
 * The frame of the pages someone sees before signing in: the Tracklime logo and the content in a card on one side,
 * and on wide screens the 3D globe of the homepage on the other.
 */
export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="flex flex-col p-4 sm:p-8">
        <header>
          <SiteLogo />
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <Card className="w-full max-w-md shadow-brutalist-primary">
            <CardHeader>
              <span className="text-[10px] uppercase tracking-widest text-primary">Tracklime / Account</span>
              <CardTitle>{title}</CardTitle>
              {description && <CardDescription>{description}</CardDescription>}
            </CardHeader>
            <CardContent className="pt-6">
              {children}
              {footer && <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>}
            </CardContent>
          </Card>
        </main>
        <footer className="text-[10px] uppercase tracking-widest text-muted-foreground">
          OpenTelemetry traces, logs and metrics
        </footer>
      </div>

      <aside className="relative hidden flex-col justify-center gap-10 overflow-hidden border-l-2 border-border p-10 lg:flex xl:p-16">
        <div className="max-w-lg">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Live telemetry</p>
          <p className="mt-3 font-sans text-4xl font-bold uppercase leading-[0.95] tracking-tighter xl:text-5xl">
            See <span className="text-primary">every request</span> cross your system.
          </p>
        </div>
        <GlobeFrame>
          <React.Suspense fallback={null}>
            <TraceGlobe />
          </React.Suspense>
        </GlobeFrame>
      </aside>
    </div>
  );
}
