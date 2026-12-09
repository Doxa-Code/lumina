import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Card } from '../../components/ui/card';
import { CodeBlock } from '../../components/ui/code-block';
import { featureDocPath } from '../../lib/app-paths';
import { featureDocBySlug, featureDocCode, type FeatureDoc, type FeatureDocSection } from './feature-docs';
import { inlineParts, sectionId } from './docs-text';
import { useDocsCopy } from './docs-copy';
import { useDocsLocale } from './docs-locale';

/** A text of the docs, with the parts written between backticks shown as code. */
export function DocsText({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((part, index) =>
        part.code ? (
          <code key={index} className="break-words bg-secondary px-1 py-0.5 font-mono text-sm text-foreground">
            {part.text}
          </code>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

/** The sections of a page of the docs, each with an anchor made from its heading. */
export function DocsSections({ sections }: { sections: FeatureDocSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.heading} id={sectionId(section.heading)} className="scroll-mt-6 space-y-3">
          <h2 className="text-xl font-bold">{section.heading}</h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="leading-relaxed text-muted-foreground">
              <DocsText text={paragraph} />
            </p>
          ))}
          {section.items && (
            <ul className="list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground marker:text-primary">
              {section.items.map((item) => (
                <li key={item}>
                  <DocsText text={item} />
                </li>
              ))}
            </ul>
          )}
          {section.code && <CodeBlock code={featureDocCode(section.code.code, window.location.origin)} language={section.code.language} />}
        </section>
      ))}
    </>
  );
}

/** Links to the feature pages worth reading next. */
export function ReadNext({ slugs }: { slugs: string[] }) {
  const locale = useDocsLocale();
  const copy = useDocsCopy();
  const related = slugs.map((slug) => featureDocBySlug(slug, locale)).filter((doc): doc is FeatureDoc => doc !== null);
  if (related.length === 0) return null;
  return (
    <section className="space-y-3 border-t-2 border-border pt-6">
      <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{copy.readNext}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {related.map((doc) => (
          <Link key={doc.slug} to={featureDocPath(doc.slug)} className="group">
            <Card className="flex h-full items-start gap-3 p-4 transition-colors group-hover:border-primary">
              <doc.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{doc.title}</span>
                <span className="block text-sm text-muted-foreground">{doc.summary}</span>
              </span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
