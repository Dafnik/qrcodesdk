# Write our own encoders instead of adding dependencies

Published packages have no third-party runtime dependencies. Core therefore contains its own QR
encoder and its own PNG, WebP, GIF, JPEG, and zlib code. Installs stay small, output is the same on
every platform, and images work in runtimes without an image API, such as Hermes.

This replaces ADR 0033, which allowed a dependency for complex features and used one for PNG in
`@qrcodesdk/node`.

## Consequences

About 3,000 lines of image code are ours to maintain. They stay limited to what QR codes need.
