import { describe, expect, it } from 'vitest';
import { FEATURE_DOCS } from './feature-docs';
import { INSTRUMENTATION_LANGUAGES } from './instrumentation-examples';
import { docsTextFiles } from './llms-txt';

const ORIGIN = 'https://tracklime.io';
const files = docsTextFiles(ORIGIN);

describe('docsTextFiles', () => {
  it('opens llms.txt with the name of the product and a summary, as the llms.txt format asks', () => {
    const llms = files['/llms.txt'];
    expect(llms.startsWith('# Tracklime\n\n> ')).toBe(true);
    expect(llms).toContain(`${ORIGIN}/llms-full.txt`);
  });

  it('gives every page of the docs a markdown version, listed in llms.txt', () => {
    const pages = ['/docs/instrumentation.md', '/docs/queries.md', '/docs/browser.md', '/docs/mcp.md', '/docs/features.md', ...FEATURE_DOCS.map((feature) => `/docs/features/${feature.slug}.md`)];
    for (const page of pages) {
      expect(files[page], page).toBeDefined();
      expect(files['/llms.txt']).toContain(`(${ORIGIN}${page})`);
    }
  });

  it('links only to files it serves', () => {
    const links = [...files['/llms.txt'].matchAll(/\]\((https:\/\/tracklime\.io[^)]+)\)/g)].map((match) => match[1].slice(ORIGIN.length));
    for (const link of links) expect(files[link], link).toBeDefined();
  });

  it('puts every page in llms-full.txt, with the code pointed at the origin', () => {
    const full = files['/llms-full.txt'];
    for (const feature of FEATURE_DOCS) expect(full).toContain(`# ${feature.title}`);
    for (const example of INSTRUMENTATION_LANGUAGES.flatMap((language) => language.examples)) expect(full).toContain(`### ${example.title}`);
    expect(full).toContain('level>=warn');
    expect(full).toContain(`${ORIGIN}/v1/traces`);
    expect(full).toContain(`claude mcp add --transport http tracklime ${ORIGIN}/mcp`);
    expect(full).not.toContain('localhost:3000');
    expect(full).not.toContain('{{origin}}');
  });
});
