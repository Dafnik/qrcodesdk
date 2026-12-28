# Working on QRCodeSDK

## What this project is

One modern, simple, framework-agnostic QR code library that does it all: every QR symbol type, every
common output format, and full styling, through one typed API. No other library in the ecosystem
offers that. Every change should bring the project closer to it.

Read [product scope](./specs/product.md) before your first change. It takes two minutes and explains
what the project will and will not do.

## Priorities

When goals conflict, the higher one wins:

1. Correct, scannable output
2. A simple, consistent API
3. Bundle size
4. No third-party runtime dependencies
5. Speed

Backwards compatibility does not matter until `1.0`. You can make breaking changes.

**Do not trade size for speed, or speed for size.** Making code slower to save bytes, or bigger to
save microseconds, is not an improvement. Measure both, and if one gets worse, show both numbers and
ask. See [performance claims](./specs/testing.md#size-and-speed).

## Read before you change

| You are changing                                            | Read                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Package boundaries, exports, dependencies, errors           | [Architecture](./specs/architecture.md)                                                                   |
| Payloads, modes, symbols, the builder, validation           | [Generation](./specs/generation.md)                                                                       |
| Colors, shapes, finder and alignment styles, center images  | [Styling](./specs/styling.md)                                                                             |
| Renderers, image encoders, accessibility                    | [Output](./specs/output.md)                                                                               |
| Angular, React, React Native, Solid, Svelte, or Vue package | [Framework adapters](./specs/framework-adapters.md) and [installation](./specs/framework-installation.md) |
| The `qrc` command                                           | [CLI](./specs/cli.md)                                                                                     |
| Tests, snapshots, performance                               | [Testing](./specs/testing.md)                                                                             |
| Docs pages, READMEs, specs, decision records                | [Documentation](./specs/documentation.md)                                                                 |
| Versions, dependency ranges, releases                       | [Independent releases](./specs/independent-releases.md)                                                   |

[CONTEXT.md](./CONTEXT.md) defines the project's terms. [docs/adr](./docs/adr) explains why the
surprising decisions were made. [DEVELOPMENT.md](./DEVELOPMENT.md) covers commands and tooling.

Specs describe the target. [Known gaps](./specs/README.md#known-gaps) lists where the code is not
there yet. If the code and a spec disagree and the gap is not listed, stop and report it. If you
change something a spec describes, update the spec in the same PR.

## Ask first

Do not do any of these unless the user asked for it or agreed:

- Add a runtime dependency
- Add a public export or entry point
- Change a default
- Drop a supported framework or runtime version
- Update snapshots to make a failing test pass
- Make code slower to make it smaller, or bigger to make it faster

Never create changesets, merge, push release tags, or commit to `main`. Those are the work of a
human. You may commit to a branch. Push or open a PR only when asked.

## Common mistakes

- **Duplicating a helper.** Search `packages/core/src` and the package you are in before writing one.
- **Checking what the types already guarantee.** See [validation](./specs/generation.md#validation).
- **Writing long docs.** Cut anything the reader does not need to act.
- **Optimizing one number.** See [Priorities](#priorities).

## Conventions

- Run all tasks through Turbo from the workspace root, so dependencies build in the right order:

  ```sh
  pnpm turbo run check
  pnpm turbo run test --filter=@qrcodesdk/core
  ```

- Types and utilities that are exported only for another `@qrcodesdk` package, and are not part of a
  public signature, start with `ɵ`.
- A dependency used by one package goes in that package only. The catalog is for dependencies that
  several packages share.

## Done means

- `pnpm turbo run check` passes.
- The change has the [proof its type requires](./specs/testing.md#required-proof).
- The docs page and spec for changed behavior are updated.
- You said which checks you ran and which you could not run. Never imply that a check passed.

PR descriptions state the cause, the change, and the tests that ran. Credit the model that did the
work.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
