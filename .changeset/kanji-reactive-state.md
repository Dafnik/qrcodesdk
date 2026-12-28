---
'@qrcodesdk/core': patch
---

Accept the `kanji` table from deeply reactive state, such as Svelte's `$state` and Solid stores. These return a proxy of plain objects, so valid options failed with `INVALID_OPTIONS`.
