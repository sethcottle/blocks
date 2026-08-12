---
name: playground
title: Playground
description: An editable single-file HTML/CSS/JS demo running in a sealed sandboxed iframe, with the code beneath it as tabbed, optionally editable panes and a debounced re-render on every edit; the served HTML is a complete figure — a live preview over named, scrollable code blocks — before any script arrives.
category: content
a11y_summary: The Tab keyboard trap solved per WCAG 2.1.2 (Tab always moves focus until an opt-in checkbox met before the fields; Escape opts back out; the rule is visible describedby text), a complete no-JS state, APG language tabs opening on the first editable pane, polite statuses with one deliberate assertive channel for frame errors, and a sandbox that is part of the accessibility contract.
---

## Install

```bash
npx shadcn@latest add @blocks/playground
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/playground/` (`Playground.astro`,
`playground.css`, `guards.ts`) into `src/components/blocks/playground/` and
install the behavior package the skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order playground.css relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro/MDX — import explicitly where used:

```mdx
import Playground from "../components/blocks/playground/Playground.astro";

<Playground
  title="A hover-lift button"
  height={160}
  editable={["css"]}
  html={`
    <button class="lift">Hover me</button>
  `}
  css={`
    .lift {
      padding: 0.5rem 1rem;
      border-radius: 8px;
      transition: translate 120ms ease-out;
    }
    .lift:hover { translate: 0 -2px; }
  `}
/>
```

A demo with behavior — a `js` pane (or a `<script>` in the `html` pane)
switches the sandbox to `allow-scripts` automatically:

```mdx
<Playground
  title="A counter that states its own value"
  height={200}
  html={`<button id="count">Clicked 0 times</button>`}
  js={`
    const btn = document.getElementById("count");
    let n = 0;
    btn.addEventListener("click", () => {
      n += 1;
      btn.textContent = \`Clicked \${n} times\`;
    });
  `}
  caption="The demo runs in a sealed frame; edit the code and it re-renders."
/>
```

Panes are dedented automatically (common indentation stripped, blank
leading/trailing lines dropped), so template literals can be written indented
inside the tag.

**MDX/Astro only — there is deliberately no hand-written `.md` form.** The
no-JavaScript preview is an `srcdoc` attribute holding a complete escaped
HTML document, which is a machine's job to produce, not something anyone
should hand-type into plain markdown. A markdown page that wants a
playground links to (or becomes) a page that can render components; shipping
a script-dependent preview instead would make the no-JS state a blank box,
which fails the requirement the component exists to meet.

No JavaScript, script blocked, script still in flight: the reader gets the
served figure — a live sandboxed preview (srcdoc renders without any script
on the parent side) above every code pane, stacked, each under its own name,
keyboard-scrollable. Editing is the only thing that arrives with the
runtime, which sets `data-blocks-ready` (the only attribute the stylesheet
hides anything under) last. Enhancement is additionally deferred until the
playground is near the viewport, so a page of playgrounds builds no editors
the reader has not approached.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — (required) | What the preview shows. Becomes the frame's accessible name ("Preview: …"), the figure's name ("Code playground: …"), the pane names' hidden qualifier, and the tablist's name. Blank fails the build — a frame with no name is announced as "frame". |
| `height` | `number` | — (required) | Reserved height of the preview in pixels. Not derivable: the box must exist before the frame renders or the page jumps. Non-positive fails the build. |
| `html` / `css` / `js` | `string` | `""` | The three panes. At least one must be non-empty (build-guarded). Each renders as a served `<pre>` and into the frame document. |
| `editable` | `PaneName[]` | all present panes | Panes the reader may change; the rest render a "read only" mark on the pane name and its tab, and stay served `<pre>` blocks. Naming an absent pane fails the build. The picker opens on the first editable pane. `editable={[]}` is a fully read-only showcase: the picker still builds, but the field tools (toggle, reset, help text) do not — controls wired to zero fields are worse than no controls. |
| `scripts` | `boolean` | inferred from source | Whether the frame may execute anything. Pass `false` to seal a demo that mentions a script it does not want run (contradicting an actual script fails the build), or `true` to let readers add scripts to a demo that ships without one. The widest this can ever make the sandbox is `allow-scripts`. |
| `lang` | `string` | `Astro.currentLocale`, else the page's own `lang` | The language the demo content is written in — becomes the frame document's `html lang`, so screen readers pronounce demo text correctly inside the frame. Without the prop or a configured locale, the served document says `en` and the runtime corrects it from `document.documentElement.lang` on arrival (stamped on the element as `frame-lang`). |
| `caption` | `string` | `undefined` | A visible `<figcaption>` under the figure. |
| `strings` | `Partial<PlaygroundStrings>` | English | Overrides for any served or runtime string (table below). Serialized onto the element as a JSON attribute — flat `{placeholder}` templates, never functions. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-playground>` root. |

### The strings surface

| Key | Default | Used |
| --- | --- | --- |
| `figureLabel` | `Code playground: {title}` | Served: the figure's accessible name (visually hidden span) |
| `previewTitle` | `Preview: {title}` | Served: the iframe's `title` attribute |
| `paneHtml` / `paneCss` / `paneJs` | `HTML` / `CSS` / `JavaScript` | Served pane names; also the runtime tabs' visible text (blank overrides fail the build) |
| `readOnly` | `read only` | Served mark on pinned panes; copied onto their tabs |
| `codeFor` | `Code for {title}` | The language picker's accessible name (set with `role="tablist"`) |
| `helpText` | `Tab moves focus, so you are never stuck in the code. Switch on "Tab indents code" to insert two spaces with Tab instead, and press Escape while editing to switch it back off.` | The editor footer; every field's `aria-describedby`. Quotes the toggle's name — override together with `toggleLabel` |
| `toggleLabel` | `Tab indents code` | The indentation checkbox's label |
| `resetLabel` | `Reset code` | The reset button |
| `indentOn` | `Tab now inserts two spaces. Press Escape to give Tab back to focus.` | Polite status |
| `indentOff` | `Tab moves focus again.` | Polite status |
| `resetDone` | `Code reset.` | Polite status |
| `scriptsBlocked` | `This playground runs no JavaScript, so the script you added will not execute.` | Polite status when a reader types a script into a script-free playground |
| `errorMessage` | `Error: {message}` | **Assertive** announcement for a runtime error from the frame. The word before the colon is one of the error's two channels (the rail is the other) — keep a marker word in any override |
| `rejectionMessage` | `Unhandled promise rejection: {message}` | Wrapped around an unhandled rejection's reason before it fills `errorMessage`'s `{message}`. The frame relays a machine kind flag, never prose, so this phrase is composed on the parent side and stays overridable |
| `scriptError` | `Script error` | Fallback when the frame reports an error without message text |

## Anatomy

Served (skin-rendered; a complete figure without JavaScript):

```text
blocks-playground[label][scripts?][frame-lang?]   data-blocks-part="playground"
└── figure.blocks-playground__figure              data-blocks-part="playground-figure"
    ├── span.blocks-visually-hidden#…-label        — the figure's name (aria-labelledby target)
    ├── div.blocks-playground__object             data-blocks-part="playground-object"
    │   ├── div.blocks-playground__stage          data-blocks-part="playground-stage"
    │   │   └── iframe.blocks-playground__frame   data-blocks-part="playground-frame"
    │   │       [title][height][sandbox][srcdoc][referrerpolicy=no-referrer][allow=""][loading=lazy]
    │   └── div.blocks-playground__editor         data-blocks-part="playground-editor"
    │       ├── div.blocks-playground__bar        data-blocks-part="playground-bar"      (empty; hidden)
    │       │   ├── div.blocks-playground__langs  data-blocks-part="playground-langs"
    │       │   └── div.blocks-playground__tools  data-blocks-part="playground-tools"
    │       ├── div.blocks-playground__panes      data-blocks-part="playground-panes"
    │       │   └── section.blocks-playground__pane  data-blocks-part="playground-pane"  (1–3)
    │       │       [data-blocks-pane][data-blocks-pane-label][data-blocks-readonly?]
    │       │       ├── span.blocks-playground__pane-name#…  data-blocks-part="playground-pane-name"
    │       │       │   ├── (visible label)(hidden ", {title}" qualifier)
    │       │       │   └── span.blocks-playground__readonly  data-blocks-part="playground-readonly" (pinned panes)
    │       │       └── pre.blocks-playground__code  data-blocks-part="playground-code"
    │       │           [role=group][aria-labelledby][tabindex=0][data-blocks-code]
    │       └── p.blocks-playground__help#…-help  data-blocks-part="playground-help"     (empty; hidden)
    ├── p.blocks-playground__status[role=status]  data-blocks-part="playground-status"   (empty)
    ├── p.blocks-playground__alert[role=alert]    data-blocks-part="playground-alert"    (empty)
    └── figcaption.blocks-playground__caption     data-blocks-part="playground-caption"  (optional)
```

After enhancement (runtime-built parts marked ✚; `data-blocks-ready` on the
root; `data-blocks-tabbed` on the panes container when two or more panes
exist):

```text
blocks-playground[data-blocks-ready]
└── figure …
    ├── … stage/frame (same nodes; sandbox + srcdoc rewritten on every render)
    └── div.blocks-playground__editor
        ├── div.blocks-playground__bar                        (now display: flex)
        │   ├── div.blocks-playground__langs[role=tablist][aria-label]
        │   │   └── ✚ button.blocks-playground__lang[role=tab]   data-blocks-part="playground-lang"
        │   │       └── (label span)(✚ read-only mark, copied from the pane's own)
        │   └── div.blocks-playground__tools
        │       ├── ✚ div.blocks-playground__toggle           data-blocks-part="playground-toggle"
        │       │   └── input[type=checkbox] + label
        │       └── ✚ button.blocks-playground__reset         data-blocks-part="playground-reset"
        ├── div.blocks-playground__panes[data-blocks-tabbed]
        │   └── section[role=tabpanel][aria-labelledby=tab-id][hidden="until-found"?]
        │       ├── span.blocks-playground__pane-name.blocks-visually-hidden  (still names the field)
        │       └── ✚ textarea.blocks-playground__field       data-blocks-part="playground-field"
        │           [aria-labelledby=pane-name][aria-describedby=help]        (editable panes)
        │           — or the served <pre>, untouched                           (read-only panes)
        └── p.blocks-playground__help                          (now visible, filled)
```

The editable pane's `<pre>` is replaced by the field; pane metadata rides on
the `<section>` because the section is the one node in a pane that survives
that swap. When no pane is editable (`editable={[]}`), the toggle, reset
button, and Tab-rule help text are not built — they would be controls wired
to zero fields — so the bar holds only the picker (and with a single pane,
nothing at all; the theme push and the error relay still run). On disconnect the behavior restores the served tree wholesale —
fields back to `<pre>`, picker removed, panes unhidden, the served `srcdoc`
and sandbox restored — so router swaps pass through served-complete and
re-enhance cleanly.

## Theming

Component-local knobs (set on `blocks-playground` or any ancestor):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-playground-margin-block` | `var(--blocks-space-8)` | Block margin around the component. Collapses with consumer flow margins; set `0` if your flow system owns spacing. |
| `--blocks-playground-code-height` | `18rem` | One height for every pane once tabbed (alternatives must not move the page when picked), and the cap on served/read-only blocks. Roughly fourteen lines at the small mono size. |
| `--blocks-playground-mark-size` | `2px` | Thickness of the selected tab's mark. |

Per-instance (prop-driven, not theming): `--blocks-playground-height` is set
inline by the skin from the required `height` prop.

The demo INSIDE the frame is a separate opaque-origin document that kit
tokens cannot reach — by design (see Security). It carries a copied
eight-value palette that tracks `tokens.css` and follows the OS theme (or
the page's pin, pushed in by the runtime); a demo styles itself beyond that.

Every themeable element carries `data-blocks-part` (see Anatomy). Style by
part and your rules survive kit refactors:

```css
[data-blocks-part="playground-stage"] {
  border-radius: var(--blocks-radius-2);
}

[data-blocks-part="playground-panes"] {
  --blocks-playground-code-height: 24rem;
}
```

Global tokens consumed: the ink ramp (`--blocks-ink`, `-2`, `-dim`,
`-faint`), planes (`--blocks-bg-ground`, `--blocks-bg-raised`), rules
(`--blocks-rule`, `--blocks-rule-strong`, `--blocks-hairline`),
`--blocks-accent` (selected mark, checkbox, alert rail), `--blocks-focus`
(the stage's focus-within ring), `--blocks-font-mono`, `--blocks-measure`,
spacing/radius/type tokens, and `--blocks-transition-quick`. All colors are
`light-dark()` pairs; every pair used here has its measured contrast ratio
recorded in `playground.css` for both themes.

## Accessibility

**Served semantics.** A named figure (visually hidden span via
`aria-labelledby` — real document text, machine-translatable) holding a
titled iframe and one `<section>` per pane. Each pane's name is a visible
label plus a visually hidden ", {title}" qualifier, so two playgrounds on a
page never offer a screen reader four fields all called "HTML". Each code
block is `role="group"` named by that span, with `tabindex="0"` so its
scroller is keyboard-reachable (Firefox and Safari do not focus overflow
containers on their own). Read-only panes carry a visible "read only" pill —
on the pane name and, once tabs exist, on the tab, where it is readable
BEFORE a reader picks the pane and finds out by typing.

**The Tab rule (WCAG 2.1.2).** A code field that swallows Tab for
indentation is a keyboard trap. Here the safe layer is the default and the
convenience is opt-in:

| Key | Where | Behavior |
| --- | --- | --- |
| `Tab` / `Shift+Tab` | Fields, by default | Move focus. Always, until the reader opts in — so no one is ever stuck. |
| `Tab` / `Shift+Tab` | Fields, after opting in | Insert / remove two spaces (line-wise across multi-line selections). |
| `Escape` | Inside a field, while indenting | Turn indentation off, leave focus where it is, and say so. One meaning, not two. |
| `Ctrl+Tab` / `Cmd+Tab` / `Alt+Tab` | Anywhere | Passed through — they belong to the browser and the window manager. |
| `ArrowRight` / `ArrowLeft` | Language tabs | The pane to the right/left, wrapping, selection following focus. The two swap in a right-to-left row (see **Right-to-left** below). |
| `Home` / `End` | Language tabs | First / last tab in the sequence — the same tabs in either writing direction (page scroll suppressed only for handled keys). |
| `ArrowUp` / `ArrowDown` | Language tabs | Deliberately untouched, so the page still scrolls from mid-article. |
| `Enter` / `Space` | Tabs, toggle, reset | Native activation — the tabs are real buttons under automatic activation, so the press is already selected. |

**Right-to-left.** The language row is a horizontal tablist, so its arrows name
a place on the screen and swap in an RTL row: `ArrowRight` selects the pane to
the right, which is the *previous* one. `Home` and `End` do not swap — they are
the ends of the sequence. The direction is read from the row's own computed
style at the moment of the press, never cached and never taken from the
document, so a playground inside a passage in the other direction gets its own
answer. Everything else in the editor is direction-neutral: the panes, the
footer and the toggle are laid out with logical properties, and the code inside
a field is the reader's own text, which the platform bidi-orders on its own.

The opt-in checkbox sits BEFORE the fields in DOM and tab order — a reader
meets the switch on the way in, not after they are stuck — and the whole
rule is written in visible text in the editor's footer, which is every
field's `aria-describedby`, so it is announced on focus as well as readable.
Undo survives editing (edits go through `execCommand('insertText')`; the
`setRangeText` fallback exists for the day it is removed).

**The language picker** reimplements the APG tabs pattern (automatic
activation, single-writer `select()`, roving tabindex, wrap-around arrows)
rather than reusing `@blocks-md/core/behaviors/tabs`, for four recorded
collisions (pane names carry hidden qualifiers that must not become tab
text; the pane name must survive as the field's label target; code panes
must not become document-outline headings; the custom-element contracts
differ). It opens on the first EDITABLE pane — the one the demo is actually
about — and a one-pane playground gets no picker at all: a row of one tab is
a control that cannot be operated. Hidden panes use `hidden="until-found"`,
so find-in-page still reaches read-only code; a `beforematch` reveal routes
through `select()` without moving focus (the reader is mid-search). A pane
is never hidden out from under keyboard focus: if the caret was in the
outgoing pane, focus walks to the selected tab.

**Announcements.** Two served live regions, split by interruption-worthiness:

- `role="status"` (polite): confirmations of state the reader just changed —
  indentation on/off, reset, and the note that a typed `<script>` will not
  run in a script-free sandbox. These can wait for a gap.
- `role="alert"` (assertive): runtime errors relayed from inside the frame,
  and only those. This is the one interruption-worthy event a playground
  has: the reader's own last keystroke killed the demo, the sealed frame has
  no visible console, and a polite message could sit behind a screen reader
  working through the very code being edited — by the time it spoke, the
  reader would have typed three more lines into a dead demo. Errors are
  cleared the moment the code that caused them changes; emptying a live
  region announces nothing.

The error's tone is carried by two non-color channels: the overridable
"Error:" prefix and a rail down the left edge — no error color exists in the
system and none is invented (WCAG 1.4.1).

**Focus visibility.** The kit's single base ring is never suppressed. One
addition: the preview stage draws a ring on `:focus-within` — when focus
moves into the frame's document, the `<iframe>` is the parent page's active
element, and the ring is what says "your keystrokes are going in there now".
It shows on click as well as on Tab, deliberately: the reader's question is
the same either way.

**Build guards** (errors, not warnings — each names the offending value and
prints the fix, and the message ends with a pointer to this doc): blank
`title`; non-positive or non-finite `height`; every pane empty; `editable`
naming a pane that is not one, or one that is empty; `scripts={false}`
contradicting a source that contains a script; a blank pane-label string
override; a blank `figureLabel`, `previewTitle`, or `codeFor` override —
each names something (the figure, the frame, the tablist) that would
otherwise announce unnamed.

**Runtime bail-outs**: a missing frame, strip, panes box, help, status, or
alert node, a blank root `label`, or any pane missing its name/label/code
parts makes the behavior refuse to upgrade — leaving the served, fully
readable figure rather than building unnamed fields or a picker wired to
nothing.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

Note: `hidden="until-found"` is used only where the engine implements it
(feature-detected via `beforematch`); elsewhere the runtime hides panes with
boolean `hidden` instead, so they are `display: none` and find-in-page
reveal is simply absent. The literal `until-found` value cannot be left to
"degrade" on its own there: the kit's boolean `[hidden]` restatement
deliberately skips the until-found form, the pane's own `display: grid`
beats the UA's `[hidden]` rule, and `content-visibility` is unknown to the
same engines — every pane would stay visible under a tablist claiming one is
selected. `field-sizing: content` (print-length textareas) falls back to the
rows height where unsupported. Everything else is unaffected.

## Security

The sandbox is part of this component's contract, not an implementation
detail. Demo code — the author's, and the reader's after every edit — is
treated as hostile, because the component's shape is "a box that runs
whatever is typed into it on someone else's page".

**What the seal is.** Two independent mechanisms, neither relying on the
other:

1. **The `sandbox` attribute, without `allow-same-origin` — ever.** An
   `srcdoc` document normally inherits its parent's origin, so
   `srcdoc` + `allow-same-origin` would hand the framed code the parent
   realm: `parent.document`, cookies, storage, every credentialed API the
   page has. Its absence makes the frame a unique opaque origin that can
   reach none of that (storage throws). `allow-scripts` appears only when
   the playground actually runs scripts — a CSS demo executes nothing.
   Everything else is denied by omission: top-level navigation, popups, form
   submission, modal dialogs (no `alert()` trapping the page), pointer lock,
   downloads. `sandboxFor()` in the behavior is the only writer of this
   attribute, at build time and again on **every** runtime render — the
   frame document is rebuilt wholesale each run and the sandbox is rewritten
   (never read back) in the same pass, so no consumer prop, no attribute,
   and no hand edit can widen it past `allow-scripts` and have it stick.
2. **A CSP inside the frame document** (`default-src 'none'`, inline
   style/script only as needed): the frame makes no network request of any
   kind — no fetch, XHR, WebSocket, remote image, font, or nested frame. A
   demo cannot phone home and cannot leak a reader's IP address to whatever
   a pasted snippet referenced. `referrerpolicy="no-referrer"` and
   `allow=""` (every delegated permission denied) restate the intent at the
   element.

Reader code executes **only inside the frame**: the parent-side runtime
never calls `eval()` or `new Function()`, and pane text travels into the
frame only as `srcdoc` markup.

**What the seal is not.** Stated plainly, because a security note that only
lists wins is advertising:

- It does not stop a snippet that **burns CPU** in a loop. That is the
  honest residue; it is bounded by the frame owning no state worth
  destroying, and it dies at the next keystroke's rebuild.
- It does not audit the demo's **content** — a demo can still render
  misleading text, flashing colors, or motion. The frame document ships a
  reduced-motion safety net so animations respect the OS setting unless a
  demo deliberately overrides it in its own CSS.
- It does not protect readers from **the page around it** — it exists so
  the playground cannot become the hole in that page.
- Your **site's CSP applies inside the frame too**: `srcdoc` documents
  inherit the embedding page's policy, so a strict site-wide `style-src`
  or `script-src` without inline allowances can block demo styles/scripts
  the sandbox itself would have permitted. That is your policy winning, not
  the component breaking; test one playground on a CSP'd page before
  shipping many.

## Anti-patterns

- **Do not add `allow-same-origin` to the sandbox** — not for storage, not
  for "just reading the theme", not temporarily. With `srcdoc` it is not a
  wider sandbox, it is no sandbox: the demo code gets the parent realm, and
  every reader-typed script gets it too. The runtime rewrites the attribute
  from `sandboxFor()` on every render precisely so this cannot be done
  quietly; if a demo needs an origin, it needs a real page, not a
  playground.
- **Do not use this as an IDE.** The editor affordances are deliberately
  minimal — no line numbers, no syntax highlighting, no autocomplete, no
  multi-file model, no persistence — because this is a demo bench for a
  paragraph's worth of code: small enough to read whole, sized by `height`,
  sealed by design. The moment a demo needs files, imports, or state, reach
  for a real editor embed (CodeMirror/Monaco) or an external playground
  (StackBlitz, CodePen) on its own page instead. Growing this component an
  IDE breaks its two load-bearing properties: the served-complete no-JS
  state and the reviewable sandbox.
- **Do not put secrets or private URLs in pane source.** Panes ship twice in
  the served HTML — as visible code and inside `srcdoc` — and the whole
  point of the figure is that readers read them.
- **Do not set `display` on `.blocks-playground__pane` in your own
  (unlayered) CSS.** The UA hides panes via `[hidden]`; the kit restates it
  (both hidden forms) at class specificity inside its layer, but an
  unlayered rule beats every layered one by the cascade contract — a tidy
  `display: block` shows all panes at once, forever, with no error anywhere.
- **Do not guess `height`.** Too small clips the demo behind the frame's
  scrollbar; "fix it in JS later" reintroduces the layout jump the required
  prop exists to prevent. Render once, measure, set.
- **Do not pass `scripts={false}` to "disable" a demo that has a script.**
  The build guard refuses the contradiction: the reader would see a demo
  that silently does nothing. Remove the script, or let it run.
- **Do not render two playgrounds with the same `title` and the same
  source on one page.** The deterministic id (FNV over title + source)
  would collide, producing duplicate DOM ids — and identical titles already
  defeat the pane-name qualifier that keeps two playgrounds' fields
  distinguishable to a screen reader. Make the titles say what differs.
- **Do not move the indentation checkbox after the fields**, replace the
  visible help text with a tooltip, or make Tab indent by default when
  forking the skin. The three together are the WCAG 2.1.2 design: the
  escape is met before the trap, documented where it is announced, and off
  until asked for.
- **Do not re-route frame errors into the polite status** (or promote the
  polite confirmations to assertive). The split is the announcement design:
  errors are the one event worth an interruption; everything else waits for
  a gap. Collapsing either direction makes the component quieter where it
  must speak or noisier where it must not.
