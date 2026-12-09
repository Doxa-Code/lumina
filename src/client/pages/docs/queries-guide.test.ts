import { describe, expect, it } from 'vitest';
import { featureDocBySlug } from './feature-docs';
import { sectionId } from './docs-text';
import { QUERIES_GUIDE, queriesGuide } from './queries-guide';

describe('QUERIES_GUIDE', () => {
  it('gives every section an anchor of its own', () => {
    const ids = QUERIES_GUIDE.sections.map((section) => sectionId(section.heading));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('points "Read next" at feature pages that exist', () => {
    for (const slug of QUERIES_GUIDE.related) expect(featureDocBySlug(slug), slug).not.toBeNull();
  });

  it('is read in English unless Portuguese is asked for', () => {
    expect(queriesGuide('en')).toBe(QUERIES_GUIDE);
    expect(queriesGuide('pt').summary).toMatch(/^Todas as formas/);
  });
});

describe('the queries guide in Portuguese', () => {
  const portuguese = queriesGuide('pt');

  it('follows the English guide section by section, with the same examples', () => {
    expect(portuguese.sections).toHaveLength(QUERIES_GUIDE.sections.length);
    QUERIES_GUIDE.sections.forEach((section, index) => {
      const translated = portuguese.sections[index];
      expect(translated.code?.language, section.heading).toBe(section.code?.language);
      expect(translated.code?.code.split('\n').length, section.heading).toBe(section.code?.code.split('\n').length);
      expect(translated.items?.length, section.heading).toBe(section.items?.length);
    });
    expect(portuguese.related).toEqual(QUERIES_GUIDE.related);
  });

  it('gives every section an anchor of its own', () => {
    const ids = portuguese.sections.map((section) => sectionId(section.heading));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
