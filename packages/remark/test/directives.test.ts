import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import remarkDirective from "remark-directive";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { VFile } from "vfile";

import { CALLOUT_VARIANTS, compileCallout } from "../src/directives/callout.ts";
import { collapse, FILE, process, refusal, render } from "./helpers.ts";

/* ------------------------------------------------------------------ callout */

const MARK = (type: "note" | "warning" | "insight") =>
  `<svg class="blocks-callout__mark" data-blocks-part="callout-mark" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"><path d="${CALLOUT_VARIANTS[type].path}"></path></svg>`;

test("callout compiles to the served markup, word and drawing included", () => {
  const html = render(
    [
      ":::callout{type=warning}",
      "The importer reads the first sheet of a workbook and ignores the rest.",
      ":::",
    ].join("\n"),
  );

  assert.equal(
    html,
    `<div class="blocks-callout blocks-callout--warning" data-blocks-part="callout">` +
      `<p class="blocks-callout__label" data-blocks-part="callout-label">${MARK("warning")} Warning</p>` +
      `<div class="blocks-callout__body" data-blocks-part="callout-body">` +
      `<p>The importer reads the first sheet of a workbook and ignores the rest.</p>` +
      `</div></div>`,
  );
});

test("the space between the drawing and the word survives", () => {
  const html = render(":::callout{type=note}\nx\n:::");
  assert.match(html, /<\/svg> Note<\/p>/);
});

test("every variant carries its own drawing and its own word", () => {
  for (const type of ["note", "warning", "insight"] as const) {
    const html = render(`:::callout{type=${type}}\nx\n:::`);
    assert.match(html, new RegExp(`blocks-callout--${type}`));
    assert.ok(html.includes(MARK(type)), `${type} keeps its drawing`);
    assert.ok(
      html.includes(`</svg> ${CALLOUT_VARIANTS[type].label}</p>`),
      `${type} keeps its word`,
    );
  }
});

test("label overrides the printed word without touching the drawing", () => {
  const html = render(':::callout{type=warning label="Known limit"}\nx\n:::');
  assert.ok(html.includes(`${MARK("warning")} Known limit</p>`));
});

test("class and id land on the root, kit classes first", () => {
  const html = render(":::callout{type=note .changelog #limits}\nx\n:::");
  assert.match(
    html,
    /<div class="blocks-callout blocks-callout--note changelog" data-blocks-part="callout" id="limits">/,
  );
});

test("markdown inside a callout is still markdown", () => {
  const html = render(":::callout{type=note}\nA **bold** [link](/x).\n:::");
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<a href="\/x">link<\/a>/);
});

test("callout refuses a missing type", () => {
  const message = refusal(":::callout\nx\n:::");
  assert.match(message ?? "", /needs a `type`/);
  assert.match(message ?? "", /`\{type=warning\}`|type=warning/);
});

test("callout refuses an invented variant, and says what the three are", () => {
  const message = refusal(":::callout{type=danger}\nx\n:::");
  assert.match(message ?? "", /`type=danger` is not a callout variant/);
  assert.match(message ?? "", /note`, `warning`, or `insight/);
});

test("callout refuses `variant=` and prints the kit's name for it", () => {
  const message = refusal(":::callout{variant=warning}\nx\n:::");
  assert.match(message ?? "", /the kit calls it `type`/);
  assert.match(message ?? "", /Write `type="warning"`/);
});

test("callout refuses an unknown attribute and guesses the near miss", () => {
  const message = refusal(':::callout{type=note labl="x"}\ny\n:::');
  assert.match(message ?? "", /`labl` is not an attribute of `callout`/);
  assert.match(message ?? "", /Did you mean `label`\?/);
});

test("callout refuses a blank label", () => {
  assert.match(
    refusal(':::callout{type=note label=""}\nx\n:::') ?? "",
    /`label` on `callout` is empty/,
  );
  assert.match(refusal(':::callout{type=note label="  "}\nx\n:::') ?? "", /is empty/);
});

test("callout refuses an empty body and a bracketed label", () => {
  assert.match(refusal(":::callout{type=note}\n:::") ?? "", /has no content/);
  assert.match(
    refusal(":::callout[Known limit]{type=warning}\nx\n:::") ?? "",
    /does not take a bracketed label/,
  );
});

test("callout refuses the one-line form", () => {
  assert.match(refusal("::callout{type=note}") ?? "", /`callout` is a block directive/);
});

/* --------------------------------------------------------------- disclosure */

test("disclosure compiles to a native details with its body wrapper", () => {
  const html = render(
    ':::disclosure{summary="The full nginx config"}\nEverything folded away.\n:::',
  );

  assert.equal(
    html,
    `<details class="blocks-disclosure" data-blocks-part="disclosure-root">` +
      `<summary class="blocks-disclosure__summary" data-blocks-part="disclosure-summary">The full nginx config</summary>` +
      `<div class="blocks-disclosure__body" data-blocks-part="disclosure-body">` +
      `<p>Everything folded away.</p></div></details>`,
  );
});

test("disclosure opens on arrival when asked", () => {
  const html = render(':::disclosure{summary="Methodology" open}\nx\n:::');
  assert.match(html, /<details class="blocks-disclosure" data-blocks-part="disclosure-root" open>/);
});

test("disclosure refuses open=false rather than reading it as off", () => {
  const message = refusal(':::disclosure{summary="M" open=false}\nx\n:::');
  assert.match(message ?? "", /is not how a boolean attribute works/);
  assert.match(message ?? "", /leave it out entirely to turn it off/);
});

test("disclosure refuses a blank summary and prints the rule", () => {
  const message = refusal(':::disclosure{summary=""}\nx\n:::');
  assert.match(message ?? "", /`summary` on `disclosure` is empty/);
  assert.match(message ?? "", /Show more/);
});

test("disclosure refuses `title=` with the kit's name for it", () => {
  assert.match(refusal(':::disclosure{title="x"}\ny\n:::') ?? "", /the kit calls it `summary`/);
});

test("disclosure refuses folding nothing away", () => {
  assert.match(refusal(':::disclosure{summary="x"}\n:::') ?? "", /folds nothing away/);
});

/* --------------------------------------------------------------------- tabs */

const TABS_SOURCE = [
  '::::tabs{label="Platform"}',
  ':::tab{label="iOS"}',
  "Steps for iOS.",
  ":::",
  ':::tab{label="Android"}',
  "Steps for Android.",
  ":::",
  "::::",
].join("\n");

test("tabs compiles to blocks-tabs around headed sections, no tablist", () => {
  const html = render(TABS_SOURCE);

  assert.equal(
    html,
    `<blocks-tabs data-blocks-part="tabs" label="Platform">` +
      `<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">` +
      `<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">iOS</h3>` +
      `<p>Steps for iOS.</p></section>` +
      `<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">` +
      `<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Android</h3>` +
      `<p>Steps for Android.</p></section></blocks-tabs>`,
  );

  assert.doesNotMatch(html, /role="tab/);
  assert.doesNotMatch(html, /hidden/);
});

test("a panel's heading level is the author's, and is guarded", () => {
  const html = render(TABS_SOURCE.replace('{label="iOS"}', '{label="iOS" headingLevel=2}'));
  assert.match(html, /<h2 class="blocks-tabs__heading"/);
  assert.match(
    refusal(TABS_SOURCE.replace('{label="iOS"}', '{label="iOS" headingLevel=7}')) ?? "",
    /is not a whole number from 2 to 6/,
  );
});

test("the old `level` attribute is refused by name, pointing at headingLevel", () => {
  assert.match(
    refusal(TABS_SOURCE.replace('{label="iOS"}', '{label="iOS" level=2}')) ?? "",
    /headingLevel/,
  );
});

test("a panel keeps an author id so shared fragment links keep working", () => {
  const html = render(TABS_SOURCE.replace('{label="iOS"}', '{label="iOS" #ios}'));
  assert.match(html, /<section class="blocks-tabs__panel" data-blocks-part="tabs-panel" id="ios">/);
});

test("the same-colon-count mistake is refused, not shipped", () => {
  /* Three colons on both levels closes the set at the first panel: the
     second panel escapes and the last fence has nothing to close. */
  const message = refusal(TABS_SOURCE.replaceAll("::::", ":::"));
  assert.match(message ?? "", /not inside a tab set|single panel/);
  assert.match(message ?? "", /more colons than its panels/);
});

test("tabs refuses a set with one panel, no label, or stray content", () => {
  const one = ['::::tabs{label="P"}', ':::tab{label="A"}', "x", ":::", "::::"].join("\n");
  assert.match(refusal(one) ?? "", /a single panel/);

  assert.match(refusal(TABS_SOURCE.replace('{label="Platform"}', "")) ?? "", /needs a `label`/);

  const stray = TABS_SOURCE.replace(':::tab{label="iOS"}', 'Loose text.\n\n:::tab{label="iOS"}');
  assert.match(refusal(stray) ?? "", /has to be a `:::tab`/);
});

test("tabs refuses nesting and an orphan panel", () => {
  const nested = [
    ':::::tabs{label="Outer"}',
    '::::tab{label="A"}',
    ':::tabs{label="Inner"}',
    ":::",
    "::::",
    '::::tab{label="B"}',
    "x",
    "::::",
    ":::::",
  ].join("\n");
  assert.match(refusal(nested) ?? "", /nested inside another tab set/);

  assert.match(refusal(':::tab{label="A"}\nx\n:::') ?? "", /not inside a tab set/);
});

test("a leftover fence is refused rather than printed as punctuation", () => {
  assert.match(refusal("Text.\n\n:::\n") ?? "", /directive fence with nothing to close/);
});

test("directives nest: a callout inside a panel compiles before the set claims it", () => {
  /* Colon counts decrease inwards: the set outranks its panels, and a panel
     outranks whatever it holds. */
  const html = render(
    [
      ':::::tabs{label="Platform"}',
      '::::tab{label="iOS"}',
      ":::callout{type=warning}",
      "Watch out.",
      ":::",
      "::::",
      '::::tab{label="Android"}',
      "Fine.",
      "::::",
      ":::::",
    ].join("\n"),
  );

  assert.match(
    html,
    /<section class="blocks-tabs__panel"[^>]*><h3[^>]*>iOS<\/h3><div class="blocks-callout blocks-callout--warning"/,
  );
  assert.match(html, /<\/svg> Warning<\/p>/);
});

/* ------------------------------------------------------------------ outcome */

test("outcome compiles to one paragraph holding one sentence", () => {
  const html = render(
    '::outcome{value="41%" label="fewer failed verifications" basis="against the 2022 baseline, over six months of live traffic"}',
  );

  assert.equal(
    html,
    `<p class="blocks-outcome" data-blocks-part="outcome">` +
      `<span class="blocks-outcome__value blocks-tabular" data-blocks-part="outcome-value">41%</span> ` +
      `<span class="blocks-outcome__claim" data-blocks-part="outcome-claim">` +
      `<span class="blocks-outcome__label" data-blocks-part="outcome-label">fewer failed verifications</span>, ` +
      `<span class="blocks-outcome__basis" data-blocks-part="outcome-basis">against the 2022 baseline, over six months of live traffic</span>.` +
      `</span></p>`,
  );
});

test("outcome refuses a missing basis — the field it exists for", () => {
  const message = refusal('::outcome{value="41%" label="fewer failures"}');
  assert.match(message ?? "", /`outcome` needs a `basis`/);
  assert.match(message ?? "", /number rather than a result/);
});

test("outcome refuses punctuation the markup already writes", () => {
  assert.match(
    refusal('::outcome{value="41%" label="fewer failures," basis="since 2022"}') ?? "",
    /`label` ends in punctuation/,
  );
  assert.match(
    refusal('::outcome{value="41%" label="fewer failures" basis="since 2022."}') ?? "",
    /`basis` ends in punctuation/,
  );
});

test("outcome refuses content and the block form", () => {
  assert.match(
    refusal('::outcome[words]{value="1" label="a" basis="b"}') ?? "",
    /takes no content/,
  );
  assert.match(
    refusal(':::outcome{value="1" label="a" basis="b"}\nx\n:::') ?? "",
    /is a one-line directive/,
  );
});

/* --------------------------------------------------------------- pull-quote */

test("an attributed pull quote is a figure, and cite lands on the work", () => {
  const html = render(
    [
      ':::pull-quote{who="P4" role="Research participant" source="Round two interviews" sourceUrl="/research/round-two/"}',
      "I stopped checking the dashboard.",
      ":::",
    ].join("\n"),
  );

  assert.equal(
    html,
    `<figure class="blocks-pull-quote" data-blocks-part="pull-quote">` +
      `<blockquote class="blocks-pull-quote__quote" data-blocks-part="pull-quote-quote" cite="/research/round-two/">` +
      `<p>I stopped checking the dashboard.</p></blockquote>` +
      `<figcaption class="blocks-pull-quote__attribution" data-blocks-part="pull-quote-attribution">` +
      `<span class="blocks-pull-quote__who" data-blocks-part="pull-quote-who">P4</span>` +
      `<span class="blocks-pull-quote__role" data-blocks-part="pull-quote-role">, Research participant</span>, ` +
      `<cite class="blocks-pull-quote__source" data-blocks-part="pull-quote-source">` +
      `<a class="blocks-pull-quote__link" data-blocks-part="pull-quote-link" href="/research/round-two/">Round two interviews</a>` +
      `</cite></figcaption></figure>`,
  );
});

test("an unattributed pull quote is a bare blockquote — no empty figcaption", () => {
  const html = render(":::pull-quote\nNobody reads the manual.\n:::");
  assert.equal(
    html,
    `<blockquote class="blocks-pull-quote" data-blocks-part="pull-quote">` +
      `<p>Nobody reads the manual.</p></blockquote>`,
  );
  assert.doesNotMatch(html, /figcaption/);
});

test("a named work with no link is still a cite", () => {
  const html = render(':::pull-quote{source="Round two"}\nx\n:::');
  assert.match(html, /<cite class="blocks-pull-quote__source"[^>]*>Round two<\/cite>/);
  assert.doesNotMatch(html, /<a /);
});

test("pull-quote refuses a role with nobody attached and a URL with no work", () => {
  assert.match(
    refusal(':::pull-quote{role="Lead"}\nx\n:::') ?? "",
    /`role` was given with no `who`/,
  );
  assert.match(
    refusal(':::pull-quote{sourceUrl="/x"}\nx\n:::') ?? "",
    /`sourceUrl` was given with no `source`/,
  );
});

test("pull-quote refuses a scripting scheme nothing downstream would remove", () => {
  const message = refusal(':::pull-quote{source="A" sourceUrl="javascript:alert(1)"}\nx\n:::');
  assert.match(message ?? "", /uses the `javascript:` scheme/);

  /* The message used to say the markdown pipeline already ran every link
     destination through this same allowlist. It does not: mdast-util-to-hast
     only percent-encodes (the two assertions below are that measurement), so
     the old wording told an author their ordinary links were filtered when
     they were not — the more dangerous half of the error. */
  assert.doesNotMatch(message ?? "", /pipeline runs every link destination/);
  assert.match(message ?? "", /only percent-encodes/);

  assert.equal(render("[x](javascript:alert(1))"), '<p><a href="javascript:alert(1)">x</a></p>');
  assert.equal(render("[x](data:text/html,<b>)"), '<p><a href="data:text/html,%3Cb%3E">x</a></p>');
});

test("the refused-scheme message names every scheme the guard accepts", () => {
  const message =
    refusal(':::pull-quote{source="A" sourceUrl="javascript:alert(1)"}\nx\n:::') ?? "";

  /* Generated from `SAFE_SCHEMES`, so the list the check allows and the list
     the message prints cannot drift. `tel:` is the one the old wording
     ("an http(s), mailto, or site-relative destination") left out while
     accepting it. */
  for (const scheme of [
    "http",
    "https",
    "mailto",
    "tel",
    "ftp",
    "xmpp",
    "irc",
    "news",
    "nntp",
    "sms",
  ]) {
    assert.match(message, new RegExp(`\`${scheme}:\``), `${scheme} missing from the message`);
  }

  assert.match(
    render(':::pull-quote{source="A" sourceUrl="tel:+15551234"}\nx\n:::'),
    /href="tel:\+15551234"/,
  );
});

test("pull-quote refuses a nested blockquote rather than silently unwrapping it", () => {
  assert.match(refusal(":::pull-quote\n> quoted\n:::") ?? "", /already inside a `:::pull-quote`/);
});

test("sourceurl is caught as the case slip it is", () => {
  const message = refusal(':::pull-quote{source="A" sourceurl="/x"}\ny\n:::');
  assert.match(message ?? "", /Did you mean `sourceUrl`\?/);
});

/* ---------------------------------------------------------- bracket labels */

/*
  Every directive that refuses `:::name[Bracketed]` prints the attribute to
  write instead. The attribute it prints has to be one that directive
  ACCEPTS — the message used to derive it from the node name (`summary` for
  disclosure, `label` for everything else), which sent a pull-quote author
  from one refusal straight into a second: `label` is not an attribute of
  `pull-quote`.
*/
const BRACKETED: { name: string; source: string; attribute: string; fixed: string }[] = [
  {
    name: "callout",
    source: ":::callout[Known limit]{type=warning}\nx\n:::",
    attribute: "label",
    fixed: ':::callout{type=warning label="Known limit"}\nx\n:::',
  },
  {
    name: "disclosure",
    /* The required attribute is read first, so the bracket refusal is only
       reachable once `summary` is there — which is the shape an author lands
       in after copying a bracketed dialect and adding the attribute. */
    source: ':::disclosure[The full config]{summary="The full config"}\nx\n:::',
    attribute: "summary",
    fixed: ':::disclosure{summary="The full config"}\nx\n:::',
  },
  {
    name: "tabs",
    source:
      '::::tabs[Platform]{label="Platform"}\n:::tab{label="A"}\nx\n:::\n\n:::tab{label="B"}\ny\n:::\n::::',
    attribute: "label",
    fixed: TABS_SOURCE,
  },
  {
    name: "tab",
    source:
      '::::tabs{label="Platform"}\n:::tab[iOS]{label="iOS"}\nx\n:::\n\n:::tab{label="B"}\ny\n:::\n::::',
    attribute: "label",
    fixed: TABS_SOURCE,
  },
  {
    name: "pull-quote",
    source: ":::pull-quote[P4]\nThe words.\n:::",
    attribute: "who",
    fixed: ':::pull-quote{who="P4"}\nThe words.\n:::',
  },
];

for (const directive of BRACKETED) {
  test(`${directive.name} prints an attribute it actually takes for a bracketed label`, () => {
    const message = refusal(directive.source) ?? "";

    assert.match(message, /does not take a bracketed label/);
    assert.match(message, new RegExp(`\\{${directive.attribute}="…"\\}`), message);

    /* The printed fix, followed: it compiles, so it is a name
       `assertKnownAttributes` accepts rather than a second refusal. */
    assert.equal(refusal(directive.fixed), undefined);
  });
}

/* -------------------------------------------------------------- unique ids */

test("an id claimed by two directives is refused, naming the first line", () => {
  const message =
    refusal(
      [
        ":::callout{type=note #limits}",
        "a",
        ":::",
        "",
        ":::callout{type=warning #limits}",
        "b",
        ":::",
      ].join("\n"),
    ) ?? "";

  assert.ok(message.startsWith(`${FILE}:5:1 `), message);
  assert.match(message, /`#limits` is used twice — first on line 1, again here/);
  assert.match(message, /Give one of them its own id/);
});

test("a duplicate id on tab panels says what it does to aria-controls", () => {
  const message =
    refusal(
      [
        '::::tabs{label="Platform"}',
        ':::tab{label="iOS" #steps}',
        "x",
        ":::",
        "",
        ':::tab{label="Android" #steps}',
        "y",
        ":::",
        "::::",
      ].join("\n"),
    ) ?? "";

  assert.match(message, /`#steps` is used twice/);
  /* The runtime copies a preserved panel id into its tab's aria-controls, so
     the second tab would point at the first panel. */
  assert.match(message, /aria-controls/);
});

test("ids that differ, differ by case, or belong to another plugin are left alone", () => {
  assert.equal(
    refusal(":::callout{type=note #a}\nx\n:::\n\n:::callout{type=note #b}\ny\n:::"),
    undefined,
  );

  /* HTML ids are case-sensitive, so these are two ids and not one. */
  assert.equal(
    refusal(":::callout{type=note #A}\nx\n:::\n\n:::callout{type=note #a}\ny\n:::"),
    undefined,
  );

  assert.equal(refusal("::youtube{#x}\n\n::youtube{#x}\n", { ignore: ["youtube"] }), undefined);
});

test("a shape fault outranks a duplicate id, because it is the one that stops the block rendering", () => {
  const message =
    refusal(":::callout{type=note #x}\na\n:::\n\n:::callout{type=danger #x}\nb\n:::") ?? "";

  assert.match(message, /is not a callout variant/);
  assert.doesNotMatch(message, /used twice/);
});

/* ------------------------------------------------------- names and pipeline */

test("an unknown block directive is refused with a guess", () => {
  const message = refusal(":::calout{type=note}\nx\n:::");
  assert.match(message ?? "", /`calout` is not a blocks directive/);
  assert.match(message ?? "", /Did you mean `callout`\?/);
  assert.match(message ?? "", /renders as an anonymous `<div>`/);
});

test("a component that deliberately has no directive is signposted", () => {
  const message = refusal('::figure{src="/a.png"}');
  assert.match(message ?? "", /There is no `figure` directive/);
  assert.match(message ?? "", /rehypeFigure/);
});

test("`ignore` hands a name to another plugin", () => {
  const html = render("::youtube{id=abc}\n", { ignore: ["youtube"] });
  assert.doesNotMatch(html, /not a blocks directive/);
});

test("a text directive that is not ours is left alone — `:hover` is prose", () => {
  const html = render("Style it on :hover for the pointer case.\n");
  assert.ok(html.length > 0);
});

test("every message names the file, the line, and the column", () => {
  const message = refusal("Intro.\n\n:::callout{type=danger}\nx\n:::\n") ?? "";
  assert.ok(message.startsWith(`${FILE}:3:1 `), message);
});

test("the file records which components it used and what needs a runtime", () => {
  const out = process([TABS_SOURCE, "", ":::callout{type=note}", "x", ":::"].join("\n"));
  assert.deepEqual(out.data.blocks, { components: ["callout", "tabs"], runtime: ["tabs"] });

  const none = process("Just prose.\n");
  assert.deepEqual(none.data.blocks, { components: [], runtime: [] });
});

/*
  A hand-written tab set needs the behaviour exactly as much as a directive
  one does, and the README's instruction is to load it when `runtime` says
  so. Counting compiled directives alone answered `[]` for the copy-block
  form, which is DECISIONS entry 9's failure: no error anywhere, a
  served-complete document, and a page that looks intentional.
*/
const HAND_WRITTEN_TABS = [
  '<blocks-tabs data-blocks-part="tabs" label="Platform">',
  '  <section class="blocks-tabs__panel" data-blocks-part="tabs-panel">',
  '    <h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">iOS</h3>',
  "    <p>Steps for iOS.</p>",
  "  </section>",
  '  <section class="blocks-tabs__panel" data-blocks-part="tabs-panel">',
  '    <h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Android</h3>',
  "    <p>Steps for Android.</p>",
  "  </section>",
  "</blocks-tabs>",
].join("\n");

test("hand-written <blocks-tabs> markup needs the runtime, and says so", () => {
  const out = process(`${HAND_WRITTEN_TABS}\n`);
  assert.deepEqual(out.data.blocks, { components: ["tabs"], runtime: ["tabs"] });
});

test("a <blocks-tabs> copy block inside a fence opts no page in", () => {
  const out = process(["Paste this:", "", "```html", HAND_WRITTEN_TABS, "```", ""].join("\n"));
  assert.deepEqual(out.data.blocks, { components: [], runtime: [] });
});

test("a hand-written set beside a directive one is recorded once", () => {
  const out = process(`${TABS_SOURCE}\n\n${HAND_WRITTEN_TABS}\n`);
  assert.deepEqual(out.data.blocks, { components: ["tabs"], runtime: ["tabs"] });
});

test("compiling reads the tree without mutating it", () => {
  /* The lint layer runs the compilers purely for their refusals, which is
     only safe while this holds. */
  const tree = unified()
    .use(remarkParse)
    .use(remarkDirective)
    .parse(new VFile({ path: FILE, value: ":::callout{type=note}\nx\n:::" }));

  const before = JSON.stringify(tree);
  compileCallout(new VFile({ path: FILE }), tree.children[0] as never);
  assert.equal(JSON.stringify(tree), before);
});

/* ----------------------------------------------------------- doc-block drift */

test("the compiled callout matches the copy block in the component's doc", () => {
  const doc = new URL("../../../docs/components/callout.md", import.meta.url);

  let markdown: string;
  try {
    markdown = readFileSync(doc, "utf8");
  } catch {
    /* The harness copy of this package has no docs/ beside it; the check
       runs in the repository, which is where drift would happen. */
    return;
  }

  const block = /```html\n([\s\S]*?)```/.exec(markdown)?.[1] ?? "";
  assert.ok(block.includes("blocks-callout"), "found the callout copy block");

  const expected = collapse(block);
  const actual = collapse(
    render(
      [
        ":::callout{type=warning}",
        "The importer reads the first sheet of a workbook and ignores the rest.",
        ":::",
      ].join("\n"),
    ),
  );

  assert.equal(actual, expected);
});

test("the compiled outcome matches the copy block in the component's doc", () => {
  const doc = new URL("../../../docs/components/outcome.md", import.meta.url);

  let markdown: string;
  try {
    markdown = readFileSync(doc, "utf8");
  } catch {
    return;
  }

  const block = /```html\n([\s\S]*?)```/.exec(markdown)?.[1] ?? "";
  assert.ok(block.includes("blocks-outcome"), "found the outcome copy block");

  const actual = render(
    '::outcome{value="41%" label="fewer failed verifications" basis="against the 2022 baseline, over six months of live traffic"}',
  );

  assert.equal(collapse(actual), collapse(block));
});
