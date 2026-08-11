import assert from "node:assert/strict";
import { test } from "node:test";

import { BLOCKS_RULE_IDS } from "../src/lint/index.ts";
import { guard, lint } from "./helpers.ts";

/** Every message a rule filed, without the ones other rules filed. */
function only(messages: string[], ruleId: string): string[] {
  return messages.filter((message) => message.startsWith(`${ruleId}@`));
}

test("the rule set is the nine documented ids", () => {
  assert.deepEqual(BLOCKS_RULE_IDS, [
    "footnote-ids",
    "footnote-duplicates",
    "footnote-orphans",
    "footnote-markup",
    "no-bare-image",
    "table-caption",
    "callout-channels",
    "tabs-structure",
    "directive-shape",
  ]);
});

/* ---------------------------------------------------------------- footnotes */

test("footnote-ids passes a paired note and refuses whitespace in an id", () => {
  assert.deepEqual(only(lint("Text.[^1]\n\n[^1]: The note.\n"), "footnote-ids"), []);

  const messages = only(lint("Text.[^my note]\n\n[^my note]: The note.\n"), "footnote-ids");
  assert.equal(messages.length, 2);
  assert.match(messages[0] ?? "", /is not a footnote id/);
  assert.match(messages[0] ?? "", /\[\^my-note\]/);
});

test("footnote-duplicates refuses the second definition and names the first line", () => {
  assert.deepEqual(only(lint("A.[^a]\n\n[^a]: One.\n"), "footnote-duplicates"), []);

  const messages = only(lint("A.[^a]\n\n[^a]: One.\n\n[^a]: Two.\n"), "footnote-duplicates");
  assert.equal(messages.length, 1);
  assert.match(messages[0] ?? "", /defined twice — first on line 3, again here/);
  assert.match(messages[0] ?? "", /@5:1/);
});

test("footnote-orphans catches both directions", () => {
  assert.deepEqual(only(lint("A.[^a]\n\n[^a]: One.\n"), "footnote-orphans"), []);

  const reference = only(lint("A.[^a]\n"), "footnote-orphans");
  assert.equal(reference.length, 1);
  assert.match(reference[0] ?? "", /has no definition/);
  assert.match(reference[0] ?? "", /renders as the literal characters/);

  const definition = only(lint("Prose.\n\n[^a]: One.\n"), "footnote-orphans");
  assert.equal(definition.length, 1);
  assert.match(definition[0] ?? "", /defined but never referenced/);
});

test("footnote ids are matched case-insensitively, as both pipelines resolve them", () => {
  assert.deepEqual(only(lint("A.[^Note]\n\n[^note]: One.\n"), "footnote-orphans"), []);
});

test("a footnote inside a code fence is an example, not a footnote", () => {
  const markdown = ["Prose.", "", "```md", "A.[^1]", "```", "", "And `[^2]` inline.", ""].join(
    "\n",
  );
  assert.deepEqual(only(lint(markdown), "footnote-orphans"), []);
  assert.deepEqual(only(lint(markdown), "footnote-ids"), []);
});

test("footnote-markup refuses hand-written pipeline markup", () => {
  assert.deepEqual(only(lint("A.[^a]\n\n[^a]: One.\n"), "footnote-markup"), []);

  const messages = only(
    lint('<sup><a href="#fn-1" data-footnote-ref>1</a></sup>\n'),
    "footnote-markup",
  );
  assert.equal(messages.length, 1);
  assert.match(messages[0] ?? "", /`data-footnote-ref` is written by hand/);
  assert.match(messages[0] ?? "", /sends the back link to the wrong reference/);
});

/* --------------------------------------------------------------- bare image */

const GOOD_IMG =
  '<figure class="blocks-figure" data-blocks-part="figure"><img class="blocks-figure__media" src="/a.png" alt="A chart." width="1600" height="900" loading="lazy" decoding="async"></figure>';

test("no-bare-image refuses markdown image syntax and prints the block to write", () => {
  const messages = only(lint("![A chart.](/a.png)\n"), "no-bare-image");
  assert.equal(messages.length, 1);
  assert.match(messages[0] ?? "", /cannot carry width and height/);
  assert.match(messages[0] ?? "", /<figure class="blocks-figure"/);
  assert.match(messages[0] ?? "", /src="\/a\.png"/);
  assert.match(messages[0] ?? "", /alt="A chart\."/);
  assert.match(
    messages[0] ?? "",
    /<Figure src="\/a\.png" alt="A chart\." width=\{0\} height=\{0\} \/>/,
  );
  assert.match(messages[0] ?? "", /rehypeFigure/);
});

test("no-bare-image passes the served figure it asked for", () => {
  assert.deepEqual(only(lint(`${GOOD_IMG}\n`), "no-bare-image"), []);
});

test("no-bare-image reads a hand-written img the way the component reads its props", () => {
  const noWidth = only(
    lint('<img src="/a.png" alt="A." height="900" loading="lazy">\n'),
    "no-bare-image",
  );
  assert.match(noWidth[0] ?? "", /has no width attribute/);

  const zero = only(
    lint('<img src="/a.png" alt="A." width="0" height="900" loading="lazy">\n'),
    "no-bare-image",
  );
  assert.match(zero[0] ?? "", /width="0", which is not a positive whole number/);

  const noAlt = only(
    lint('<img src="/a.png" width="1" height="1" loading="lazy">\n'),
    "no-bare-image",
  );
  assert.match(noAlt[0] ?? "", /announces its filename/);

  const bareEmpty = only(
    lint('<img src="/a.png" alt="" width="1" height="1" loading="lazy">\n'),
    "no-bare-image",
  );
  assert.match(bareEmpty[0] ?? "", /indistinguishable from a forgotten alt attribute/);

  const decorative = only(
    lint('<img src="/a.png" alt="" role="presentation" width="1" height="1" loading="lazy">\n'),
    "no-bare-image",
  );
  assert.deepEqual(decorative, []);

  const noLoading = only(
    lint('<img src="/a.png" alt="A." width="1" height="1">\n'),
    "no-bare-image",
  );
  assert.match(noLoading[0] ?? "", /has no loading decision/);
});

test("an image inside a code fence is an example", () => {
  assert.deepEqual(only(lint("```md\n![a](/a.png)\n```\n"), "no-bare-image"), []);
});

/* ------------------------------------------------------------ table caption */

test("table-caption refuses a markdown table, once, and prints the served form", () => {
  const messages = only(lint("| a | b |\n| - | - |\n| 1 | 2 |\n"), "table-caption");
  assert.equal(messages.length, 1, messages.join("\n"));
  assert.match(messages[0] ?? "", /its syntax cannot carry one/);
  assert.match(messages[0] ?? "", /blocks-prose-table/);
  assert.match(messages[0] ?? "", /<ProseTable caption="…">/);
});

test("table-caption passes a captioned table and refuses an uncaptioned one", () => {
  const captioned =
    '<table class="blocks-prose-table__table"><caption id="t1-caption">What this shows</caption><tr><td>1</td></tr></table>';
  assert.deepEqual(only(lint(`${captioned}\n`), "table-caption"), []);

  const bare = only(lint("<table><tr><td>1</td></tr></table>\n"), "table-caption");
  assert.equal(bare.length, 1);
  assert.match(bare[0] ?? "", /has no `<caption>`/);

  const blank = only(
    lint("<table><caption>  </caption><tr><td>1</td></tr></table>\n"),
    "table-caption",
  );
  assert.match(blank[0] ?? "", /`<caption>` is empty/);
});

test("a table in a code fence is documentation", () => {
  assert.deepEqual(only(lint("```md\n| a | b |\n| - | - |\n```\n"), "table-caption"), []);
});

/* -------------------------------------------------------- callout channels */

const CALLOUT_MARKUP =
  '<div class="blocks-callout blocks-callout--warning" data-blocks-part="callout">\n' +
  '<p class="blocks-callout__label" data-blocks-part="callout-label"><svg class="blocks-callout__mark" data-blocks-part="callout-mark" viewBox="0 0 256 256" aria-hidden="true"><path d="M0,0"></path></svg> Warning</p>\n' +
  '<div class="blocks-callout__body" data-blocks-part="callout-body"><p>Body.</p></div>\n' +
  "</div>";

test("callout-channels passes the whole copy block", () => {
  assert.deepEqual(only(lint(`${CALLOUT_MARKUP}\n`), "callout-channels"), []);
});

test("callout-channels refuses a callout with its drawing trimmed off", () => {
  const trimmed = CALLOUT_MARKUP.replace(/<svg[\s\S]*?<\/svg>/, "");
  const messages = only(lint(`${trimmed}\n`), "callout-channels");
  assert.equal(messages.length, 1);
  assert.match(messages[0] ?? "", /1 callout and only 0 of them carry its icon/);
});

test("callout-channels refuses a callout that names no variant", () => {
  const unnamed = CALLOUT_MARKUP.replace(
    "blocks-callout blocks-callout--warning",
    "blocks-callout",
  );
  const messages = only(lint(`${unnamed}\n`), "callout-channels");
  assert.match(messages[0] ?? "", /does not say which kind of callout this is/);
  assert.match(messages[0] ?? "", /blocks-callout--note/);
});

test("callout-channels reports a directive fault in the compiler's own words", () => {
  const messages = only(lint(":::callout{type=danger}\nx\n:::\n"), "callout-channels");
  assert.equal(messages.length, 1);
  assert.match(messages[0] ?? "", /`type=danger` is not a callout variant/);
  assert.match(messages[0] ?? "", /@1:1/);
});

test("a callout copy block quoted in a fence does not trip the rule", () => {
  assert.deepEqual(only(lint(`\`\`\`html\n${CALLOUT_MARKUP}\n\`\`\`\n`), "callout-channels"), []);
});

/* --------------------------------------------------------- tabs structure */

const TABS_MARKUP = [
  '<blocks-tabs data-blocks-part="tabs" label="Platform">',
  '<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">',
  '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">iOS</h3>',
  "<p>Steps.</p>",
  "</section>",
  '<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">',
  '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Android</h3>',
  "<p>Steps.</p>",
  "</section>",
  "</blocks-tabs>",
].join("\n");

test("tabs-structure passes the hand-written copy block", () => {
  assert.deepEqual(only(lint(`${TABS_MARKUP}\n`), "tabs-structure"), []);
});

test("tabs-structure refuses an unnamed set, a lone panel, and a headless panel", () => {
  const unnamed = only(lint(`${TABS_MARKUP.replace(' label="Platform"', "")}\n`), "tabs-structure");
  assert.match(unnamed[0] ?? "", /has no label/);

  const lone = TABS_MARKUP.split("\n").slice(0, 5).concat("</blocks-tabs>").join("\n");
  assert.match(only(lint(`${lone}\n`), "tabs-structure")[0] ?? "", /a single panel/);

  const headless = TABS_MARKUP.replace(
    '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Android</h3>\n',
    "",
  );
  const message = only(lint(`${headless}\n`), "tabs-structure")[0] ?? "";
  assert.match(message, /2 panels and only 1 of them open with a heading/);
  assert.match(message, /The heading is the tab's name/);
});

test("tabs-structure refuses a hand-written nested set", () => {
  const nested = TABS_MARKUP.replace("<p>Steps.</p>", TABS_MARKUP);
  assert.match(
    only(lint(`${nested}\n`), "tabs-structure")[0] ?? "",
    /nested inside another tab set/,
  );
});

test("tabs-structure reports directive faults, including a panel with no set", () => {
  const orphan = only(lint(':::tab{label="A"}\nx\n:::\n'), "tabs-structure");
  assert.match(orphan[0] ?? "", /not inside a tab set/);
  assert.match(orphan[0] ?? "", /more colons than its panels/);

  const one = only(
    lint(['::::tabs{label="P"}', ':::tab{label="A"}', "x", ":::", "::::"].join("\n")),
    "tabs-structure",
  );
  assert.match(one[0] ?? "", /a single panel/);
});

test("tabs-structure refuses a directive set nested inside a panel", () => {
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

  assert.match(only(lint(nested), "tabs-structure")[0] ?? "", /nested inside another tab set/);
});

/* -------------------------------------------------------- directive shape */

test("directive-shape reports what the compiler would have thrown", () => {
  assert.deepEqual(only(lint(':::disclosure{summary="x"}\ny\n:::\n'), "directive-shape"), []);

  assert.match(
    only(lint(':::disclosure{summary=""}\ny\n:::\n'), "directive-shape")[0] ?? "",
    /`summary` on `disclosure` is empty/,
  );
  assert.match(
    only(lint('::outcome{value="41%" label="fewer"}\n'), "directive-shape")[0] ?? "",
    /needs a `basis`/,
  );
  assert.match(
    only(lint(':::pull-quote{role="Lead"}\nx\n:::\n'), "directive-shape")[0] ?? "",
    /`role` was given with no `who`/,
  );
  assert.match(
    only(lint(":::calout{type=note}\nx\n:::\n"), "directive-shape")[0] ?? "",
    /Did you mean `callout`\?/,
  );
  assert.match(
    only(lint("Text.\n\n:::\n"), "directive-shape")[0] ?? "",
    /directive fence with nothing to close/,
  );
});

test("directive-shape leaves callout and tabs to their own rules", () => {
  assert.deepEqual(only(lint(":::callout{type=danger}\nx\n:::\n"), "directive-shape"), []);
  assert.deepEqual(only(lint(':::tab{label="A"}\nx\n:::\n'), "directive-shape"), []);

  /* The hand-over is to the shape those rules read. A kit name written in
     any OTHER shape belongs to nobody but this rule — see below. */
  assert.notDeepEqual(only(lint("::callout{type=note}\n"), "directive-shape"), []);
});

/*
  A kit directive in the wrong shape used to reach neither channel: the
  named rules inspect container directives only, and directive-shape handed
  the three names over unconditionally. So `remarkBlocks` threw and
  `remarkBlocksLint` — in its default BUILD-GUARD mode — passed the same
  bytes, which then render as the anonymous `<div>` this package exists to
  refuse. One case per shape, on the guard rather than on `lint`, because the
  build guard is the half that was quietly wrong.
*/
const MISSHAPEN: { source: string; fault: RegExp }[] = [
  { source: "::callout{type=note}\n", fault: /`callout` is a block directive/ },
  { source: "A :callout{type=note} b.\n", fault: /`callout` is a block directive/ },
  { source: "::tabs{label=x}\n", fault: /`tabs` is a block directive/ },
  { source: "::tab{label=x}\n", fault: /not inside a tab set/ },
  { source: ":tab{label=x}\n", fault: /not inside a tab set/ },
];

for (const { source, fault } of MISSHAPEN) {
  test(`directive-shape catches ${JSON.stringify(source.trim())}, in the compiler's words`, () => {
    const messages = only(lint(source), "directive-shape");
    assert.equal(messages.length, 1, JSON.stringify(messages));
    assert.match(messages[0] ?? "", fault);

    /* The build guard has to refuse it too — that is the whole point. */
    assert.match(guard(source) ?? "", fault);
  });
}

test("a mis-shaped kit name inside a set is still tabs-structure's, reported once", () => {
  const messages = lint('::::tabs{label="P"}\n::tab{label=a}\n::::\n');

  assert.equal(messages.length, 1, JSON.stringify(messages));
  assert.match(messages[0] ?? "", /^tabs-structure@/);
  assert.match(messages[0] ?? "", /has to be a `:::tab`/);
});

test("`:hover` in prose is still prose", () => {
  assert.deepEqual(lint("Style it on :hover, and mind the `:focus-visible` case.\n"), []);
});

test("directive-shape reports every duplicate id, after the per-node faults", () => {
  const messages = only(
    lint(
      [
        ":::callout{type=note #a}",
        "one",
        ":::",
        "",
        ":::callout{type=warning #a}",
        "two",
        ":::",
        "",
        ':::disclosure{summary="S" #a}',
        "three",
        ":::",
      ].join("\n"),
    ),
    "directive-shape",
  );

  assert.equal(messages.length, 2, JSON.stringify(messages));
  assert.match(messages[0] ?? "", /@5:1 `#a` is used twice — first on line 1, again here/);
  assert.match(messages[1] ?? "", /@9:1 `#a` is used twice — first on line 1, again here/);
});

test("directive-shape honours `ignore`", () => {
  assert.deepEqual(
    only(lint("::youtube{id=abc}\n", { ignore: ["youtube"] }), "directive-shape"),
    [],
  );
});

/* ----------------------------------------------------------- the two modes */

test("the default mode is a build guard: it throws, naming file, line, and fix", () => {
  const message = guard("Intro.\n\n![a](/a.png)\n");
  assert.ok(message);
  assert.ok(message.startsWith("src/content/posts/example.md:3:1 "), message);
  assert.match(message, /cannot carry width and height/);
});

test("a clean document passes the build guard", () => {
  assert.equal(
    guard([`${GOOD_IMG}`, "", ":::callout{type=note}", "Fine.", ":::"].join("\n")),
    undefined,
  );
});

test("warn mode files everything and throws nothing", () => {
  const messages = lint("![a](/a.png)\n\n| a | b |\n| - | - |\n");
  assert.ok(messages.length >= 2);
  assert.ok(messages.some((message) => message.startsWith("no-bare-image@")));
  assert.ok(messages.some((message) => message.startsWith("table-caption@")));
});

test("a rule can be turned off, which is how a rehypeFigure pipeline runs", () => {
  assert.equal(guard("![a](/a.png)\n", { rules: { "no-bare-image": "off" } }), undefined);
  assert.deepEqual(
    only(lint("![a](/a.png)\n", { rules: { "no-bare-image": false } }), "no-bare-image"),
    [],
  );
});

test("a rule can be softened to a warning while the rest still stop the build", () => {
  const softened = guard("![a](/a.png)\n", { rules: { "no-bare-image": "warn" } });
  assert.equal(softened, undefined);

  const still = guard("![a](/a.png)\n\n| a | b |\n| - | - |\n", {
    rules: { "no-bare-image": "warn" },
  });
  assert.match(still ?? "", /cannot carry one/);
});

test("every message carries a rule id and this package's source", () => {
  for (const message of lint("![a](/a.png)\n")) {
    assert.match(message, /^no-bare-image@\d+:\d+ /);
  }
});
