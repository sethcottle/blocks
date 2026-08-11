/*
  Whether an href leaves the site, decided by parsing URLs rather than by
  matching strings.

  PORTED VERBATIM from registry/src/astro/prose/links.ts, whose header records
  the reasoning and whose own comment names this port: "When @blocks-md/rehype
  lands in wave 4 and needs the same predicate at pipeline level, this is the
  file to lift into a shared, non-behaviour util in core — not to
  re-implement." The lift belongs in core; core has no util surface yet and
  this package cannot import a copied registry skin, so the port is here, is
  byte-equivalent, and is recorded as a duplication to collapse rather than as
  a second implementation to maintain. Both copies must change together until
  it lands.

  The two cases that are the whole reason it exists as its own module:

    site.url = "https://example.com"
    href     = "https://example.com.evil.test/login"   → EXTERNAL (prefix
                                                         matching says
                                                         internal)
    href     = "//cdn.other.test/a"                    → EXTERNAL (a foreign
                                                         origin inside
                                                         something that looks
                                                         like a path)

  A malformed href is treated as internal: an unparseable href already does
  not navigate anywhere useful, and a false "opens in a new tab" is a promise
  the document cannot keep.
*/

/**
 * Where "here" is. `hosts` are additional hosts that count as internal — host
 * comparison is exact, so a site serving both `example.com` and
 * `www.example.com` lists both.
 */
export interface ProseLinkSite {
  url?: string;
  hosts?: string[];
}

function asSite(site: ProseLinkSite | string | undefined): ProseLinkSite {
  if (typeof site === "string") return { url: site };
  return site ?? {};
}

/**
 * The origin an href is resolved against when nothing has said where "here"
 * is. `.invalid` is reserved by RFC 2606 and can never be a real host, so a
 * href resolved against it is never mistaken for a site's own.
 */
const UNCONFIGURED_BASE = "https://blocks.invalid";

function isSchemeRelative(href: string): boolean {
  return href.startsWith("//");
}

/** One resolution rule for all three predicates, so they can never disagree
    about what a string means. `null` is "this did not parse". */
function parseHref(href: string, base: string | undefined): URL | null {
  try {
    if (base !== undefined) return new URL(href, base);
    return new URL(href, isSchemeRelative(href) ? UNCONFIGURED_BASE : undefined);
  } catch {
    return null;
  }
}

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
      /* Unusable configuration: no base and no hosts, which makes every
         absolute href external — visible, and the safe direction, since the
         warning it produces is true. */
    }
  }

  for (const host of hosts) {
    const trimmed = host.trim().toLowerCase();
    if (trimmed !== "") known.add(trimmed);
  }

  return { base, hosts: known };
}

/** Whether an href leaves the site. */
export function isExternalHref(href: string, site: ProseLinkSite | string | undefined): boolean {
  if (href.startsWith("#")) return false;
  if (href.startsWith("/") && !isSchemeRelative(href)) return false;

  const { base, hosts } = resolveSite(site);

  const parsed = parseHref(href, base);
  if (parsed === null) return false;
  return !hosts.has(parsed.host);
}

/**
 * Whether an href is a web page at all — `http:` or `https:`.
 *
 * Asked before anything is opened in a new tab, because "(opens in a new
 * tab)" is a claim about what will happen and `mailto:`, `tel:`, and `sms:`
 * do not open tabs: they hand off to another application.
 */
export function isWebHref(href: string, site: ProseLinkSite | string | undefined): boolean {
  const { base } = resolveSite(site);
  const parsed = parseHref(href, base ?? UNCONFIGURED_BASE);
  if (parsed === null) return false;
  return parsed.protocol === "https:" || parsed.protocol === "http:";
}

/** The host, without `www.`, for display beside a link label — and `null`
    whenever there is nothing worth showing (not a page, did not parse, or
    stays on this site). */
export function displayHost(href: string, site: ProseLinkSite | string | undefined): string | null {
  const { base, hosts } = resolveSite(site);
  const parsed = parseHref(href, base);
  if (parsed === null) return null;
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (hosts.has(parsed.host)) return null;
  return parsed.host.replace(/^www\./, "");
}
