import type {QRCodeModuleRole} from '../types';
import {
  ALIGNMENT_CENTER_ROLE,
  ALIGNMENT_RING_ROLE,
  FINDER_CENTER_ROLE,
  FINDER_RING_ROLE,
  SEPARATOR_ROLE,
} from './module-roles';
import {toPublicArray} from './public-array';

/** Function patterns of one symbol version. Every non-data module is reserved. */
export type QRCodeBaseMatrix = {
  readonly width: number;
  readonly height: number;
  readonly modules: Uint8Array;
  readonly roles: Uint8Array;
  readonly publicRoles: readonly QRCodeModuleRole[];
};

/** Sets the color (`1` dark) and role of the module in column `x` and row `y`. */
export type QRCodeModuleSetter = (
  x: number,
  y: number,
  dark: number,
  role: QRCodeModuleRole,
) => void;

/**
 * Builds a base matrix of light data modules: `draw` sets the function patterns. Later writes
 * overwrite earlier ones.
 */
export function buildBaseMatrix(
  width: number,
  height: number,
  draw: (set: QRCodeModuleSetter) => void,
): QRCodeBaseMatrix {
  const modules = new Uint8Array(width * height);
  const roles = new Uint8Array(width * height);
  draw((x, y, dark, role) => {
    modules[y * width + x] = dark;
    roles[y * width + x] = role;
  });
  return {width, height, modules, roles, publicRoles: toPublicArray(roles)};
}

/**
 * Draws a 7x7 finder pattern with its top-left corner at `left` and `top`, and the light separator
 * around it, clipped to the symbol.
 */
export function drawFinder(
  set: QRCodeModuleSetter,
  left: number,
  top: number,
  width: number,
  height: number,
): void {
  for (let dy = -1; dy <= 7; dy++) {
    for (let dx = -1; dx <= 7; dx++) {
      const x = left + dx;
      const y = top + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const distance = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      if (distance > 3) set(x, y, 0, SEPARATOR_ROLE);
      else set(x, y, +(distance !== 2), distance < 2 ? FINDER_CENTER_ROLE : FINDER_RING_ROLE);
    }
  }
}

/**
 * Draws a 5x5 alignment pattern with its top-left corner at `left` and `top`: a dark ring, a light
 * ring, and a dark center.
 */
export function drawAlignment(set: QRCodeModuleSetter, left: number, top: number): void {
  for (let dy = 0; dy < 5; dy++) {
    for (let dx = 0; dx < 5; dx++) {
      const distance = Math.max(Math.abs(dx - 2), Math.abs(dy - 2));
      set(
        left + dx,
        top + dy,
        +(distance !== 1),
        distance === 0 ? ALIGNMENT_CENTER_ROLE : ALIGNMENT_RING_ROLE,
      );
    }
  }
}

/**
 * Caches the base matrix of each version. Base matrices depend only on the version, so they are
 * built once and shared; callers must copy `modules` before writing to it.
 */
export function memoizeBaseMatrix<TVersion>(
  build: (version: TVersion) => QRCodeBaseMatrix,
): (version: TVersion) => QRCodeBaseMatrix {
  const bases = new Map<TVersion, QRCodeBaseMatrix>();
  return (version) => {
    let base = bases.get(version);
    if (!base) bases.set(version, (base = build(version)));
    return base;
  };
}
