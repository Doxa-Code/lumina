import { DocsGuidePage } from './docs-guide-page';
import { useDocsLocale } from './docs-locale';
import { mcpGuide } from './mcp-guide';

/** How to connect an AI assistant to Tracklime through MCP. */
export function McpPage() {
  return <DocsGuidePage guide={mcpGuide(useDocsLocale())} />;
}
