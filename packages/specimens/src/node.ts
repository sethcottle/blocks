/*
  @blocks-md/specimens — reading a token file from disk.

  The only module in the package that touches Node builtins, and it is a
  separate export path for that reason: everything in `index.ts` runs
  anywhere, and a consumer who already has the CSS as a string never pulls
  `node:fs` into their graph by importing the emitter.

  WHY THE FILE IS RE-READ ON EVERY CALL, and why that is not a performance
  bug. `getTokenSource` memoises on the text, so an unchanged file is parsed
  once no matter how many specimens a page renders; a changed file parses
  again. Caching the READ as well would make an Astro dev server show stale
  values until it was restarted, because frontmatter re-runs per request but a
  module-scoped cache does not.

  THE READ IS INVISIBLE TO VITE, WHICH IS THE ONE THING TO KNOW. A bundler
  records `import tokens from "…/tokens.css?raw"` as a dependency of the page
  that imports it, so editing the token file re-renders the pages that
  specimen it. A `readFileSync` is just a syscall, and nothing invalidates. On
  a full build both are correct; in a dev server only the `?raw` form updates
  without a restart. So the convenience below is the zero-configuration path,
  and the documented one-line configuration —

    // src/token-source.ts
    import css from "@blocks-md/core/styles/tokens.css?raw";
    export const tokenSource = getTokenSource({ css, file: "tokens.css" });

  — is the better one for a docs site that edits its own tokens.
*/

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getTokenSource, type TokenSource, type TokenSourceOptions } from "./token-source.ts";

export interface FileTokenSourceOptions extends Omit<TokenSourceOptions, "css"> {
  /**
   * A path or file URL. Defaults to the tokens.css shipped by
   * `@blocks-md/core`, which is what the kit's own components paint with.
   */
  path?: string | URL;
}

/*
  WHY THIS RESOLVES A PACKAGE NAME AND NOT A PATH, and what has to stay true
  for it to keep working once this package is installed rather than symlinked.

  `import.meta.resolve("@blocks-md/core/styles/tokens.css")` asks Node to run
  core's own exports map. The tempting alternative — walk up from
  `import.meta.url` to a sibling `node_modules/@blocks-md/core/src/styles/
  tokens.css` — is wrong in three ways that only show up after publish: it
  hardcodes core's INTERNAL layout (the exports map maps `./styles/tokens.css`
  onto `./src/styles/tokens.css`, and core is free to move that file behind
  the map), it breaks under pnpm's isolated store where the sibling directory
  is not where a naive walk expects, and it cannot tell a hoisted install from
  a nested one. Resolving the name delegates all three to the resolver that
  the consumer's package manager actually laid the tree out for.

  The contract that makes it safe: core's `files` ships `src`, so
  `src/styles/tokens.css` is in the published tarball — not merely present in
  the repository. That is the load-bearing fact, and it is the one that would
  break silently. If core ever narrows `files`, or moves tokens.css out from
  under `src`, this resolves to a path that is not there and every specimen in
  every consuming docs site fails at build time with the read error below.
  Verified against the actual tarball (`npm pack`), not against the worktree.

  When core is absent entirely the throw below is the correct outcome, not a
  regression: core is an OPTIONAL peer dependency, so a consumer who brings
  their own token file never installs it, and this function is only ever
  reached by the zero-configuration path that asked for core's tokens by
  name. The message names both ways out.
*/

/**
 * Where `@blocks-md/core` keeps the token file, resolved through the exports
 * map so it follows the installed version rather than a guessed path.
 */
export function coreTokensPath(): string {
  try {
    return fileURLToPath(import.meta.resolve("@blocks-md/core/styles/tokens.css"));
  } catch (cause) {
    throw new Error(
      [
        "@blocks-md/specimens could not resolve @blocks-md/core/styles/tokens.css, so it does not know which file to read.",
        "Install @blocks-md/core, or tell the specimen which file to read: pass `path` to tokenSourceFromFile, or `css` to getTokenSource.",
        "A specimen reads one file and nothing else — guessing at one would be the drift this package exists to prevent.",
      ].join(" "),
      { cause },
    );
  }
}

/**
 * A token source read from disk.
 *
 * `file` defaults to the path itself, because a guard message has to name
 * something an author can open.
 */
export function tokenSourceFromFile(options: FileTokenSourceOptions = {}): TokenSource {
  const target = options.path ?? coreTokensPath();
  const path = typeof target === "string" ? target : fileURLToPath(target);

  let css: string;
  try {
    css = readFileSync(path, "utf8");
  } catch (cause) {
    throw new Error(
      [
        `@blocks-md/specimens could not read the token file at ${path}.`,
        "A specimen reads that file and nothing else, so there is nothing to fall back to.",
        "Check the path, or pass the CSS directly with `css`.",
      ].join(" "),
      { cause },
    );
  }

  return getTokenSource({
    ...options,
    css,
    file: options.file ?? path,
  });
}
