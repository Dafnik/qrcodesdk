# Testing

## Required proof

| Change                          | Proof                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------ |
| Bug fix                         | A test that fails without the fix                                              |
| Encoding, styling, or rendering | Scan tests with an independent decoder (`test:roundtrips`), not only snapshots |
| A new symbol type               | A module-by-module comparison with an outside encoder, as rMQR has with zint   |
| Adapter, export, or manifest    | The installed-package test, which uses packed tarballs in a clean app          |
| React Native rendering          | The simulator tests on iOS and Android                                         |
| Size or speed                   | Before and after numbers for both, from the same machine                       |

`pnpm turbo run check` covers formatting, spelling, terminology, linting, types, builds, and regular
tests. The other proofs run separately. [DEVELOPMENT.md](../DEVELOPMENT.md#testing) has the commands.
If you cannot run one, say so.

## Snapshots

Snapshots show that output changed, not whether it is right. When one changes:

1. Explain why it should.
2. Check that the new output scans.
3. Only then update it, and say so in the PR.

Never update snapshots just to make a test pass.

## Independent checks

Tests that compare Core with itself miss shared mistakes. Encoding tests decode with ZXing or compare
with another encoder. The scripts that generate the rMQR reference symbols and the Kanji table never call
the SDK encoder.

## Size and speed

Size and speed are measured together. Saving bytes by making code slower, or time by making it
bigger, is a trade that only the maintainer can accept.

```sh
pnpm turbo run report:size --filter=@repo/perf
pnpm turbo run report:speed --filter=@repo/perf -- --against=main
```

- Run the speed report on an idle machine. Timings from different machines cannot be compared.
- Report regressions in any scenario, not only the one you improved.
- Size reports on PRs inform. They do not fail the build.
