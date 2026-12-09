import { describe, expect, it } from 'vitest';
import { featureScreenOf } from './docs-screens';
import { sectionId } from './docs-text';
import { featureDocBySlug, featureDocCode } from './feature-docs';
import { MCP_GUIDE, mcpGuide } from './mcp-guide';

describe('MCP_GUIDE', () => {
  it('gives every section an anchor of its own', () => {
    const ids = MCP_GUIDE.sections.map((section) => sectionId(section.heading));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('points "Read next" at feature pages that exist', () => {
    for (const slug of MCP_GUIDE.related) expect(featureDocBySlug(slug), slug).not.toBeNull();
  });

  it('has the screenshots it shows', () => {
    for (const screen of MCP_GUIDE.screens ?? []) expect(featureScreenOf(screen.slug), screen.slug).not.toBeNull();
  });

  it('writes the address of the MCP server of the docs it is read on', () => {
    const codes = MCP_GUIDE.sections.flatMap((section) => (section.code ? [featureDocCode(section.code.code, 'https://tracklime.io')] : []));
    expect(codes).toContain('https://tracklime.io/mcp');
    expect(codes).toContain('claude mcp add --transport http tracklime https://tracklime.io/mcp');
  });

  it('is read in English unless Portuguese is asked for', () => {
    expect(mcpGuide('en')).toBe(MCP_GUIDE);
    expect(mcpGuide('pt').title).toBe('Servidor MCP');
  });
});

describe('the MCP guide in Portuguese', () => {
  const portuguese = mcpGuide('pt');

  it('follows the English guide section by section, with the same code', () => {
    expect(portuguese.sections).toHaveLength(MCP_GUIDE.sections.length);
    MCP_GUIDE.sections.forEach((section, index) => {
      const translated = portuguese.sections[index];
      expect(translated.code?.language, section.heading).toBe(section.code?.language);
      expect(translated.code?.code.split('\n').length, section.heading).toBe(section.code?.code.split('\n').length);
      expect(translated.items?.length, section.heading).toBe(section.items?.length);
      expect(translated.paragraphs?.length, section.heading).toBe(section.paragraphs?.length);
    });
    expect(portuguese.related).toEqual(MCP_GUIDE.related);
    expect(portuguese.screens?.map((screen) => screen.slug)).toEqual(MCP_GUIDE.screens?.map((screen) => screen.slug));
  });

  it('gives every section an anchor of its own', () => {
    const ids = portuguese.sections.map((section) => sectionId(section.heading));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
