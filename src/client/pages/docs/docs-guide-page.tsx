import { DocsArticle } from './docs-article';
import { useDocsCopy } from './docs-copy';
import type { DocsGuide } from './docs-guide';
import { featureScreenOf } from './docs-screens';
import { DocsSections, ReadNext } from './docs-sections';
import { sectionId } from './docs-text';

/** A guide of the docs: its header, its screenshots, a table of contents, the sections and what to read next. */
export function DocsGuidePage({ guide }: { guide: DocsGuide }) {
  const copy = useDocsCopy();
  const screens = (guide.screens ?? []).flatMap((screen) => {
    const src = featureScreenOf(screen.slug);
    return src ? [{ ...screen, src }] : [];
  });
  return (
    <DocsArticle>
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.2em] text-primary">{copy.getStarted}</p>
        <h1 className="text-3xl font-bold">{guide.title}</h1>
        <p className="text-lg text-muted-foreground">{guide.summary}</p>
      </header>

      {screens.length > 0 && (
        <div className="grid max-w-5xl gap-6 md:grid-cols-2">
          {screens.map((screen) => (
            <figure key={screen.slug} className="space-y-2">
              <a href={screen.src} target="_blank" rel="noreferrer" className="block">
                <img
                  src={screen.src}
                  alt={screen.caption}
                  width={2160}
                  height={1350}
                  loading="lazy"
                  className="h-auto w-full border-2 border-border transition-colors hover:border-primary"
                />
              </a>
              <figcaption className="text-sm text-muted-foreground">{screen.caption}</figcaption>
            </figure>
          ))}
        </div>
      )}

      <nav aria-label={copy.onThisPage} className="space-y-2 border-l-2 border-primary pl-4">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{copy.onThisPage}</p>
        <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 xl:grid-cols-3">
          {guide.sections.map((section) => (
            <li key={section.heading}>
              <a className="text-muted-foreground hover:text-primary hover:underline" href={`#${sectionId(section.heading)}`}>
                {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <DocsSections sections={guide.sections} />

      <ReadNext slugs={guide.related} />
    </DocsArticle>
  );
}
