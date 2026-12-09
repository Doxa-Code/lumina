import { Globe } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { CodeBlock } from '../../components/ui/code-block';
import { browserSdkSections, browserSdkSummary } from './browser-sdk-snippets';
import { useDocsLocale } from './docs-locale';
import { DocsArticle } from './docs-article';

/** How to send errors, requests, logs and recordings from a web application. */
export function BrowserSdkPage() {
  const locale = useDocsLocale();
  return (
    <DocsArticle>
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Globe className="h-6 w-6" aria-hidden="true" />
          Browser SDK
        </h1>
        <p className="text-muted-foreground">{browserSdkSummary(locale)}</p>
      </div>

      {browserSdkSections(window.location.origin, locale).map((section) => (
        <Card key={section.title}>
          <CardHeader>
            <CardTitle className="text-base">{section.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">{section.description}</p>
            <CodeBlock code={section.code} language={section.language} />
          </CardContent>
        </Card>
      ))}
    </DocsArticle>
  );
}
