/** Names for the role of each module in a QR code matrix. */
export const QR_CODE_MODULE_ROLES = /* @__PURE__ */ Object.freeze({
  data: 0,
  finderRing: 1,
  finderCenter: 2,
  separator: 3,
  alignmentRing: 4,
  alignmentCenter: 5,
  timing: 6,
  format: 7,
  version: 8,
} as const);

// The same role numbers for the encoders. Plain literals keep the public object out of the hot
// path, and the `satisfies` clauses keep both in sync.
export const DATA_ROLE = 0 satisfies typeof QR_CODE_MODULE_ROLES.data;
export const FINDER_RING_ROLE = 1 satisfies typeof QR_CODE_MODULE_ROLES.finderRing;
export const FINDER_CENTER_ROLE = 2 satisfies typeof QR_CODE_MODULE_ROLES.finderCenter;
export const SEPARATOR_ROLE = 3 satisfies typeof QR_CODE_MODULE_ROLES.separator;
export const ALIGNMENT_RING_ROLE = 4 satisfies typeof QR_CODE_MODULE_ROLES.alignmentRing;
export const ALIGNMENT_CENTER_ROLE = 5 satisfies typeof QR_CODE_MODULE_ROLES.alignmentCenter;
export const TIMING_ROLE = 6 satisfies typeof QR_CODE_MODULE_ROLES.timing;
export const FORMAT_ROLE = 7 satisfies typeof QR_CODE_MODULE_ROLES.format;
export const VERSION_ROLE = 8 satisfies typeof QR_CODE_MODULE_ROLES.version;
