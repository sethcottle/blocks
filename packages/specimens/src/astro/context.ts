/*
  @blocks-md/specimens — the source props the three Astro components share.

  ONE SET OF WORDS FOR "WHERE THE VALUES COME FROM", so the three specimens
  cannot be configured three different ways on one page. Four shapes, in the
  order they are tried:

    source={…}      an already-built TokenSource. The recommended form for a
                    docs site: build it once, in one module, and every page
                    reads the same file with the same rules.
    css={…}         the token file's text. A Vite `?raw` import belongs here,
                    which is what makes the token file a tracked dependency of
                    the page (see node.ts).
    tokensPath={…}  a path this build should read.
    (nothing)       @blocks-md/core's own tokens.css — the zero-configuration
                    path, correct whenever the site paints with kit defaults.

  There is no "look around and guess" branch, and there never should be: a
  specimen that read a file the browser does not is worse than no specimen,
  because it is a wrong number that looks derived.
*/

import { tokenSourceFromFile } from "../node.ts";
import type { RenderContext } from "../render.ts";
import type { SpecimenStrings } from "../strings.ts";
import { getTokenSource, type ThemeScopeRule, type TokenSource } from "../token-source.ts";

export interface SpecimenSourceProps {
  /** An already-built token source. Wins over every other form. */
  source?: TokenSource | undefined;
  /** The token file's text, e.g. a Vite `?raw` import. */
  css?: string | undefined;
  /** A path to read at build time. */
  tokensPath?: string | URL | undefined;
  /** The display path guard messages and the specimen's own note name. */
  file?: string | undefined;
  /** The token namespace. Defaults to `--blocks-`. */
  prefix?: string | undefined;
  /** Theme-resolution rules for a consumer whose cascade is not the default. */
  scopes?: readonly ThemeScopeRule[] | undefined;
  /** Overrides for any of the package's English strings. */
  strings?: Partial<SpecimenStrings> | undefined;
  /** Root font size for the pixel translations in labels. Defaults to 16. */
  rootPx?: number | undefined;
  /** The ink token the card's own labels are painted with. Defaults to `ink`. */
  labelToken?: string | undefined;
}

export function resolveContext(props: SpecimenSourceProps): RenderContext {
  const source = props.source ?? sourceFrom(props);

  return {
    source,
    ...(props.strings !== undefined ? { strings: props.strings } : {}),
    ...(props.rootPx !== undefined ? { rootPx: props.rootPx } : {}),
    ...(props.labelToken !== undefined ? { labelToken: props.labelToken } : {}),
  };
}

function sourceFrom(props: SpecimenSourceProps): TokenSource {
  if (props.css !== undefined) {
    return getTokenSource({
      css: props.css,
      file: props.file ?? "the token file",
      ...(props.prefix !== undefined ? { prefix: props.prefix } : {}),
      ...(props.scopes !== undefined ? { scopes: props.scopes } : {}),
    });
  }

  return tokenSourceFromFile({
    ...(props.tokensPath !== undefined ? { path: props.tokensPath } : {}),
    ...(props.file !== undefined ? { file: props.file } : {}),
    ...(props.prefix !== undefined ? { prefix: props.prefix } : {}),
    ...(props.scopes !== undefined ? { scopes: props.scopes } : {}),
  });
}
