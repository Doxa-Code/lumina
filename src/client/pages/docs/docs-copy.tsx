import type { ReactNode } from 'react';
import { OVERVIEW_PATH } from '../../lib/app-paths';
import { useDocsLocale, type DocsLocale } from './docs-locale';

const code = (text: string) => <code className="font-mono text-foreground">{text}</code>;

/** The words around the content of the docs: navigation, headers and the parts of a page that are not its text. */
export interface DocsCopy {
  docs: string;
  language: string;
  sectionsNav: string;
  getStarted: string;
  allFeatures: string;
  instrumentation: string;
  queries: string;
  mcp: string;
  forLanguageModels: string;
  /** The labels of the ways into the app, by their address. */
  actions: Readonly<Record<string, string>>;
  readNext: string;
  onThisPage: string;
  inTheApp: string;
  /** The alternative text of the screenshot of a feature. */
  screenAlt: (feature: string) => string;
  screenCaption: string;
  pageNotFound: string;
  noFeatureHere: string;
  seeAllFeatures: string;
  featuresEyebrow: string;
  featuresTitle: string;
  /** The opening of the features page, with the links to the two ways of sending data. */
  featuresIntro: (openTelemetry: ReactNode, browserSdk: ReactNode) => ReactNode;
  beforeYouStart: string;
  createKeyTitle: string;
  createKeyBody: (apiKeysLink: (label: string) => ReactNode) => ReactNode;
  pointExporterTitle: string;
  pointExporterBody: ReactNode;
  signalNames: Readonly<Record<string, string>>;
  header: string;
  chooseLanguage: string;
  languagesNav: string;
  examplesOf: (language: string) => string;
  useBrowserSdk: (browserSdkLink: ReactNode) => ReactNode;
  notes: string;
  readMore: string;
  whatTracklimeDoes: string;
  openTelemetryDocs: string;
  instrumentationRegistry: string;
}

export const DOCS_COPY: Readonly<Record<DocsLocale, DocsCopy>> = {
  en: {
    docs: 'Docs',
    language: 'Language of the docs',
    sectionsNav: 'Docs sections',
    getStarted: 'Get started',
    allFeatures: 'All features',
    instrumentation: 'Instrumentation',
    queries: 'Queries',
    mcp: 'MCP server',
    forLanguageModels: 'For language models',
    actions: {},
    readNext: 'Read next',
    onThisPage: 'On this page',
    inTheApp: 'In the app:',
    screenAlt: (feature) => `The ${feature} screen of Tracklime`,
    screenCaption: 'The screen in the app, with sample data.',
    pageNotFound: 'Page not found',
    noFeatureHere: 'There is no feature at this address.',
    seeAllFeatures: 'See all features',
    featuresEyebrow: 'Tracklime docs',
    featuresTitle: 'Features',
    featuresIntro: (openTelemetry, browserSdk) => (
      <>
        What each part of Tracklime does and how to use it. New here? Start by sending data with {openTelemetry} or the {browserSdk}.
      </>
    ),
    beforeYouStart: 'Before you start',
    createKeyTitle: 'Create an API key',
    createKeyBody: (apiKeysLink) => (
      <>
        In the app, under {apiKeysLink('Settings → API keys')}, with a key that can ingest. The examples read it where they say{' '}
        {code('<your-api-key>')}.
      </>
    ),
    pointExporterTitle: 'Point the exporter here',
    pointExporterBody: <>OTLP over HTTP, with the key in the {code('Authorization')} header. The examples already use the addresses below.</>,
    signalNames: {},
    header: 'Header',
    chooseLanguage: 'Choose your language',
    languagesNav: 'Languages',
    examplesOf: (language) => `${language} examples`,
    useBrowserSdk: (browserSdkLink) => <>For errors, end users and session recordings of a web application, use the {browserSdkLink} instead.</>,
    notes: 'Notes',
    readMore: 'Read more',
    whatTracklimeDoes: 'What Tracklime does with the data',
    openTelemetryDocs: 'OpenTelemetry docs',
    instrumentationRegistry: 'Instrumentation registry',
  },
  pt: {
    docs: 'Docs',
    language: 'Idioma das docs',
    sectionsNav: 'Seções das docs',
    getStarted: 'Primeiros passos',
    allFeatures: 'Funcionalidades',
    instrumentation: 'Instrumentação',
    queries: 'Queries',
    mcp: 'Servidor MCP',
    forLanguageModels: 'Para LLMs',
    actions: { '/register': 'Comece grátis', '/login': 'Entrar', [OVERVIEW_PATH]: 'Abrir o app' },
    readNext: 'Leia também',
    onThisPage: 'Nesta página',
    inTheApp: 'No app:',
    screenAlt: (feature) => `A tela ${feature} do Tracklime`,
    screenCaption: 'A tela no app, com dados de exemplo.',
    pageNotFound: 'Página não encontrada',
    noFeatureHere: 'Não há funcionalidade neste endereço.',
    seeAllFeatures: 'Ver todas as funcionalidades',
    featuresEyebrow: 'Docs do Tracklime',
    featuresTitle: 'Funcionalidades',
    featuresIntro: (openTelemetry, browserSdk) => (
      <>
        O que cada parte do Tracklime faz e como usar. Chegou agora? Comece enviando dados com o {openTelemetry} ou o {browserSdk}.
      </>
    ),
    beforeYouStart: 'Antes de começar',
    createKeyTitle: 'Crie uma chave de API',
    createKeyBody: (apiKeysLink) => (
      <>
        No app, em {apiKeysLink('Settings → API keys')}, com uma chave que pode ingerir. Os exemplos a leem onde está escrito{' '}
        {code('<your-api-key>')}.
      </>
    ),
    pointExporterTitle: 'Aponte o exportador para cá',
    pointExporterBody: <>OTLP sobre HTTP, com a chave no cabeçalho {code('Authorization')}. Os exemplos já usam os endereços abaixo.</>,
    signalNames: { Metrics: 'Métricas' },
    header: 'Cabeçalho',
    chooseLanguage: 'Escolha a sua linguagem',
    languagesNav: 'Linguagens',
    examplesOf: (language) => `Exemplos de ${language}`,
    useBrowserSdk: (browserSdkLink) => <>Para erros, usuários finais e gravações de sessão de uma aplicação web, use o {browserSdkLink}.</>,
    notes: 'Observações',
    readMore: 'Leia mais',
    whatTracklimeDoes: 'O que o Tracklime faz com os dados',
    openTelemetryDocs: 'Docs do OpenTelemetry',
    instrumentationRegistry: 'Registro de instrumentações',
  },
};

/** The words around the content, in the language the reader picked. */
export const useDocsCopy = (): DocsCopy => DOCS_COPY[useDocsLocale()];
