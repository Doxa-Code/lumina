import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/card';
import { BROWSER_SDK_PATH, INSTRUMENTATION_DOCS_PATH, featureDocPath } from '../../lib/app-paths';
import { FEATURE_GROUPS, featureDocsOf, featureGroupTitle } from './feature-docs';
import { useDocsCopy } from './docs-copy';
import { useDocsLocale } from './docs-locale';
import { DocsArticle } from './docs-article';

/** The start of the docs: how to send data, then every feature, one card each. */
export function FeaturesPage() {
  const locale = useDocsLocale();
  const copy = useDocsCopy();
  return (
    <DocsArticle>
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.2em] text-primary">{copy.featuresEyebrow}</p>
        <h1 className="text-3xl font-bold">{copy.featuresTitle}</h1>
        <p className="text-lg text-muted-foreground">
          {copy.featuresIntro(
            <Link className="text-primary hover:underline" to={INSTRUMENTATION_DOCS_PATH}>
              OpenTelemetry
            </Link>,
            <Link className="text-primary hover:underline" to={BROWSER_SDK_PATH}>
              Browser SDK
            </Link>,
          )}
        </p>
      </header>

      {FEATURE_GROUPS.map((group) => (
        <section key={group} className="space-y-3">
          <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{featureGroupTitle(group, locale)}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {featureDocsOf(group, locale).map((feature) => (
              <Link key={feature.slug} to={featureDocPath(feature.slug)} className="group">
                <Card className="flex h-full items-start gap-3 p-4 transition-colors group-hover:border-primary">
                  <feature.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    <span className="block font-medium">{feature.title}</span>
                    <span className="block text-sm text-muted-foreground">{feature.summary}</span>
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </DocsArticle>
  );
}
