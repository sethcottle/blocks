/*
  One token source for the whole playground.

  This is the shape @blocks-md/specimens recommends for a docs site, and the
  reason is the `?raw` import: Vite records the token file as a dependency of
  every page that specimens it, so editing a token re-renders the page in dev.
  The zero-configuration path (letting the components read the file themselves)
  uses `readFileSync`, which is a syscall no bundler can see — correct on a
  full build, stale in a dev server until it is restarted.

  `file` is the display path guard messages name. It has to be something an
  author can open, so it is the repository path rather than the resolved
  node_modules one.
*/

import css from "@blocks-md/core/styles/tokens.css?raw";
import { getTokenSource } from "@blocks-md/specimens";

export const tokenSource = getTokenSource({
  css,
  file: "packages/core/src/styles/tokens.css",
});
