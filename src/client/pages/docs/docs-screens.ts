/// <reference types="vite/client" />

/** The served address of each screenshot, by the slug of the feature its file is named after. */
export function screensBySlug(modules: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(modules).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1).replace(/\.webp$/, ''), url]),
  );
}

/**
 * Screenshots of the app, one per feature, taken with sample data and kept in assets/docs-screens as
 * <slug>.webp. Vite gives each its address, in development and in the build.
 */
const SCREENS = screensBySlug(
  import.meta.glob<string>('../../assets/docs-screens/*.webp', { eager: true, query: '?url', import: 'default' }),
);

/** The screenshot of a feature, when there is one. */
export function featureScreenOf(slug: string): string | null {
  return SCREENS[slug] ?? null;
}
