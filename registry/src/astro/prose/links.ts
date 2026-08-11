/*
  Whether an href leaves the site, decided by parsing URLs rather than by
  matching strings.

  THIS IS THE REUSABLE CORE of prose-link — the component is a thin shell
  around it — and it is a build-time helper, not a behaviour: it touches no
  DOM, holds no state, and answers a question about a string. That is why it
  lives beside the skin in the registry rather than in
  `@blocks-md/core/behaviors/`, which conventions §7 reserves for interactive
  logic operating on the DOM. Deliberately self-contained (no imports), like
  the guards next to it, so the copied component owns every line of the rule
  it enforces. (When `@blocks-md/rehype` lands in wave 4 and needs the same
  predicate at pipeline level, this is the file to lift into a shared,
  non-behaviour util in core — not to re-implement.)

  WHY PARSING AND NOT `href.startsWith(site.url)`:

    site.url = "https://example.com"
    href     = "https://example.com.evil.test/login"

  The string test says internal — same prefix — and the reader follows a
  link to another origin with no warning and no `rel`. Parsed, the host is
  `example.com.evil.test`, which is not `example.com`, and it is correctly
  external. That single test case is the reason this function exists in its
  own file with its own name.

  AND THE SHAPE THAT LOOKS LIKE THE OPPOSITE OF THAT ONE:

    href = "//cdn.other.test/a"

  Scheme-relative (protocol-relative) markup is valid CommonMark and is
  exactly what a CMS or an imported feed produces. It starts with a slash and
  is not root-relative: it carries a foreign ORIGIN inside something that
  looks like a path. It is the one string besides a spoofed host that can
  leave the site without saying so, so it is never fast-pathed — `//host` is
  resolved and its host compared like any other absolute URL.

  A MALFORMED HREF IS TREATED AS INTERNAL. The alternative is opening it in
  a new tab and telling the reader it goes somewhere else, which is a worse
  answer than doing nothing: an unparseable href already does not navigate
  anywhere useful, and a false "opens in a new tab" is a promise the document
  cannot keep (and one a screen-reader user cannot check).

  WITHOUT A CONFIGURED SITE, every absolute URL is external and every
  relative one is internal. That is the honest answer to "is this link
  leaving?" when nothing has said where "here" is — and it is why the site
  URL is configuration rather than a guess. Set it once, below or in
  `astro.config`.
*/

/**
 * Where "here" is.
 *
 * `url` is your site's absolute URL. In Astro the component defaults it to
 * `import.meta.env.SITE` (the `site` field of `astro.config`), so most
 * projects never touch this file; set it here when there is no such config,
 * or when the kit is consumed outside Astro.
 *
 * `hosts` are additional hosts that count as internal, and they apply on
 * every path: the Astro skin MERGES this object with the site it reads from
 * `astro.config`, so setting `hosts` here works whether or not `site` is
 * configured there. Host comparison is
 * exact by design — `www.example.com` is a different host from
 * `example.com`, and guessing that they are the same site is exactly the
 * kind of near-match the parsing above exists to refuse — so a site that
 * serves both, or serves docs from a subdomain, lists them here.
 */
export interface ProseLinkSite {
  url?: string;
  hosts?: string[];
}

/** The project-wide default. Edit this once, or pass `site` per component. */
export const proseLinkSite: ProseLinkSite = {};

/** Normalises the two accepted shapes (a bare URL string, or the object). */
function asSite(site: ProseLinkSite | string | undefined): ProseLinkSite {
  if (typeof site === "string") return { url: site };
  return site ?? {};
}

/**
 * The origin a href is resolved against when nothing has said where "here"
 * is. It exists to be parsed against and never to be matched: `.invalid` is
 * reserved by RFC 2606 and can never be a real host, so a href resolved
 * against it is never mistaken for a site's own.
 */
const UNCONFIGURED_BASE = "https://blocks.invalid";

/** Whether an href carries a host in a string that looks like a path. */
function isSchemeRelative(href: string): boolean {
  return href.startsWith("//");
}

/**
 * One resolution rule for all three predicates, so they can never disagree
 * about what a string means (the `//host` case is precisely where a second
 * implementation drifts). `null` is "this did not parse".
 */
function parseHref(href: string, base: string | undefined): URL | null {
  try {
    if (base !== undefined) return new URL(href, base);
    /* No configured site. A scheme-relative href still carries its own host,
       and the host IS the question, so it is resolved against the reserved
       placeholder purely to read that host back out — which makes it
       external, the same answer every other absolute URL gets when nothing
       has said where "here" is. Any other relative href throws here and the
       caller answers it. */
    return new URL(href, isSchemeRelative(href) ? UNCONFIGURED_BASE : undefined);
  } catch {
    return null;
  }
}

/**
 * The set of hosts that count as "here", and the base a relative href
 * resolves against.
 *
 * A malformed configured URL yields no hosts rather than throwing: the
 * component's build guard (`assertSiteUrl`) is what refuses that at the
 * point an author can fix it, and this function is also called from
 * contexts (a CMS, a test) with no build step behind them.
 */
function resolveSite(site: ProseLinkSite | string | undefined): {
  base: string | undefined;
  hosts: Set<string>;
} {
  const { url, hosts = [] } = asSite(site);
  const known = new Set<string>();

  let base: string | undefined;
  if (typeof url === "string" && url.trim() !== "") {
    try {
      const parsed = new URL(url);
      base = parsed.href;
      known.add(parsed.host);
    } catch {
      /* Unusable configuration: fall through with no base and no hosts,
         which makes every absolute href external — visible, and the safe
         direction, since the warning it produces is true. */
    }
  }

  for (const host of hosts) {
    const trimmed = host.trim().toLowerCase();
    if (trimmed !== "") known.add(trimmed);
  }

  return { base, hosts: known };
}

/**
 * Whether an href leaves the site.
 *
 * Root-relative and fragment links are internal by construction —
 * `//host/path` is neither, and is parsed like any other absolute URL.
 * Everything else is parsed too, so a spoofed host is caught and a non-web
 * scheme (`mailto:`, `tel:`) is correctly "not this site" — see
 * {@link isWebHref} for the second question the component asks before it
 * promises a new tab.
 *
 * @example
 * isExternalHref("/about", "https://example.com")                    // false
 * isExternalHref("#notes", "https://example.com")                    // false
 * isExternalHref("https://example.com/about", "https://example.com") // false
 * isExternalHref("https://example.com.evil.test/", "https://example.com") // TRUE
 * isExternalHref("//evil.test/x", "https://example.com")             // TRUE (scheme-relative)
 * isExternalHref("mailto:hi@example.com", "https://example.com")     // true
 * isExternalHref("http://[", "https://example.com")                  // false (malformed → internal)
 */
export function isExternalHref(
  href: string,
  site: ProseLinkSite | string | undefined = proseLinkSite,
): boolean {
  /* The fast path is the whole file's one dangerous line, so it is written
     to exclude the shape it must not swallow: `//host` starts with a slash
     and goes somewhere else. */
  if (href.startsWith("#")) return false;
  if (href.startsWith("/") && !isSchemeRelative(href)) return false;

  const { base, hosts } = resolveSite(site);

  /* A relative href with no configured site does not parse, and internal is
     the correct answer for it whatever the site is. */
  const parsed = parseHref(href, base);
  if (parsed === null) return false;
  return !hosts.has(parsed.host);
}

/**
 * Whether an href is a web page at all — `http:` or `https:`.
 *
 * The component asks this before it opens anything in a new tab, because
 * "(opens in a new tab)" is a claim about what will happen and `mailto:`,
 * `tel:`, and `sms:` do not open tabs: they hand off to another application,
 * usually leaving a blank tab behind. External and web are two different
 * questions and the source component asked only the first.
 */
export function isWebHref(
  href: string,
  site: ProseLinkSite | string | undefined = proseLinkSite,
): boolean {
  const { base } = resolveSite(site);
  /* Relative hrefs resolve against the placeholder when no site is
     configured: a relative link IS a page on this site whatever its origin
     turns out to be, so the scheme question has an answer without one. */
  const parsed = parseHref(href, base ?? UNCONFIGURED_BASE);
  if (parsed === null) return false;
  return parsed.protocol === "https:" || parsed.protocol === "http:";
}

/**
 * The host, without `www.`, for display beside a link label — and `null`
 * whenever there is nothing worth showing.
 *
 * Nothing is worth showing in three cases: an href that is not an http(s)
 * URL (a `mailto:` renders as its label alone rather than as a label and a
 * confusing hostname), one that does not parse, and one that stays on THIS
 * site. The third is the reason this function resolves relative hrefs rather
 * than refusing them: `/about` resolves to the site's own host, and
 * annotating a link to your own page with your own domain is the opposite of
 * what a host beside a label is for. (Shared with the link-list component,
 * which shows the host beside each label — a list of internal links must not
 * repeat the site's domain down its whole length.)
 *
 * @example
 * displayHost("https://other.test/a", "https://example.com") // "other.test"
 * displayHost("https://www.other.test/a", "https://example.com") // "other.test"
 * displayHost("//other.test/a", "https://example.com")       // "other.test"
 * displayHost("/about", "https://example.com")               // null (here)
 * displayHost("#notes", "https://example.com")               // null (here)
 * displayHost("mailto:hi@example.com")                       // null (not a page)
 */
export function displayHost(
  href: string,
  site: ProseLinkSite | string | undefined = proseLinkSite,
): string | null {
  const { base, hosts } = resolveSite(site);
  const parsed = parseHref(href, base);
  if (parsed === null) return null;
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (hosts.has(parsed.host)) return null;
  return parsed.host.replace(/^www\./, "");
}
