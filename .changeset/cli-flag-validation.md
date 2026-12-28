---
'@qrcodesdk/cli': patch
---

Breaking: Reject flags that do not apply to the output format instead of ignoring them. `--layout` and `--ansi` only work with terminal text, and `--aria-label` and `--title` only with SVG.

Validate every flag before the first prompt, so an invalid flag fails without asking for a payload or format.
