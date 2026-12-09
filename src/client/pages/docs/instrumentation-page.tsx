import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/card';
import { CodeBlock } from '../../components/ui/code-block';
import { Tabs } from '../../components/ui/tabs';
import { ExternalTextLink, TextLink } from '../../components/ui/text-link';
import { API_KEYS_PATH, BROWSER_SDK_PATH, FEATURE_DOCS_PATH, INSTRUMENTATION_DOCS_PATH } from '../../lib/app-paths';
import { cn } from '../../lib/utils';
import { DocsArticle } from './docs-article';
import { instrumentationExampleCode } from './instrumentation-example-code';
import { OTLP_SIGNALS, instrumentationExampleOf, instrumentationLanguages, instrumentationSummary } from './instrumentation-examples';
import { useDocsCopy } from './docs-copy';
import { useDocsLocale } from './docs-locale';
import { serializeInstrumentationSearchParams, useInstrumentationSearchParams } from './instrumentation-search-params';

const eyebrow = 'text-xs uppercase tracking-[0.2em]';

/** How to send traces, metrics and logs with OpenTelemetry: where to, and the setup of each language. */
export function InstrumentationPage() {
  const [params, setParams] = useInstrumentationSearchParams();
  const locale = useDocsLocale();
  const copy = useDocsCopy();
  const { language, example } = instrumentationExampleOf(params.language, params.example, locale);
  const origin = window.location.origin;
  const hasTabs = language.examples.length > 1;

  return (
    <DocsArticle>
      <header className="space-y-3">
        <p className={cn(eyebrow, 'text-primary')}>{copy.getStarted}</p>
        <h1 className="text-3xl font-bold">{copy.instrumentation}</h1>
        <p className="text-lg text-muted-foreground">{instrumentationSummary(locale)}</p>
      </header>

      <section aria-labelledby="before-you-start" className="space-y-3">
        <h2 id="before-you-start" className="text-xl font-bold">
          {copy.beforeYouStart}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          <Step number={1} title={copy.createKeyTitle}>
            {copy.createKeyBody((label) => (
              <TextLink to={API_KEYS_PATH}>{label}</TextLink>
            ))}
          </Step>
          <Step number={2} title={copy.pointExporterTitle}>
            {copy.pointExporterBody}
          </Step>
        </ol>
        <Card>
          <dl className="divide-y-2 divide-border text-sm">
            {OTLP_SIGNALS.map((signal) => (
              <EndpointRow key={signal.name} name={copy.signalNames[signal.name] ?? signal.name}>
                <span className="text-muted-foreground">POST</span> {origin}
                {signal.path}
              </EndpointRow>
            ))}
            <EndpointRow name={copy.header}>Authorization: Bearer &lt;your-api-key&gt;</EndpointRow>
          </dl>
        </Card>
      </section>

      <section aria-labelledby="choose-language" className="space-y-3">
        <h2 id="choose-language" className="text-xl font-bold">
          {copy.chooseLanguage}
        </h2>
        <nav aria-label={copy.languagesNav} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {instrumentationLanguages(locale).map((candidate) => {
            const active = candidate.id === language.id;
            return (
              <Link
                key={candidate.id}
                to={serializeInstrumentationSearchParams(INSTRUMENTATION_DOCS_PATH, { language: candidate.id })}
                aria-current={active ? 'true' : undefined}
                className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Card
                  className={cn(
                    'h-full px-3 py-2.5 transition-colors group-hover:border-primary',
                    active && 'border-primary bg-primary/10',
                  )}
                >
                  <span className={cn('block text-sm font-medium', active && 'text-primary')}>{candidate.title}</span>
                  <span className="block text-xs text-muted-foreground">{candidate.description}</span>
                </Card>
              </Link>
            );
          })}
        </nav>
      </section>

      <section aria-labelledby="example-title" className="space-y-4">
        {hasTabs && (
          <Tabs
            aria-label={copy.examplesOf(language.title)}
            items={language.examples.map((candidate) => ({ value: candidate.id, label: candidate.title }))}
            value={example.id}
            onValueChange={(id) => void setParams({ example: id })}
          />
        )}
        <div className="space-y-1">
          <p className={cn(eyebrow, 'text-muted-foreground')}>{language.title}</p>
          {/* With tabs, the active one already shows the title: the heading stays for screen readers only. */}
          <h2 id="example-title" className={hasTabs ? 'sr-only' : 'text-xl font-bold'}>
            {example.title}
          </h2>
          <p className="text-muted-foreground">{example.description}</p>
        </div>
        {language.id === 'browser' && (
          <p className="border-l-2 border-primary pl-3 text-sm text-muted-foreground">
            {copy.useBrowserSdk(<TextLink to={BROWSER_SDK_PATH}>Browser SDK</TextLink>)}
          </p>
        )}
        <CodeBlock
          code={instrumentationExampleCode(example.code, origin)}
          language={example.language}
          highlightLines={example.highlightLines}
        />
        {example.tips && example.tips.length > 0 && (
          <div className="space-y-2">
            <h3 className={cn(eyebrow, 'text-muted-foreground')}>{copy.notes}</h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-primary">
              {example.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="read-more" className="space-y-3 border-t-2 border-border pt-6">
        <h2 id="read-more" className={cn(eyebrow, 'text-muted-foreground')}>
          {copy.readMore}
        </h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <li>
            <TextLink to={FEATURE_DOCS_PATH}>{copy.whatTracklimeDoes}</TextLink>
          </li>
          <li>
            <ExternalTextLink href="https://opentelemetry.io/docs/">{copy.openTelemetryDocs}</ExternalTextLink>
          </li>
          <li>
            <ExternalTextLink href="https://opentelemetry.io/ecosystem/registry/">{copy.instrumentationRegistry}</ExternalTextLink>
          </li>
        </ul>
      </section>
    </DocsArticle>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li>
      <Card className="flex h-full gap-3 p-4">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-primary text-sm font-bold text-primary-foreground">
          {number}
        </span>
        <span className="min-w-0 space-y-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm leading-relaxed text-muted-foreground">{children}</span>
        </span>
      </Card>
    </li>
  );
}

function EndpointRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-4 sm:gap-4">
      <dt className="text-xs uppercase tracking-widest text-muted-foreground sm:pt-0.5">{name}</dt>
      <dd className="min-w-0 overflow-x-auto whitespace-nowrap sm:col-span-3">{children}</dd>
    </div>
  );
}
