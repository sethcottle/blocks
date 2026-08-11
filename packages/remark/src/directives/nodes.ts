/*
  The three node shapes remark-directive produces, and the one name this
  package uses for all of them.

  Importing `mdast-util-directive` for types also registers its mdast
  augmentation, which is what makes `containerDirective` a legal member of a
  `root`'s children as far as TypeScript is concerned.
*/

import type { ContainerDirective, LeafDirective, TextDirective } from "mdast-util-directive";

export type BlocksDirective = ContainerDirective | LeafDirective | TextDirective;

/** Which of the three a node is, in the words the error messages use. */
export function shapeOf(node: BlocksDirective): "block" | "line" | "inline" {
  if (node.type === "containerDirective") return "block";
  if (node.type === "leafDirective") return "line";
  return "inline";
}

/** How that shape is written, for a message that has to print the fix. */
export function syntaxOf(name: string, shape: "block" | "line" | "inline"): string {
  if (shape === "block") return `:::${name}{…}\n…\n:::`;
  if (shape === "line") return `::${name}{…}`;
  return `:${name}{…}`;
}
