import type { DocsLocale } from './docs-locale';

/** The comments of the snippets, in each language the docs are written in. */
const SNIPPET_COMMENTS = {
  en: {
    apiKey: 'a key of the project with the ingest permission',
    serviceVersion: 'the release: picks the source maps and marks the deployment',
    propagateTraceTo: 'other origins whose requests continue the trace',
    recordSessions: 'optional: replay what the end user saw',
    signIn: 'After sign in: the support team finds the end user by this id or email.',
    signOut: 'On sign out:',
    privacy: 'Inputs are always masked. Hide more from the recording:',
    blocked: 'Not recorded at all',
    masked: 'Recorded as ****',
    sourceMaps: 'In CI, after the build, for each .map of the release:',
  },
  pt: {
    apiKey: 'uma chave do projeto com a permissão de ingest',
    serviceVersion: 'a release: escolhe os source maps e marca o deploy',
    propagateTraceTo: 'outras origens cujas requisições continuam o trace',
    recordSessions: 'opcional: reproduz o que o usuário final viu',
    signIn: 'Depois do login: o time de suporte encontra o usuário final por este id ou email.',
    signOut: 'No logout:',
    privacy: 'Os campos de entrada são sempre mascarados. Esconda mais coisas da gravação:',
    blocked: 'Não é gravado de jeito nenhum',
    masked: 'Gravado como ****',
    sourceMaps: 'No CI, depois do build, para cada .map da release:',
  },
} satisfies Record<DocsLocale, Record<string, string>>;

/** The snippets of the browser SDK page, for the origin the app is served from, commented in the language of the docs. */
export function browserSdkSnippets(origin: string, locale: DocsLocale = 'en') {
  const comment = SNIPPET_COMMENTS[locale];
  return {
    install: `<script src="${origin}/sdk/browser.js"></script>
<script>
  Tracklime.init({
    apiKey: 'obs_...',            // ${comment.apiKey}
    serviceName: 'shop-web',
    serviceVersion: '1.4.0',      // ${comment.serviceVersion}
    environment: 'production',
    propagateTraceTo: ['https://api.shop.com'], // ${comment.propagateTraceTo}
    recordSessions: true,         // ${comment.recordSessions}
    sessionSampleRate: 0.2,
  });
</script>`,
    identify: `// ${comment.signIn}
Tracklime.setUser({ id: user.id, email: user.email });

// ${comment.signOut}
Tracklime.setUser(null);`,
    capture: `try {
  await pay(cart);
} catch (error) {
  Tracklime.captureException(error, { 'cart.items': cart.items.length });
}

Tracklime.log('warn', 'Coupon rejected', { 'coupon.code': code });`,
    privacy: `<!-- ${comment.privacy} -->
<div class="tracklime-block">${comment.blocked}</div>
<span class="tracklime-mask">${comment.masked}</span>`,
    sourceMaps: `# ${comment.sourceMaps}
for map in dist/assets/*.js.map; do
  file="/assets/$(basename "$map" .map)"
  jq -n --arg release "$VERSION" --arg fileUrl "$file" --rawfile sourceMap "$map" \\
    '{release: $release, fileUrl: $fileUrl, sourceMap: $sourceMap}' |
  curl -X POST ${origin}/v1/sourcemaps \\
    -H "x-api-key: $TRACKLIME_API_KEY" -H "content-type: application/json" --data-binary @-
done`,
  };
}

/** What the browser SDK sends, in one sentence. */
export const BROWSER_SDK_SUMMARY =
  'Errors, requests, page loads and logs of your web application, each marked with the browser session and the end user, and optionally a recording of the session.';

const BROWSER_SDK_SUMMARY_PT =
  'Erros, requisições, carregamentos de página e logs da sua aplicação web, cada um marcado com a sessão do navegador e o usuário final, e, se quiser, uma gravação da sessão.';

/** What the browser SDK sends, in one sentence, in the language it is read in. */
export const browserSdkSummary = (locale: DocsLocale) => (locale === 'pt' ? BROWSER_SDK_SUMMARY_PT : BROWSER_SDK_SUMMARY);

export interface BrowserSdkSection {
  title: string;
  description: string;
  language: string;
  code: string;
}

type SnippetName = keyof ReturnType<typeof browserSdkSnippets>;

/** The steps of the page, in order: the words in each language, and the snippet and its language. */
const STEPS: Array<{ snippet: SnippetName; language: string; text: Record<DocsLocale, { title: string; description: string }> }> = [
  {
    snippet: 'install',
    language: 'html',
    text: {
      en: { title: 'Install', description: 'Add the script to every page, before your application code.' },
      pt: { title: 'Instalação', description: 'Adicione o script em todas as páginas, antes do código da sua aplicação.' },
    },
  },
  {
    snippet: 'identify',
    language: 'javascript',
    text: {
      en: { title: 'Name the end user', description: 'So the support team finds their timeline by the id or email of a ticket.' },
      pt: { title: 'Identifique o usuário final', description: 'Para o time de suporte encontrar a linha do tempo dele pelo id ou email de um ticket.' },
    },
  },
  {
    snippet: 'capture',
    language: 'javascript',
    text: {
      en: { title: 'Errors and logs', description: 'Uncaught errors and rejected promises are sent on their own. Send the ones you catch too.' },
      pt: { title: 'Erros e logs', description: 'Erros não tratados e promises rejeitadas são enviados sozinhos. Envie também os que você captura.' },
    },
  },
  {
    snippet: 'privacy',
    language: 'html',
    text: {
      en: { title: 'Privacy of recordings', description: 'Every input is masked. Mark what else must not be seen.' },
      pt: { title: 'Privacidade das gravações', description: 'Todo campo de entrada é mascarado. Marque o que mais não pode ser visto.' },
    },
  },
  {
    snippet: 'sourceMaps',
    language: 'bash',
    text: {
      en: {
        title: 'Source maps',
        description:
          'Upload the maps of each release from CI, with an API key that can ingest: stack traces then read as your source. Keep the .map files off your public server. The maps uploaded are listed on the Deployments page of the app.',
      },
      pt: {
        title: 'Source maps',
        description:
          'Envie os maps de cada release pelo CI, com uma chave de API que pode ingerir: os stack traces passam a ser lidos como o seu código-fonte. Deixe os arquivos .map fora do seu servidor público. Os maps enviados aparecem na página Deployments do app.',
      },
    },
  },
];

/** The steps of the browser SDK page, in order, with their snippets for the origin the app is served from. */
export function browserSdkSections(origin: string, locale: DocsLocale = 'en'): BrowserSdkSection[] {
  const snippets = browserSdkSnippets(origin, locale);
  return STEPS.map((step) => ({ ...step.text[locale], language: step.language, code: snippets[step.snippet] }));
}
