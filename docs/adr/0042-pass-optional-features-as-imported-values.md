# Pass optional features as imported values

Micro QR, rMQR, the Kanji table, mixed-mode segmentation, and shapes are separate imports that the
application passes in, such as `symbol: microQR()`. A string option such as `symbol: 'micro'` would be
shorter, but Core would then have to bundle every feature for everyone. The Kanji table alone adds
about 13 kB gzipped.

This is how the SDK can cover everything and still be small. ADR 0006 had excluded Kanji mode from the
project for lack of demand.

## Consequences

Mixed-mode segmentation stays opt-in even though it makes smaller codes, so the default output is
sometimes larger than it could be.
