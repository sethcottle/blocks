/*
  ONE PAGE, ONE CDP SESSION, AND WHY THE OBVIOUS ROUTE DOES NOT WORK.

  The natural code is `page.$$(selector)` for the element and
  `Accessibility.queryAXTree({ objectId })` for its node. It fails with
  "Could not find object with given id", and the reason is worth recording so
  nobody rediscovers it: a CDP remote object id is scoped to the SESSION that
  minted it. Puppeteer's element handles live in the session puppeteer opened
  for the page; `page.createCDPSession()` opens a second one, and ids do not
  cross between them.

  So the selector is resolved inside the same session, through the DOM domain,
  and the node id handed straight to the accessibility domain. The document
  root is re-fetched per query because node ids are invalidated by DOM
  mutation — and every component here mutates the DOM on enhancement, which is
  precisely what we are here to inspect.

  Puppeteer's own `page.accessibility.snapshot()` sidesteps all of this and is
  the wrong tool anyway: it normalises the tree into a fixed set of fields,
  which drops the arbitrary computed properties (`describedby` chains, roles a
  component sets itself) that this kit's claims are actually about.
*/

import type { Browser, CDPSession, Page } from "puppeteer-core";

/** An accessibility node as the engine computed it. */
export interface AxNode {
  role: string;
  name: string;
  description: string;
  /** Every computed property, keyed by name: `expanded`, `selected`, `level`… */
  props: Record<string, string>;
  /** The engine put this element in the DOM but NOT in the accessibility tree. */
  ignored: boolean;
}

export interface PageSession {
  page: Page;
  /**
   * The computed node for the nth element matching `selector`.
   *
   * `null` means nothing in the DOM matched — always a defect in a check.
   * A node with `ignored: true` means the element exists but the engine kept
   * it out of the tree, which is sometimes correct (decoration) and sometimes
   * the bug. Conflating the two would hide one of them, so they stay distinct.
   */
  ax(selector: string, nth?: number): Promise<AxNode | null>;
  close(): Promise<void>;
}

export async function openPage(browser: Browser, url: string): Promise<PageSession> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(url, { waitUntil: "networkidle0" });

  /*
    Every behaviour in this kit gates its enhancement on data-blocks-ready
    (conventions §1). Reading the tree before that lands would silently test
    the SERVED html and report it as the enhanced component. The catch is
    deliberate: a page with no behaviour at all never sets the flag, and the
    served tree is the right thing to read there.
  */
  await page
    .waitForFunction(() => document.documentElement.hasAttribute("data-blocks-ready"), { timeout: 5000 })
    .catch(() => {});

  const cdp = await page.createCDPSession();
  await cdp.send("DOM.enable");
  await cdp.send("Accessibility.enable");

  return {
    page,
    ax: (selector, nth = 0) => queryAx(cdp, selector, nth),
    close: () => page.close(),
  };
}

export async function queryAx(cdp: CDPSession, selector: string, nth = 0): Promise<AxNode | null> {
  const { root } = (await cdp.send("DOM.getDocument", { depth: -1 })) as { root: { nodeId: number } };
  const { nodeIds } = (await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector })) as {
    nodeIds: number[];
  };
  const nodeId = nodeIds[nth];
  if (nodeId === undefined) return null;
  return await axFor(cdp, nodeId);
}

/** Every match for a selector, in document order — for dumps and for coverage counts. */
export async function queryAll(cdp: CDPSession, selector: string): Promise<number[]> {
  const { root } = (await cdp.send("DOM.getDocument", { depth: -1 })) as { root: { nodeId: number } };
  const { nodeIds } = (await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector })) as {
    nodeIds: number[];
  };
  return nodeIds;
}

export async function axFor(cdp: CDPSession, nodeId: number): Promise<AxNode> {
  const { nodes } = (await cdp.send("Accessibility.queryAXTree", { nodeId })) as { nodes: RawAxNode[] };
  /* queryAXTree returns the element and its accessible descendants; the first
     entry is the element itself, including when it is ignored. */
  const self = nodes[0];
  if (!self) return { role: "", name: "", description: "", props: {}, ignored: true };

  const props: Record<string, string> = {};
  for (const p of self.properties ?? []) props[p.name] = String(p.value?.value ?? "");

  return {
    role: String(self.role?.value ?? ""),
    name: String(self.name?.value ?? ""),
    description: String(self.description?.value ?? ""),
    props,
    ignored: self.ignored === true,
  };
}

export interface RawAxNode {
  ignored?: boolean;
  role?: { value?: unknown };
  name?: { value?: unknown };
  description?: { value?: unknown };
  properties?: { name: string; value?: { value?: unknown } }[];
}
