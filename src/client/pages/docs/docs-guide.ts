import type { FeatureDocSection } from './feature-docs';

/** A screenshot shown at the top of a guide: the file in assets/docs-screens named `<slug>.webp`, and what it shows. */
export interface DocsGuideScreen {
  slug: string;
  caption: string;
}

/** A page of the docs that teaches one subject across features, read top to bottom. */
export interface DocsGuide {
  title: string;
  /** One sentence: what the guide teaches. */
  summary: string;
  sections: FeatureDocSection[];
  /** Slugs of the feature pages worth reading next. */
  related: string[];
  screens?: DocsGuideScreen[];
}
