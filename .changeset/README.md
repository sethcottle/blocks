# Changesets

This folder is the versioning path for the published packages. `pnpm changeset`
writes one markdown file here per change; `changeset version` consumes those
files into version bumps and CHANGELOGs; `changeset publish` pushes the result
to npm. `.github/workflows/release.yml` runs both halves.

`config.json` is read with a strict `JSON.parse`, so it cannot carry comments.
Every non-obvious line in it is explained here instead. Read this before
editing it.

## Adding a changeset

Run `pnpm changeset` from the repository root, select the packages your change
affects and the bump each one takes, and write the sentence a consumer will read
in the CHANGELOG. Commit the generated file alongside the code it describes — a
changeset that lands in a later commit than its change makes the changelog
misattribute which release carried the fix.

## The release set

Four packages publish:

- `@blocks-md/core`
- `@blocks-md/rehype`
- `@blocks-md/remark`
- `@blocks-md/specimens`

Three workspace members never publish: `@blocks-md/a11y`, `@blocks-md/registry`,
and `@blocks-md/playground`.

The three are held out by `privatePackages: false`, which skips every package
whose `package.json` carries `private: true` — the same field npm itself
honours. They are deliberately **not** also listed in `ignore`. `ignore`
entries are glob-matched against the real package names, and an entry that
matches nothing is dropped silently rather than raising an error, so a private
package that was later renamed would fall out of an `ignore` list without a
word. Keying on `private: true` cannot drift that way, and it covers any private
package added later with no edit here. One source of truth, and it is the one
npm reads.

`privatePackages: false` is also the current default in `@changesets/config` 4,
so the line is a pin rather than a change. It is written out because it is the
single line that decides the release set: if that default ever flips, this
should break loudly here rather than quietly begin versioning the playground.

## Settings chosen rather than inherited

- **`access: "public"`** — matches `publishConfig.access` on all four published
  packages. The changesets default is `restricted`, and changesets passes its
  own value to npm on publish, so leaving the default would put the two in
  disagreement on the one setting that decides whether a scoped package is
  published publicly.
- **`commit: false`** — `changesets/action@v1` in `release.yml` commits the
  version bumps and opens the "Version Packages" PR. The CLI committing as well
  would duplicate that work.
- **`changelog: "@changesets/cli/changelog"`** — the plain generator.
  `@changesets/changelog-github` writes PR and author links, but it is another
  dependency and needs both an explicit `repo` string and a `GITHUB_TOKEN` at
  version time. Switching is a two-line change if the linked changelogs turn out
  to be worth it.
- **`fixed` and `linked` are both empty** — the four packages version
  independently. Nothing requires them to move together: `rehype` and `remark`
  do not depend on `core`, and `specimens` takes it only as an optional peer.

## Not yet wired up

Releasing does not run automatically. `release.yml` is still
`workflow_dispatch`-only; its header carries the remaining activation steps and
which of them are done.
