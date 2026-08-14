/*
  The behaviour behind <blocks-prose-table> and <blocks-prose-pre>: the two
  horizontal scrollers the prose hardening bundle installs around content a
  markdown pipeline emits at whatever width it likes.

  THE MECHANISM NOW LIVES IN ./scroll-region, AND THAT MOVE IS THE ONLY
  CHANGE. `BlocksScrollRegion` is this file's class, lifted out verbatim when
  product-shelf needed the identical state machine — served-superset tab stop,
  name and hint in lockstep, never demoted under focus, ResizeObserver +
  MutationObserver + fonts.ready, disconnected restore. Every argument for why
  it works that way is in that file's header, unchanged, because it was always
  an argument about scroll regions rather than about prose. Nothing here
  behaves differently; the two custom elements, their names, their exports and
  their markup contract are exactly what they were (DECISIONS.md entry 16's
  subtractive rule included).

  WHAT IS STILL PROSE-SPECIFIC is the naming: the scroll region borrows the
  table's own `<caption>` or the code block's hidden name span by reference,
  so one piece of document text names both and they cannot drift. The code
  block's NAME span is never toggled — "Rust code" is true of that block
  whether or not it scrolls — while the operating HINT is, because "the arrow
  keys scroll it" is a false statement about a block that fits. Both rules are
  enforced by the base class's two markup attributes:

  - `data-blocks-scroller` — the descendant that is measured and toggled.
  - `data-blocks-scroll-hint` — the operating-hint span, toggled with it.

  TWO TAG NAMES, ONE CLASS. The measurement and the toggle are identical for
  a table wrapper and a <pre>; only the CSS and the surrounding markup
  differ. Registering one class under two names would throw, so there are two
  one-line subclasses. Two names rather than one shared <blocks-prose-scroll>
  because conventions §5 names custom elements after components, and the
  registry ships prose-table and prose-pre as components a themer selects and
  a reader debugs by name.
*/

import { BlocksScrollRegion } from "./scroll-region.ts";

const TAG_TABLE = "blocks-prose-table";
const TAG_PRE = "blocks-prose-pre";

/**
 * The shared implementation, re-exported under its historical name so a
 * consumer that imported it from this module still gets it.
 *
 * @see BlocksScrollRegion — where the class and its reasoning live.
 */
export class BlocksProseScroll extends BlocksScrollRegion {}

/** The wrapper around a prose table: `<blocks-prose-table>`. */
export class BlocksProseTable extends BlocksProseScroll {}

/** The wrapper around a prose code block: `<blocks-prose-pre>`. */
export class BlocksProsePre extends BlocksProseScroll {}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-prose-table": BlocksProseTable;
    "blocks-prose-pre": BlocksProsePre;
  }
}

/*
  Guarded, because a component's <script> and a page template's runtime
  import can both pull this module into one page — and duplicate bundles can
  each carry a copy — while customElements.define throws on a second
  registration of the same name. First registrant wins. Off the DOM there is
  no customElements and nothing to define.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_TABLE)) customElements.define(TAG_TABLE, BlocksProseTable);
  if (!customElements.get(TAG_PRE)) customElements.define(TAG_PRE, BlocksProsePre);
}

export default BlocksProseScroll;
