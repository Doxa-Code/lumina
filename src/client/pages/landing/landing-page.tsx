import { lazy, Suspense, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  FileText,
  Network,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { CodeBlock } from '../../components/ui/code-block';
import { useAuthStore } from '../../stores/authStore';
import { landingActions, type LandingActions } from './landing-actions';

/** three.js is heavy: it loads only here, after the text of the page. */
const TraceGlobe = lazy(() => import('./trace-globe'));

const COPYRIGHT_YEAR = new Date().getFullYear();

const HIGHLIGHTS = [
  { value: 'OTLP', label: 'over HTTP' },
  { value: '3', label: 'signals, linked' },
  { value: '0', label: 'agents to install' },
];

const SIGNALS = ['Traces', 'Logs', 'Metrics', 'Errors', 'Service map', 'Alerts', 'Dashboards', 'Queries'];

const FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Activity,
    title: 'Distributed traces',
    description: 'Follow one request through every service it touches, span by span, with the time each step took.',
  },
  {
    icon: FileText,
    title: 'Structured logs',
    description: 'Search logs by any attribute and jump from a log line to the request that wrote it.',
  },
  {
    icon: BarChart3,
    title: 'Metrics',
    description: 'Latency, throughput and error rate per service and per endpoint, from the data you already send.',
  },
  {
    icon: AlertTriangle,
    title: 'Errors',
    description: 'Exceptions grouped by kind, with the stack, the count and the requests that hit them.',
  },
  {
    icon: Network,
    title: 'Service map',
    description: 'The services that talk to each other, drawn from real traffic, never from a diagram that got old.',
  },
  {
    icon: Bell,
    title: 'Alerts & dashboards',
    description: 'Be told when a number crosses the line, and build the boards your team looks at every morning.',
  },
];

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-sans text-lg font-bold uppercase tracking-tight">
      <img src="/assets/logo-icon.svg" alt="" className="h-8 w-8" />
      Tracklime
    </Link>
  );
}

function Actions({ actions, size }: { actions: LandingActions; size?: 'default' | 'lg' }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button asChild size={size}>
        <Link to={actions.primary.href}>
          {actions.primary.label}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
      {actions.secondary && (
        <Button asChild variant="outline" size={size}>
          <Link to={actions.secondary.href}>{actions.secondary.label}</Link>
        </Button>
      )}
    </div>
  );
}

function SectionHeading({ index, label, title }: { index: string; label: string; title: ReactNode }) {
  return (
    <div className="mb-10 max-w-3xl">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-primary">
        {index} / {label}
      </p>
      <h2 className="font-sans text-3xl font-bold uppercase leading-none tracking-tight sm:text-5xl">{title}</h2>
    </div>
  );
}

/** The frame of the 3D picture: corner marks and captions, like a figure in a technical drawing. */
function GlobeFrame({ children }: { children: ReactNode }) {
  const corner = 'pointer-events-none absolute h-5 w-5 border-primary';
  return (
    <div className="relative aspect-square w-full max-w-[640px]">
      <span className={`${corner} left-0 top-0 border-l-2 border-t-2`} />
      <span className={`${corner} right-0 top-0 border-r-2 border-t-2`} />
      <span className={`${corner} bottom-0 left-0 border-b-2 border-l-2`} />
      <span className={`${corner} bottom-0 right-0 border-b-2 border-r-2`} />
      <p className="pointer-events-none absolute left-7 top-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Fig. 01 — Requests across services
      </p>
      <div className="absolute inset-0">{children}</div>
      <ul className="pointer-events-none absolute bottom-2 left-7 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 bg-primary" /> Service
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-primary" /> Request
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-destructive" /> Failing
        </li>
        <li className="hidden sm:block">Drag to spin</li>
      </ul>
    </div>
  );
}

function instrumentationSnippet(origin: string) {
  return [
    '# Any OpenTelemetry SDK or Collector, any language',
    `OTEL_EXPORTER_OTLP_ENDPOINT=${origin}`,
    'OTEL_EXPORTER_OTLP_PROTOCOL=http/json',
    'OTEL_EXPORTER_OTLP_HEADERS=x-api-key=<your API key>',
    'OTEL_SERVICE_NAME=checkout-api',
  ].join('\n');
}

const STEPS = [
  { title: 'Create a project', description: 'Sign up, create a project and copy its API key.' },
  { title: 'Point your exporter', description: 'Send OTLP over HTTP to Tracklime. No agent, no proprietary SDK.' },
  { title: 'Watch it arrive', description: 'Traces, logs and metrics show up within seconds, already linked.' },
];

/** The public homepage: what Tracklime is, shown with a 3D globe of services and requests. */
export function LandingPage() {
  const signedIn = useAuthStore((state) => Boolean(state.token));
  const actions = landingActions(signedIn);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b-2 border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-6 font-mono text-xs uppercase tracking-widest text-muted-foreground md:flex">
            <a href="#features" className="hover:text-primary">Features</a>
            <a href="#how-it-works" className="hover:text-primary">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            {actions.secondary && (
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link to={actions.secondary.href}>{actions.secondary.label}</Link>
              </Button>
            )}
            <Button asChild size="sm">
              <Link to={actions.primary.href}>{actions.primary.label}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative border-b-2 border-border">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(hsl(var(--border)/0.35)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border)/0.35)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:min-h-[min(calc(100vh-4rem),880px)] lg:grid-cols-[1.05fr_1fr] lg:py-0">
            <div className="min-w-0">
              <p className="mb-6 inline-block border-2 border-primary px-3 py-1 font-mono text-xs uppercase tracking-[0.2em] text-primary">
                OpenTelemetry-native observability
              </p>
              <h1 className="font-sans text-5xl font-bold uppercase leading-[0.9] tracking-tighter sm:text-7xl xl:text-8xl">
                See <span className="text-primary">every request</span> cross your system.
              </h1>
              <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
                Traces, logs and metrics in one place, linked by the request that produced them. Send OTLP, find
                the slow span and the failing service in seconds.
              </p>
              <div className="mt-8">
                <Actions actions={actions} size="lg" />
              </div>
              <dl className="mt-12 grid max-w-lg grid-cols-3 border-2 border-border">
                {HIGHLIGHTS.map(({ value, label }, index) => (
                  <div key={label} className={index > 0 ? 'border-l-2 border-border p-4' : 'p-4'}>
                    <dt className="sr-only">{label}</dt>
                    <dd className="font-sans text-2xl font-bold text-primary sm:text-3xl">{value}</dd>
                    <dd className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {label}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="flex min-w-0 justify-center lg:justify-end">
              <GlobeFrame>
                <Suspense fallback={null}>
                  <TraceGlobe />
                </Suspense>
              </GlobeFrame>
            </div>
          </div>
        </section>

        <div className="overflow-hidden border-b-2 border-border bg-primary py-3 text-primary-foreground" aria-hidden>
          <div className="flex w-max animate-marquee motion-reduce:animate-none">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0">
                {[...SIGNALS, ...SIGNALS].map((signal, index) => (
                  <span key={index} className="px-6 font-sans text-lg font-bold uppercase tracking-tight">
                    {signal} <span className="ml-6">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section id="features" className="scroll-mt-16 border-b-2 border-border">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <SectionHeading index="01" label="What you get" title={<>Every signal. <br className="hidden sm:block" />One request id.</>} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }, index) => (
                <Card
                  key={title}
                  className="group p-6 transition-all hover:-translate-x-1 hover:-translate-y-1 hover:border-primary hover:shadow-brutalist-primary"
                >
                  <div className="mb-8 flex items-start justify-between">
                    <span className="flex h-11 w-11 items-center justify-center border-2 border-border text-primary transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="font-sans text-xl font-bold uppercase tracking-tight">{title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-16 border-b-2 border-border">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <div className="min-w-0">
              <SectionHeading index="02" label="How it works" title="Live in three steps." />
              <ol className="border-l-2 border-border">
                {STEPS.map((step, index) => (
                  <li key={step.title} className="relative pb-8 pl-8 last:pb-0">
                    <span className="absolute -left-[13px] top-0 flex h-6 w-6 items-center justify-center bg-primary font-mono text-xs font-bold text-primary-foreground">
                      {index + 1}
                    </span>
                    <h3 className="font-sans text-lg font-bold uppercase tracking-tight">{step.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="min-w-0 self-center">
              <CodeBlock title=".env" language="bash" code={instrumentationSnippet(window.location.origin)} />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="border-2 border-primary bg-card p-8 shadow-brutalist-primary sm:p-14">
            <h2 className="max-w-3xl font-sans text-4xl font-bold uppercase leading-none tracking-tighter sm:text-6xl">
              Stop guessing. <span className="text-primary">Start tracing.</span>
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Your next incident is already in the spans you are not looking at.
            </p>
            <div className="mt-8">
              <Actions actions={actions} size="lg" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
          <Logo />
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            © {COPYRIGHT_YEAR} Tracklime · Built on OpenTelemetry
          </p>
        </div>
      </footer>
    </div>
  );
}
