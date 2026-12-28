# Compare component options by value

Components compare plain `options` objects and arrays by value and notice changes made in place.
ADR 0022 had components react only to a new object.

## Considered options

- **Compare by reference.** This removes the comparison code entirely, but an inline `options` literal
  in React encodes the QR code again on every parent render, and changing reactive state in Svelte or
  Vue does nothing.
- **Compare by value but ignore changes in place.** This saves about eight lines and still breaks
  normal Svelte and Vue code.
