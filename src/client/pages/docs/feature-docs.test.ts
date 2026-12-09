import { describe, expect, it } from 'vitest';
import { sectionId } from './docs-text';
import { DOCS_COPY } from './docs-copy';
import { DOCS_LOCALES } from './docs-locale';
import { DOCS_NAV_GROUP_MAX_LENGTH, DOCS_NAV_MAX_LENGTH, FEATURE_DOCS, FEATURE_GROUPS, featureDocBySlug, featureDocCode, featureDocsOf, featureGroupTitle, featureNavTitle } from './feature-docs';
import { FEATURE_DOCS_PT } from './feature-docs-pt';

describe('FEATURE_DOCS', () => {
  it('gives each feature its own kebab-case address', () => {
    const slugs = FEATURE_DOCS.map((feature) => feature.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('points every related feature at a page that exists, never at itself', () => {
    for (const feature of FEATURE_DOCS) {
      for (const related of feature.related) {
        expect(related).not.toBe(feature.slug);
        expect(featureDocBySlug(related), `${feature.slug} → ${related}`).not.toBeNull();
      }
    }
  });

  it('explains every feature with a summary and at least one section', () => {
    for (const feature of FEATURE_DOCS) {
      expect(feature.summary.length).toBeGreaterThan(0);
      expect(feature.sections.length).toBeGreaterThan(0);
    }
  });

  it('lists every feature under one of the groups, and leaves no group empty', () => {
    expect(FEATURE_GROUPS.flatMap((group) => featureDocsOf(group))).toHaveLength(FEATURE_DOCS.length);
    for (const group of FEATURE_GROUPS) expect(featureDocsOf(group).length).toBeGreaterThan(0);
  });
});

describe('the feature docs in Portuguese', () => {
  it('translates every feature, and nothing that is not a feature', () => {
    expect(Object.keys(FEATURE_DOCS_PT).sort()).toEqual(FEATURE_DOCS.map((feature) => feature.slug).sort());
  });

  it('follows the English page section by section, keeping its code', () => {
    for (const english of FEATURE_DOCS) {
      const portuguese = featureDocBySlug(english.slug, 'pt')!;
      expect(portuguese.sections, english.slug).toHaveLength(english.sections.length);
      english.sections.forEach((section, index) => {
        const translated = portuguese.sections[index];
        expect(Boolean(translated.code), `${english.slug} → ${section.heading}`).toBe(Boolean(section.code));
        expect(translated.items?.length, `${english.slug} → ${section.heading}`).toBe(section.items?.length);
        expect(translated.paragraphs?.length, `${english.slug} → ${section.heading}`).toBe(section.paragraphs?.length);
      });
    }
  });

  it('gives every section of a page an anchor of its own', () => {
    for (const feature of FEATURE_DOCS) {
      const ids = featureDocBySlug(feature.slug, 'pt')!.sections.map((section) => sectionId(section.heading));
      expect(new Set(ids).size, feature.slug).toBe(ids.length);
    }
  });

  it('keeps the address, group, icon and related pages of the English page', () => {
    const portuguese = featureDocBySlug('logs', 'pt')!;
    const english = featureDocBySlug('logs')!;
    expect(portuguese.title).toBe('Logs');
    expect(portuguese.summary).not.toBe(english.summary);
    expect({ ...portuguese, title: '', summary: '', whereInApp: '', sections: [] }).toEqual({ ...english, title: '', summary: '', whereInApp: '', sections: [] });
  });

  it('names every group in Portuguese', () => {
    expect(featureGroupTitle('Observe', 'pt')).toBe('Observar');
    expect(featureGroupTitle('Observe', 'en')).toBe('Observe');
    expect(featureDocsOf('Observe', 'pt').map((feature) => feature.title)).toContain('Métricas');
  });
});

describe('the docs menu', () => {
  it('names every page short enough for one line, in every language', () => {
    for (const locale of DOCS_LOCALES) {
      const copy = DOCS_COPY[locale];
      const names = [copy.allFeatures, copy.instrumentation, copy.queries, ...FEATURE_GROUPS.flatMap((group) => featureDocsOf(group, locale).map(featureNavTitle))];
      for (const name of names) expect(name.length, `${locale}: ${name}`).toBeLessThanOrEqual(DOCS_NAV_MAX_LENGTH);
    }
  });

  it('titles every group of the menu short enough for one line, in every language', () => {
    for (const locale of DOCS_LOCALES) {
      const copy = DOCS_COPY[locale];
      const titles = [copy.getStarted, copy.forLanguageModels, ...FEATURE_GROUPS.map((group) => featureGroupTitle(group, locale))];
      for (const title of titles) expect(title.length, `${locale}: ${title}`).toBeLessThanOrEqual(DOCS_NAV_GROUP_MAX_LENGTH);
    }
  });
});

describe('featureDocBySlug', () => {
  it('finds nothing for an address no feature has', () => {
    expect(featureDocBySlug('nope')).toBeNull();
    expect(featureDocBySlug(undefined)).toBeNull();
  });
});

describe('featureDocCode', () => {
  it('points a code sample at the origin the docs are served from', () => {
    expect(featureDocCode('curl {{origin}}/v1/deployments', 'https://tracklime.io')).toBe('curl https://tracklime.io/v1/deployments');
  });
});
