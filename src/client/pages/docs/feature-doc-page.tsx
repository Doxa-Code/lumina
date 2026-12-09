import { Link, useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { FEATURE_DOCS_PATH } from '../../lib/app-paths';
import { featureDocBySlug, featureGroupTitle } from './feature-docs';
import { useDocsCopy } from './docs-copy';
import { useDocsLocale } from './docs-locale';
import { DocsArticle } from './docs-article';
import { DocsSections, ReadNext } from './docs-sections';
import { featureScreenOf } from './docs-screens';

/** The page of one feature: what it is for, where it lives in the app and how it works. */
export function FeatureDocPage() {
  const { slug } = useParams();
  const locale = useDocsLocale();
  const copy = useDocsCopy();
  const feature = featureDocBySlug(slug, locale);

  if (!feature) {
    return (
      <DocsArticle>
        <h1 className="text-2xl font-bold">{copy.pageNotFound}</h1>
        <p className="text-muted-foreground">
          {copy.noFeatureHere}{' '}
          <Link className="text-primary hover:underline" to={FEATURE_DOCS_PATH}>
            {copy.seeAllFeatures}
          </Link>
        </p>
      </DocsArticle>
    );
  }

  const Icon = feature.icon;
  const screen = featureScreenOf(feature.slug);
  return (
    <DocsArticle>
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.2em] text-primary">{featureGroupTitle(feature.group, locale)}</p>
        <h1 className="flex items-center gap-3 text-3xl font-bold">
          <Icon className="h-7 w-7 text-primary" aria-hidden="true" />
          {feature.title}
        </h1>
        <p className="text-lg text-muted-foreground">{feature.summary}</p>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {copy.inTheApp} <span className="text-foreground">{feature.whereInApp}</span>
          </span>
        </p>
      </header>

      {screen && (
        <figure className="max-w-3xl space-y-2">
          <a href={screen} target="_blank" rel="noreferrer" className="block">
            <img
              src={screen}
              alt={copy.screenAlt(feature.title)}
              width={2160}
              height={1350}
              loading="lazy"
              className="h-auto w-full border-2 border-border transition-colors hover:border-primary"
            />
          </a>
          <figcaption className="text-sm text-muted-foreground">{copy.screenCaption}</figcaption>
        </figure>
      )}

      <DocsSections sections={feature.sections} />

      <ReadNext slugs={feature.related} />
    </DocsArticle>
  );
}
