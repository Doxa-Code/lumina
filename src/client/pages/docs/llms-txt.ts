import { API_KEYS_PATH, BROWSER_SDK_PATH, FEATURE_DOCS_PATH, INSTRUMENTATION_DOCS_PATH, MCP_DOCS_PATH, QUERIES_DOCS_PATH, featureDocPath } from '../../lib/app-paths';
import { BROWSER_SDK_SUMMARY, browserSdkSections } from './browser-sdk-snippets';
import { FEATURE_DOCS, FEATURE_GROUPS, featureDocBySlug, featureDocCode, featureDocsOf, type FeatureDoc, type FeatureDocSection } from './feature-docs';
import { instrumentationExampleCode } from './instrumentation-example-code';
import { INSTRUMENTATION_LANGUAGES, INSTRUMENTATION_SUMMARY, OTLP_SIGNALS } from './instrumentation-examples';
import type { DocsGuide } from './docs-guide';
import { MCP_GUIDE } from './mcp-guide';
import { QUERIES_GUIDE } from './queries-guide';

const PRODUCT_SUMMARY =
  'Tracklime is an observability and support platform built on OpenTelemetry: requests and traces, logs, metrics, errors, alerts, dashboards, uptime monitors, a public status page, and what a support team needs to answer an end user.';
const FEATURES_SUMMARY = 'What each part of Tracklime does and how to use it, one page per feature, by group.';

/** The served path of the markdown version of a page of the docs. */
const markdownPath = (pagePath: string) => `${pagePath}.md`;

/** Code blocks tagged with the names markdown readers know. */
const FENCE_LANGUAGES: Readonly<Record<string, string>> = { dotnet: 'csharp' };
const fence = (language: string, code: string) => `\`\`\`${FENCE_LANGUAGES[language] ?? language}\n${code}\n\`\`\``;

const blocks = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join('\n\n');
const list = (items: readonly string[]) => items.map((item) => `- ${item}`).join('\n');

function sectionsMarkdown(sections: FeatureDocSection[], origin: string): string {
  return blocks(
    ...sections.map((section) =>
      blocks(
        `## ${section.heading}`,
        ...(section.paragraphs ?? []),
        section.items && list(section.items),
        section.code && fence(section.code.language, featureDocCode(section.code.code, origin)),
      ),
    ),
  );
}

function readNextMarkdown(slugs: string[], origin: string): string | false {
  const related = slugs.map((slug) => featureDocBySlug(slug)).filter((doc): doc is FeatureDoc => doc !== null);
  return related.length > 0 && blocks('## Read next', list(related.map((doc) => featureLink(doc, origin))));
}

const featureLink = (feature: FeatureDoc, origin: string) => `[${feature.title}](${origin}${markdownPath(featureDocPath(feature.slug))}): ${feature.summary}`;

function featurePage(feature: FeatureDoc, origin: string): string {
  return blocks(
    `# ${feature.title}`,
    `> ${feature.summary}`,
    `In the app: ${feature.whereInApp}`,
    sectionsMarkdown(feature.sections, origin),
    readNextMarkdown(feature.related, origin),
  );
}

function featuresPage(origin: string): string {
  return blocks(
    '# Features',
    `> ${FEATURES_SUMMARY}`,
    ...FEATURE_GROUPS.map((group) => blocks(`## ${group}`, list(featureDocsOf(group).map((feature) => featureLink(feature, origin))))),
  );
}

function instrumentationPage(origin: string): string {
  return blocks(
    '# Instrumentation',
    `> ${INSTRUMENTATION_SUMMARY}`,
    '## Before you start',
    [
      `1. Create an API key in the app, under Settings → API keys (${origin}${API_KEYS_PATH}), with a key that can ingest. The examples read it where they say \`<your-api-key>\`.`,
      '2. Point the OpenTelemetry exporter at Tracklime: OTLP over HTTP, with the key in the Authorization header. The examples already use these addresses.',
    ].join('\n'),
    list([...OTLP_SIGNALS.map((signal) => `${signal.name}: \`POST ${origin}${signal.path}\``), 'Header: `Authorization: Bearer <your-api-key>`']),
    ...INSTRUMENTATION_LANGUAGES.map((language) =>
      blocks(
        `## ${language.title}`,
        `Examples: ${language.description}.`,
        ...language.examples.map((example) =>
          blocks(
            `### ${example.title}`,
            example.description,
            fence(example.language, instrumentationExampleCode(example.code, origin)),
            example.tips && example.tips.length > 0 && blocks('Notes:', list(example.tips)),
          ),
        ),
      ),
    ),
  );
}

const guidePage = (guide: DocsGuide) => (origin: string) =>
  blocks(`# ${guide.title}`, `> ${guide.summary}`, sectionsMarkdown(guide.sections, origin), readNextMarkdown(guide.related, origin));

function browserSdkPage(origin: string): string {
  return blocks(
    '# Browser SDK',
    `> ${BROWSER_SDK_SUMMARY}`,
    ...browserSdkSections(origin).map((section) => blocks(`## ${section.title}`, section.description, fence(section.language, section.code))),
  );
}

/** The guides, in the order the docs list them under "Get started". */
const GUIDES = [
  { title: 'Instrumentation', path: INSTRUMENTATION_DOCS_PATH, summary: INSTRUMENTATION_SUMMARY, page: instrumentationPage },
  { title: 'Queries', path: QUERIES_DOCS_PATH, summary: QUERIES_GUIDE.summary, page: guidePage(QUERIES_GUIDE) },
  { title: 'Browser SDK', path: BROWSER_SDK_PATH, summary: BROWSER_SDK_SUMMARY, page: browserSdkPage },
  { title: MCP_GUIDE.title, path: MCP_DOCS_PATH, summary: MCP_GUIDE.summary, page: guidePage(MCP_GUIDE) },
  { title: 'All features', path: FEATURE_DOCS_PATH, summary: FEATURES_SUMMARY, page: featuresPage },
];

function llmsTxt(origin: string): string {
  return blocks(
    '# Tracklime',
    `> ${PRODUCT_SUMMARY}`,
    `The docs of Tracklime as markdown, for language models. Each link is the markdown version of a page of the docs at ${origin}/docs. Every page in one file: [llms-full.txt](${origin}/llms-full.txt).`,
    blocks('## Get started', list(GUIDES.map((guide) => `[${guide.title}](${origin}${markdownPath(guide.path)}): ${guide.summary}`))),
    ...FEATURE_GROUPS.map((group) => blocks(`## ${group}`, list(featureDocsOf(group).map((feature) => featureLink(feature, origin))))),
    blocks('## Optional', list(['[OpenTelemetry docs](https://opentelemetry.io/docs/): the instrumentation Tracklime receives, for every language.'])),
  );
}

function llmsFullTxt(origin: string): string {
  const pages = [...GUIDES.filter((guide) => guide.path !== FEATURE_DOCS_PATH).map((guide) => guide.page(origin)), ...FEATURE_DOCS.map((feature) => featurePage(feature, origin))];
  return `${[blocks('# Tracklime docs', `> ${PRODUCT_SUMMARY}`, `Every page of the docs at ${origin}/docs, as markdown.`), ...pages].join('\n\n---\n\n')}\n`;
}

/**
 * The docs as text for language models, by the path each file is served at: /llms.txt (the index, in the
 * llms.txt format), /llms-full.txt (every page in one file) and a .md version of every page.
 */
export function docsTextFiles(origin: string): Record<string, string> {
  const files: Record<string, string> = { '/llms.txt': `${llmsTxt(origin)}\n`, '/llms-full.txt': llmsFullTxt(origin) };
  for (const guide of GUIDES) files[markdownPath(guide.path)] = `${guide.page(origin)}\n`;
  for (const feature of FEATURE_DOCS) files[markdownPath(featureDocPath(feature.slug))] = `${featurePage(feature, origin)}\n`;
  return files;
}
