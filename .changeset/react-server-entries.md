---
'@qrcodesdk/react': patch
---

Add `@qrcodesdk/react/style` and `@qrcodesdk/react/payload` for React Server Components. They export the shape factories and payload helpers that a Server Component can call, so Next.js apps no longer need a direct `@qrcodesdk/core` dependency for them.
