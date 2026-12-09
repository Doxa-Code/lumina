import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** The languages the docs are written in, in the order the switch shows them. */
export const DOCS_LOCALES = ['en', 'pt'] as const;
export type DocsLocale = (typeof DOCS_LOCALES)[number];

/** The language tag of each locale, for the lang attribute of the page. */
export const DOCS_LOCALE_TAGS: Readonly<Record<DocsLocale, string>> = { en: 'en', pt: 'pt-BR' };

/** How the switch names each locale, in its own language. */
export const DOCS_LOCALE_NAMES: Readonly<Record<DocsLocale, string>> = { en: 'English', pt: 'Português' };

/** The locale of the docs for a reader, from the languages of their browser, in order of preference: English when none is known. */
export function docsLocaleOf(languages: readonly string[]): DocsLocale {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0];
    if ((DOCS_LOCALES as readonly string[]).includes(base)) return base as DocsLocale;
  }
  return 'en';
}

interface DocsLocaleState {
  locale: DocsLocale;
  setLocale: (locale: DocsLocale) => void;
}

const browserLanguages = (): readonly string[] => (typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]);

/** The language the reader reads the docs in: the one they picked last, or the one of their browser. */
export const useDocsLocaleStore = create<DocsLocaleState>()(
  persist(
    (set) => ({
      locale: docsLocaleOf(browserLanguages()),
      setLocale: (locale) => set({ locale }),
    }),
    { name: 'tracklime-docs-locale' },
  ),
);

export const useDocsLocale = () => useDocsLocaleStore((state) => state.locale);
