/**
 * Creates a frozen, opaque value that a factory hands out and later recognizes by identity.
 *
 * Frameworks with deeply reactive state must return the value itself and not a proxy of it. Svelte
 * and Solid 1 proxy only plain objects, so the value has its own prototype. Solid 2 also proxies
 * class instances, except those with a custom string tag, so the prototype has one. Vue skips
 * frozen objects.
 */
export function createFactoryValue(): object {
  return Object.freeze(Object.create({[Symbol.toStringTag]: 'QRCodeSDK'}));
}
