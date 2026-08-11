/*
  @blocks-md/specimens — the public surface.

  Everything here is pure: no filesystem, no globals, no framework. Give it
  the text of a token file and it gives you back the HTML of a specimen. The
  file-reading convenience lives in `@blocks-md/specimens/node`, so a consumer
  that already has the CSS as a string (a Vite `?raw` import, a fetch at build
  time, a generated theme) never pulls a Node builtin into their graph.

  Named exports only — the kit ships no default exports (conventions §7).
*/

export {
  type Candidate,
  type Colour,
  contrast,
  contrastHex,
  formatRatio,
  type GradeKey,
  gradeOf,
  hexToLinear,
  type Linear,
  luminance,
  type Measurement,
  measure,
  readColour,
  type Use,
} from "./colour.ts";
export {
  assertCaption,
  assertColourRamp,
  assertSpacingScale,
  assertSpecimenMarkup,
  assertThemes,
  assertTypeScale,
} from "./guards.ts";
export {
  type ColourSpec,
  clampEnds,
  DEFAULTS,
  gridStep,
  type RenderContext,
  remToPx,
  remToPxNumber,
  renderSpecimen,
  type SpaceSpec,
  type Spec,
  type TypeSpec,
} from "./render.ts";
export { DEFAULT_STRINGS, mergeStrings, type SpecimenStrings } from "./strings.ts";
export {
  createTokenSource,
  DEFAULT_SCOPES,
  getTokenSource,
  resolveLightDark,
  type Scope,
  THEMES,
  type Theme,
  type ThemeScopeRule,
  type Token,
  type TokenSource,
  type TokenSourceOptions,
} from "./token-source.ts";
