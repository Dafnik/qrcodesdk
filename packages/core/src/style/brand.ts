import type {QRCodeStylePart} from '../drawing/types';
import type {PreparedShapePath} from '../shape-path';
import type {
  QRCodeAlignmentStyle,
  QRCodeFinderStyle,
  QRCodeModulePattern,
  QRCodeShapePiece,
} from '../types';

// The public style types are opaque brands over these internal values. Every conversion between
// them goes through these helpers, which are the only casts.

/** Module paths by neighbor mask: left 1, right 2, top 4, bottom 8. */
export type ModulePaths = readonly (PreparedShapePath | undefined)[];

export function toShapePiece(path: PreparedShapePath): QRCodeShapePiece {
  return path as unknown as QRCodeShapePiece;
}

export function fromShapePiece(piece: QRCodeShapePiece | undefined): PreparedShapePath | undefined {
  return piece as unknown as PreparedShapePath | undefined;
}

export function toModulePattern(paths: ModulePaths): QRCodeModulePattern {
  return paths as unknown as QRCodeModulePattern;
}

/** Returns the module paths of a pattern, or the single path of a piece. */
export function fromModuleShape(
  shape: QRCodeShapePiece | QRCodeModulePattern | undefined,
): ModulePaths | PreparedShapePath | undefined {
  return shape as unknown as ModulePaths | PreparedShapePath | undefined;
}

export function toFinderStyle(part: QRCodeStylePart): QRCodeFinderStyle {
  return part as unknown as QRCodeFinderStyle;
}

export function toAlignmentStyle(part: QRCodeStylePart): QRCodeAlignmentStyle {
  return part as unknown as QRCodeAlignmentStyle;
}

export function fromStylePart(
  style: QRCodeFinderStyle | QRCodeAlignmentStyle | undefined,
): QRCodeStylePart | undefined {
  return style as unknown as QRCodeStylePart | undefined;
}
