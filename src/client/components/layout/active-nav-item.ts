/** The navigation item that holds the page: the longest href that is the page or a folder above it. */
export function activeHrefOf(pathname: string, hrefs: readonly string[]): string | null {
  const contains = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  return hrefs.filter(contains).sort((a, b) => b.length - a.length)[0] ?? null;
}
