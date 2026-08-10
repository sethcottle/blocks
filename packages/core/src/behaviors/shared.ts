/**
 * Shared runtime helpers for @blocks-md/core behaviors.
 *
 * Framework-neutral, ESM-only, strict TS (conventions §7). Nothing here
 * touches the DOM at import time, so the module is safe to import from code
 * that also runs server-side; each helper guards for a missing
 * `window`/`document` and degrades to an inert default.
 */

/**
 * Live check of the user's reduced-motion preference.
 *
 * A LIVE query, never a cached boolean (conventions §3): the preference can
 * change mid-session (OS setting, battery-saver mode) and a stale answer
 * animates at a reader who just asked us not to. Call this at the moment of
 * animating, every time.
 *
 * Also the reason behaviors must never await `transitionend`: tokens.css
 * collapses every `--blocks-dur-*` to 0s under reduced motion, and a 0s
 * transition never runs, so the event never fires. Branch on this function
 * instead and skip straight to the end state.
 *
 * Never read the CSS tokens (e.g. `--blocks-motion-scale`) from JS — they
 * describe how CSS composes motion, not a data channel.
 *
 * @returns `true` when the user prefers reduced motion. Off-DOM (SSR, tests
 * without a DOM) it returns `false`; the CSS token layer still applies the
 * real preference at paint time, so nothing is lost.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Root key in the page-global symbol registry. `Symbol.for` (not
 * `Symbol()`) so every copy of this module in the page resolves the same
 * symbol — that is the whole point, see {@link windowRegistry}.
 */
const REGISTRY_ROOT = Symbol.for("blocks-md.core/registries");

/**
 * A named Map that survives duplicate bundles.
 *
 * Two copies of core can end up on one page: a site bundle plus an island
 * bundle, or two majors during a migration. Module-scoped state would give
 * each copy its own registry, so "already initialized?" checks would pass
 * twice and a component could double-attach. Keying the registries on
 * `window` through the global symbol registry makes every copy — whatever
 * bundle it arrived in — resolve the same Map (conventions §5).
 *
 * Use namespaced keys, e.g. `"blocks-tabs/instances"`.
 *
 * Off-DOM this returns a fresh throwaway Map so callers need no branch;
 * nothing registered server-side is expected to survive to the client.
 */
export function windowRegistry<K, V>(key: string): Map<K, V> {
  if (typeof window === "undefined") {
    return new Map<K, V>();
  }
  const host = window as unknown as Record<symbol, unknown>;
  let root = host[REGISTRY_ROOT] as Map<string, Map<unknown, unknown>> | undefined;
  if (!(root instanceof Map)) {
    root = new Map();
    host[REGISTRY_ROOT] = root;
  }
  let registry = root.get(key);
  if (registry === undefined) {
    registry = new Map();
    root.set(key, registry);
  }
  return registry as Map<K, V>;
}

/**
 * Run an init function now and again after every client-side router page
 * swap.
 *
 * Astro's ClientRouter (and view-transition routers generally) replaces the
 * document body without a full navigation, which discards a component's
 * attached listeners while module state lives on — the classic way an
 * enhanced component silently dies on the second page view. Astro dispatches
 * `astro:page-load` on `document` after each swap (and once after the
 * initial load) when the router is present; on router-less pages the event
 * simply never fires and the listener is inert. There is no feature-detect
 * for a custom event name, so the listener is installed unconditionally —
 * an idle listener costs nothing (conventions §5).
 *
 * `fn` MUST be idempotent: with the router present it runs at least twice
 * on the first view (once immediately, once on the initial
 * `astro:page-load`), and once more after every swap. Gate re-entry on the
 * component's `data-blocks-ready` attribute or a {@link windowRegistry}
 * entry — never on module-scoped state.
 *
 * The immediate run is deferred to `DOMContentLoaded` only when the module
 * executed before the served HTML finished parsing, when a query-all would
 * miss most of the page.
 *
 * @returns a disposer that removes the listeners (and cancels a pending
 * deferred first run). Off-DOM this is a no-op that returns a no-op.
 */
export function onPageLoad(fn: () => void): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }
  const run = () => fn();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
  document.addEventListener("astro:page-load", run);
  return () => {
    document.removeEventListener("DOMContentLoaded", run);
    document.removeEventListener("astro:page-load", run);
  };
}
