/**
 * Writes the docs as text for language models (llms.txt, llms-full.txt and a .md per page) to
 * dist/docs-text.json, for the server to serve in production with the origin of each request.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { docsTextFiles } from '../src/client/pages/docs/llms-txt';
import { DOCS_ORIGIN_SENTINEL } from '../src/shared/docs-origin';

const output = process.argv[2] ?? 'dist/docs-text.json';
const files = docsTextFiles(DOCS_ORIGIN_SENTINEL);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(files));
console.log(`Docs text: ${Object.keys(files).length} files written to ${output}`);
