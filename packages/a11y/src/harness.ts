/*
  THE CHECK FORMAT, AND WHY IT IS NOT A TREE SNAPSHOT.

  The obvious harness dumps the whole accessibility tree per page and diffs it
  against a committed file. That catches everything and is worthless: any
  copy edit on a demo page rewrites the snapshot, so the snapshot gets
  regenerated without being read, and a real regression lands inside a hundred
  lines of noise nobody reviewed.

  So a check names ONE element and asserts ONLY the properties that carry a
  claim — the role a doc says it exposes, the accessible name a reader hears,
  the state that must track an interaction. Everything else about that element
  is free to change. A failure prints the claim in words, because the point of
  the failure is to be actionable by someone who has not read this file.
*/

import type { Browser, Page } from "puppeteer-core";
import { type AxNode, openPage, type PageSession } from "./session.ts";

export interface Expectation {
  /** WAI-ARIA role as the engine computed it. */
  role?: string;
  /** The accessible name (accname). A RegExp when only part of it is the claim. */
  name?: string | RegExp;
  /** The accessible description — usually aria-describedby. */
  description?: string | RegExp;
  /**
   * Computed AX properties: `expanded`, `pressed`, `disabled`, `level`…
   *
   * `null` asserts the property is ABSENT, which is not the same as false and
   * is the only correct assertion for several of them. Chrome reports
   * `disabled="true"` on a disabled control and reports NO disabled property
   * at all on an enabled one — so a re-enabled button checked against
   * `disabled: false` fails while being perfectly correct.
   */
  props?: Record<string, string | number | boolean | null>;
  /**
   * `true` asserts the element is genuinely unreachable by assistive
   * technology — aria-hidden, not rendered, or inside such a subtree.
   *
   * This is NOT "the engine ignored it". Chrome marks ordinary containers,
   * including a plain `<p>`, as ignored with the reason "uninteresting", which
   * only means it minted no separate object; the text still reaches a screen
   * reader through StaticText children. The first version of this harness
   * conflated the two and reported correct markup as unreachable.
   */
  hiddenFromAt?: boolean;
}

export interface Check {
  /** Playground path, e.g. "/tabs/". */
  page: string;
  /** The claim, in words. Printed verbatim when it fails. */
  claim: string;
  /** CSS selector for the element under test. */
  select: string;
  /** Which match, when the demo page has several. */
  nth?: number;
  /** Drive the component into the state the claim is about. */
  before?: (page: Page) => Promise<void>;
  /** Tree assertions. Omit when the claim is purely about markup. */
  expect?: Expectation;
  /**
   * DOM ATTRIBUTE assertions — deliberately a separate channel from `expect`,
   * and weaker.
   *
   * `aria-current` is the reason this exists. Chrome computes it and screen
   * readers announce it, but NO CDP call serialises it: not queryAXTree, not
   * getPartialAXTree, not getFullAXTree. Verified against a control page — an
   * `<a aria-current="page">` comes back with `focusable` and `url` and
   * nothing else, while `aria-pressed` on a button beside it comes back fine.
   * The tree channel is structurally blind to it.
   *
   * `aria-valuetext` is the second, and it arrived by regression rather than
   * by design: Chrome 152 moved it out of the one AXNodeData attribute the
   * protocol serialises as `valuetext`, so a slider whose valuetext is
   * perfect now reads back as a bare number (the full account is on the
   * before/after checks in checks.ts). A protocol that once carried a
   * property can stop carrying it, and when it does the claim moves here
   * rather than being deleted.
   *
   * Asserting the attribute is NOT the same claim as asserting the tree: it
   * says the markup is right, not that the engine exposed it. Every check
   * leaning on this says so in its `claim` text, because a reader of a green
   * run deserves to know which of the two it proved.
   *
   * `null` asserts the attribute is absent.
   */
  attrs?: Record<string, string | null>;
  /**
   * How many elements must match `select`. This is how "one row and only one
   * row" claims get tested — the failure those claims exist to prevent is
   * TWO, and no single-element assertion can see it.
   */
  count?: number;
}

export interface Result {
  check: Check;
  ok: boolean;
  /** Why it failed, one line per wrong property. Empty when ok. */
  problems: string[];
  actual: AxNode | null;
}

function compare(expect: Expectation, actual: AxNode): string[] {
  const problems: string[] = [];
  const match = (want: string | RegExp, got: string) =>
    typeof want === "string" ? want === got : want.test(got);

  if (expect.hiddenFromAt === true && !actual.hiddenFromAt) {
    problems.push(
      `should be hidden from assistive technology, but the engine exposes it as ${actual.role || "(no role)"}` +
        (actual.ignored
          ? ` (ignored only as ${actual.ignoredReasons.join(", ")}, which still exposes its text)`
          : ""),
    );
    return problems;
  }
  if (expect.hiddenFromAt === false && actual.hiddenFromAt) {
    problems.push(`unreachable by assistive technology — ${actual.ignoredReasons.join(", ")}`);
    return problems;
  }
  if (actual.hiddenFromAt && expect.hiddenFromAt === undefined) {
    problems.push(
      `unreachable by assistive technology (${actual.ignoredReasons.join(", ")}) — every other assertion here is moot`,
    );
    return problems;
  }
  if (expect.role !== undefined && expect.role !== actual.role) {
    problems.push(
      `role: expected ${JSON.stringify(expect.role)}, computed ${JSON.stringify(actual.role)}`,
    );
  }
  if (expect.name !== undefined && !match(expect.name, actual.name)) {
    problems.push(
      `accessible name: expected ${expect.name}, computed ${JSON.stringify(actual.name)}`,
    );
  }
  if (expect.description !== undefined && !match(expect.description, actual.description)) {
    problems.push(
      `accessible description: expected ${expect.description}, computed ${JSON.stringify(actual.description)}`,
    );
  }
  for (const [key, want] of Object.entries(expect.props ?? {})) {
    const got = actual.props[key];
    if (want === null) {
      if (got !== undefined) {
        problems.push(
          `property ${key}: expected the engine to compute none, got ${JSON.stringify(got)}`,
        );
      }
    } else if (got === undefined) {
      problems.push(`property ${key}: expected ${want}, but the engine computed no ${key} at all`);
    } else if (String(want) !== got) {
      problems.push(
        `property ${key}: expected ${JSON.stringify(String(want))}, computed ${JSON.stringify(got)}`,
      );
    }
  }
  return problems;
}

/**
 * Run every check, grouping by page so each demo page is loaded once. Checks
 * with a `before` step get their own fresh load — a component driven into a
 * state must not leak that state into the next claim about its rest state.
 */
export async function runChecks(
  browser: Browser,
  baseUrl: string,
  checks: Check[],
): Promise<Result[]> {
  const results: Result[] = [];
  const byPage = new Map<string, Check[]>();
  for (const c of checks) byPage.set(c.page, [...(byPage.get(c.page) ?? []), c]);

  for (const [path, pageChecks] of byPage) {
    const stateless = pageChecks.filter((c) => !c.before);
    const stateful = pageChecks.filter((c) => c.before);

    if (stateless.length > 0) {
      const session = await openPage(browser, baseUrl + path);
      for (const check of stateless) results.push(await run(session, check));
      await session.page.close();
    }
    for (const check of stateful) {
      const session = await openPage(browser, baseUrl + path);
      results.push(await run(session, check));
      await session.page.close();
    }
  }
  return results;
}

async function run(session: PageSession, check: Check): Promise<Result> {
  try {
    if (check.before) await check.before(session.page);
    const problems: string[] = [];

    if (check.count !== undefined) {
      const n = await session.page.$$eval(check.select, (els) => els.length).catch(() => 0);
      if (n !== check.count) {
        problems.push(
          `expected ${check.count} element(s) matching ${JSON.stringify(check.select)}, found ${n}`,
        );
      }
      /* A count claim is complete on its own — there is no nth element to
         read a tree for when the claim is about how many there are. */
      if (!check.expect && !check.attrs)
        return { check, ok: problems.length === 0, problems, actual: null };
    }

    if (check.attrs) {
      const got = await session.page.$$eval(
        check.select,
        (els, i, keys) => {
          const el = els[i as number];
          if (!el) return null;
          return Object.fromEntries((keys as string[]).map((k) => [k, el.getAttribute(k)]));
        },
        check.nth ?? 0,
        Object.keys(check.attrs),
      );
      if (got === null) {
        problems.push(`nothing in the DOM matches ${JSON.stringify(check.select)}`);
      } else {
        for (const [key, want] of Object.entries(check.attrs)) {
          const value = (got as Record<string, string | null>)[key] ?? null;
          if (value !== want) {
            problems.push(
              want === null
                ? `attribute ${key}: expected it to be absent, found ${JSON.stringify(value)}`
                : `attribute ${key}: expected ${JSON.stringify(want)}, found ${value === null ? "no such attribute" : JSON.stringify(value)}`,
            );
          }
        }
      }
    }

    if (!check.expect) return { check, ok: problems.length === 0, problems, actual: null };

    const actual = await session.ax(check.select, check.nth ?? 0);
    if (!actual) {
      problems.push(`nothing in the DOM matches ${JSON.stringify(check.select)}`);
      return { check, ok: false, actual: null, problems };
    }
    problems.push(...compare(check.expect, actual));
    return { check, ok: problems.length === 0, problems, actual };
  } catch (error) {
    return {
      check,
      ok: false,
      actual: null,
      problems: [`check threw: ${(error as Error).message}`],
    };
  }
}
