# Installed-package tests

The browser and framework smoke tests install the tarballs produced by the build job.
They use real browsers to check SVG, Canvas and Image output. The framework tests also
build a consumer application, check its framework version and reject browser console errors.

CI uses `dafnik/setup-node-pnpm` to install the workspace dependencies. Playwright and Turbo
come from the workspace. Each consumer installs its dependencies in a temporary directory,
independently of the workspace.

Each framework/version pair in `fixtures/` has exact dependency versions and an npm lockfile.
The fixture directories, named `<framework>-<version>`, define the supported versions. Add or
remove a directory to change them. CI generates its test matrix from these directories.
The runner copies the shared template and existing smoke component into a temporary consumer,
runs `npm ci`, then installs the current local tarballs.
Every consumer installs only the adapter tarball as a direct dependency. The runner saves it in the
manifest, where Solid's Vite plugin finds packages to compile for SSR. npm `overrides` supply
the Core and Browser tarballs, nested inside the adapter, so the build fails if the application
imports either one. The consumers also check that the adapter's `QRCodeError` matches an error that
one of its components throws.
The tarballs are intentionally absent from the fixture lock files because their contents and
versions change with the library under test. No application generator runs during CI.

The TypeScript consumers also type-check the published declarations. The Vue consumers check
`packages/vue/runtime/component-types.*` with `vue-tsc`. Those files include invalid uses, so the
build also fails if a component type falls back to `any`.

Renovate leaves these compatibility fixtures unchanged so that updates cannot move a test
to a different framework version. Update their dependencies deliberately, then regenerate
the lock files from the workspace root:

```sh
pnpm turbo run update:runtime-fixtures --filter=@qrcodesdk/browser
```

Build and pack the libraries, then run a consumer test:

```sh
QRCODESDK_PACKAGES=/tmp/qrcodesdk-runtime-packages pnpm turbo run pack:runtime
QRCODESDK_PACKAGES=/tmp/qrcodesdk-runtime-packages \
QRCODESDK_FRAMEWORK=vue QRCODESDK_FRAMEWORK_VERSION=3.3 \
pnpm turbo run test:framework-runtime --filter=@qrcodesdk/browser
```

## Published versions

By default, every SDK package comes from its local tarball. To test releases that must work together,
take some of them from npm:

| Test                                      | `QRCODESDK_CANDIDATES` | `QRCODESDK_PUBLISHED` |
| ----------------------------------------- | ---------------------- | --------------------- |
| Adapter with its declared minimums        | `react`                | `minimum`             |
| Adapter with the latest compatible SDK    | `react`                | `latest`              |
| New Core with the published adapter       | `core`                 |                       |
| New Browser with the published adapter    | `browser`              |                       |
| Local tarballs, using the declared ranges | `core,browser,react`   |                       |

`QRCODESDK_CANDIDATES` lists the packages to install from tarballs. The runner fails if npm installs
a second copy of a package, which means that the declared ranges do not fit together. This works for
the React Native runner too. SDK packages pin exact versions before `1.0`, so only the last row is
useful until then.

The runners share helpers from `packages/core-testing/runtime/smoke-helpers.mjs`. The core, Node.js,
and CLI smoke scripts stay self-contained, because CI copies them into standalone consumers.

The selected Playwright browser and its system dependencies must already be installed.
All framework consumers need Chromium.

For the browser smoke test, point `QRCODESDK_CONSUMER` at a consumer directory with the packed
`@qrcodesdk/core` and `@qrcodesdk/browser` packages installed in its `node_modules`:

```sh
QRCODESDK_BROWSER=chromium QRCODESDK_CONSUMER=/absolute/path/to/consumer \
pnpm turbo run test:browser-runtime --filter=@qrcodesdk/browser
```
