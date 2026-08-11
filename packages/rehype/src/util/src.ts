/*
  Turning an author's `src` into a path on disk, or into the honest answer
  that there is not one.

  Two rules decide everything here:

  - AN ABSOLUTE URL IS NEVER A FILE. `https://`, `//host/x`, and `data:` are
    all somewhere else — and the one that looks most like a path (`//host/x`,
    scheme-relative, valid CommonMark and exactly what a CMS emits) is the one
    a naive `startsWith("/")` test would happily join onto a local directory.
    It is checked first for that reason.
  - A ROOT-RELATIVE SRC IS RELATIVE TO A PUBLIC DIRECTORY, not to the file
    system root. `/img/x.png` in a markdown file means "the site's /img/x.png",
    which on disk is `public/img/x.png` in every static site generator worth
    naming — so the roots are configuration with a sensible default rather
    than a guess.

  The resolution reports what it TRIED as well as what it found, because
  "public/img/hero.png (not found)" is a message an author can act on and
  "the file was not found" is one they cannot.
*/

import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import type { VFile } from "vfile";

/**
 * A consumer-supplied resolver: return an absolute path to the file this src
 * refers to, or `undefined` when it does not refer to a local file at all.
 */
export type SrcResolver = (src: string, file: VFile) => string | undefined;

export interface SrcOptions {
  resolveFrom?: string[] | SrcResolver;
  cwd?: string;
}

export interface ResolvedSrc {
  /** The file that exists, or `undefined` when none of them do. */
  path: string | undefined;
  /** Every path that was looked at, in order, for the refusal message. */
  tried: string[];
}

/** Whether an href/src points somewhere this build must not go looking. */
export function isAbsoluteUrl(src: string): boolean {
  if (src.startsWith("//")) return true;
  return /^[a-z][a-z0-9+.-]*:/i.test(src);
}

/**
 * Where a src lives on disk.
 *
 * The lookup order is deliberate: a relative src resolves against the
 * markdown file's own directory FIRST (co-located assets are the shape a
 * content collection produces, and the file is the most specific answer),
 * then against the roots.
 */
export function resolveLocalSrc(src: string, file: VFile, options: SrcOptions = {}): ResolvedSrc {
  if (src === "" || isAbsoluteUrl(src)) return { path: undefined, tried: [] };

  if (typeof options.resolveFrom === "function") {
    const resolved = options.resolveFrom(src, file);
    if (resolved === undefined) return { path: undefined, tried: [] };
    return { path: existsSync(resolved) ? resolved : undefined, tried: [resolved] };
  }

  /* A query string or fragment is not part of the path on disk
     (`x.png?v=2` is a cache buster, not a filename). */
  const clean = src.split(/[?#]/)[0] ?? "";
  if (clean === "") return { path: undefined, tried: [] };

  const base = options.cwd ?? file.cwd ?? process.cwd();
  const roots = (options.resolveFrom ?? ["public"]).map((root) =>
    isAbsolute(root) ? root : resolve(base, root),
  );

  const tried: string[] = [];

  if (clean.startsWith("/")) {
    for (const root of roots) tried.push(join(root, clean));
  } else {
    if (typeof file.dirname === "string" && file.dirname !== "") {
      tried.push(resolve(file.dirname, clean));
    }
    for (const root of roots) tried.push(resolve(root, clean));
  }

  for (const candidate of tried) {
    if (existsSync(candidate)) return { path: candidate, tried };
  }

  return { path: undefined, tried };
}
