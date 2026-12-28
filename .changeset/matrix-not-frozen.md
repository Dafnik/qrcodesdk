---
'@qrcodesdk/core': patch
---

The matrix and its `modules` and `roles` arrays are no longer frozen at runtime. They stay readonly in their types. Call `slice()` for a mutable copy, and keep matrices and builders out of deep reactive state, such as Vue's `reactive()` or Svelte's `$state`, because its proxies slow down rendering.
