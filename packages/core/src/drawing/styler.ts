import {
  ALIGNMENT_CENTER_ROLE,
  ALIGNMENT_RING_ROLE,
  DATA_ROLE,
  FORMAT_ROLE,
  SEPARATOR_ROLE,
  TIMING_ROLE,
  VERSION_ROLE,
} from '../matrix/module-roles';
import {arrayStorage} from '../matrix/public-array';
import {throwInvalid} from '../options';
import type {PreparedShapePath} from '../shape-path';
import {type ModulePaths, fromModuleShape, fromStylePart} from '../style/brand';
import {
  calculateQRCodeOutputSize,
  resolveColor,
  resolveQRCodeTextStyle,
  resolveQuietZone,
} from '../styling';
import type {QRCodeColor, QRCodeMatrix, QRCodeVisualStyle} from '../types';
import type {QRCodeDrawContext, QRCodeDrawLayer, QRCodeStylePart} from './types';
import type {QRCodeDrawingLayer, QRCodeStyler} from './types';

type Layer = QRCodeDrawLayer & {
  readonly color: QRCodeColor;
  readonly rects: number[];
  readonly tiles: Map<string, [PreparedShapePath, number[]]>;
  fractional: boolean;
};

// Bit masks of module roles. They are built from constants, so bundlers fold them into numbers.
// Roles that take the module shape. Finder modules stay square unless a finder part draws them.
const SHAPED_ROLES =
  (1 << DATA_ROLE) |
  (1 << SEPARATOR_ROLE) |
  (1 << ALIGNMENT_RING_ROLE) |
  (1 << ALIGNMENT_CENTER_ROLE) |
  (1 << TIMING_ROLE) |
  (1 << FORMAT_ROLE) |
  (1 << VERSION_ROLE);
// rMQR codes are located by the finder sub-pattern, which has the alignment roles, so it also stays
// square unless an alignment part draws it. Scanners do not find it with shaped modules.
const RECTANGULAR_SHAPED_ROLES =
  SHAPED_ROLES & ~((1 << ALIGNMENT_RING_ROLE) | (1 << ALIGNMENT_CENTER_ROLE));

/**
 * Creates a styler for a style. Renderer parts, such as a center image, run before finder and
 * alignment styles so those can skip claimed areas.
 */
export function createQRCodeStyler(
  style?: QRCodeVisualStyle,
  rendererParts: readonly (QRCodeStylePart | undefined)[] = [],
): QRCodeStyler {
  const {moduleSize, quietZone: requestedQuietZone} = resolveQRCodeTextStyle(style);
  const foreground = resolveColor('style.foreground', style?.foreground ?? '#000000');
  const background = resolveColor('style.background', style?.background ?? '#ffffff');
  const tiles = fromModuleShape(style?.modules?.module);
  const neighbors = isModulePaths(tiles) ? tiles : undefined;
  const constant = isModulePaths(tiles) ? undefined : tiles;
  const allParts = [
    ...rendererParts,
    fromStylePart(style?.finder),
    fromStylePart(style?.alignment),
  ];

  return (matrix: QRCodeMatrix) => {
    const quietZone = resolveQuietZone(requestedQuietZone, matrix);
    const outputSize = calculateQRCodeOutputSize(matrix, {moduleSize, quietZone});
    const layers = new Map<QRCodeColor, Layer>();
    let claimedRoles = 0;
    const areas: number[] = [];
    const context: QRCodeDrawContext = {
      matrix,
      claimRoles(...roles) {
        for (const role of roles) claimedRoles |= 1 << role;
      },
      claimArea(x, y, width, height) {
        if (
          ![x, y, width, height, x + width, y + height].every(Number.isFinite) ||
          width < 0 ||
          height < 0
        ) {
          throwInvalid('claimArea', 'finite coordinates and non-negative dimensions', [
            x,
            y,
            width,
            height,
          ]);
        }
        if (width === 0 || height === 0) return;
        const startX = Math.floor(x);
        const startY = Math.floor(y);
        areas.push(startX, startY, Math.ceil(x + width) - startX, Math.ceil(y + height) - startY);
      },
      isAreaCleared(x, y, width, height) {
        for (let row = y; row < y + height; row++) {
          for (let column = x; column < x + width; column++) {
            if (!isModuleInAreas(areas, column, row)) return false;
          }
        }
        return true;
      },
      layer(color = foreground) {
        color = resolveColor('layer.color', color);
        let layer = layers.get(color);
        if (!layer) layers.set(color, (layer = createLayer(color, quietZone)));
        return layer;
      },
    };
    for (const part of allParts) part?.(context);
    drawModules(
      matrix,
      claimedRoles,
      areas,
      neighbors,
      constant,
      context.layer() as Layer,
      quietZone,
    );

    return {
      moduleWidth: matrix.width,
      moduleHeight: matrix.height,
      moduleSize,
      quietZone,
      viewWidth: matrix.width + 2 * quietZone,
      viewHeight: matrix.height + 2 * quietZone,
      outputWidth: outputSize.width,
      outputHeight: outputSize.height,
      background,
      layers: [...layers.values()]
        .filter(({rects, tiles}) => rects.length || tiles.size)
        .map(({color, rects, fractional, tiles}): QRCodeDrawingLayer => ({
          color,
          rects,
          fractional,
          tiles: [...tiles.values()],
        })),
    };
  };
}

function isModuleInAreas(areas: readonly number[], x: number, y: number): boolean {
  for (let index = 0; index < areas.length; index += 4) {
    if (
      x >= areas[index]! &&
      x < areas[index]! + areas[index + 2]! &&
      y >= areas[index + 1]! &&
      y < areas[index + 1]! + areas[index + 3]!
    ) {
      return true;
    }
  }
  return false;
}

function isModulePaths(tiles: ModulePaths | PreparedShapePath | undefined): tiles is ModulePaths {
  return Array.isArray(tiles);
}

function createLayer(color: QRCodeColor, offset: number): Layer {
  const rects: number[] = [];
  const tiles = new Map<string, [PreparedShapePath, number[]]>();
  const layer: Layer = {
    color,
    rects,
    tiles,
    fractional: false,
    rect(x, y, width, height) {
      if (width === 0 || height === 0) return;
      x += offset;
      y += offset;
      if (![x, y, width, height].every(Number.isInteger)) layer.fractional = true;
      rects.push(x, y, width, height);
    },
    tile(path, x, y) {
      let tile = tiles.get(path.data);
      if (!tile) tiles.set(path.data, (tile = [path, []]));
      tile[1].push(x + offset, y + offset);
    },
  };
  return layer;
}

/**
 * Draws every dark module that no part claimed. Filled modules are merged into horizontal runs,
 * and equal runs in consecutive rows are merged into one rectangle.
 */
function drawModules(
  {width: w, height: h, modules: publicModules, roles: publicRoles}: QRCodeMatrix,
  claimedRoles: number,
  areas: readonly number[],
  neighbors: ModulePaths | undefined,
  constant: PreparedShapePath | undefined,
  layer: Layer,
  offset: number,
): void {
  const {rects} = layer;
  const modules = arrayStorage.get(publicModules);
  const roles = arrayStorage.get(publicRoles) ?? publicRoles;
  const stride = w + 2;
  const shapedRoles =
    !neighbors && !constant ? 0 : w === h ? SHAPED_ROLES : RECTANGULAR_SHAPED_ROLES;
  // 0 not drawn, 1 filled, 2 shaped. A light border keeps neighbor reads in bounds.
  const cells = new Uint8Array(stride * (h + 2));
  if (modules) {
    for (let y = 0; y < h; y++) {
      cells.set(modules.subarray(y * w, (y + 1) * w), (y + 1) * stride + 1);
    }
  } else {
    for (let y = 0; y < h; y++) {
      for (let x = 0, source = y * w, target = (y + 1) * stride + 1; x < w; x++) {
        cells[target + x] = publicModules[source + x]!;
      }
    }
  }
  if (claimedRoles || shapedRoles) {
    for (let y = 0; y < h; y++) {
      for (let x = 0, index = y * w, cell = (y + 1) * stride + 1; x < w; x++, index++, cell++) {
        const role = roles[index]!;
        cells[cell] =
          cells[cell]! * (1 - ((claimedRoles >> role) & 1)) * (1 + ((shapedRoles >> role) & 1));
      }
    }
  }
  for (let index = 0; index < areas.length; index += 4) {
    const startX = Math.max(0, areas[index]!);
    const endX = Math.min(w, areas[index]! + areas[index + 2]!);
    for (
      let y = Math.max(0, areas[index + 1]!);
      y < Math.min(h, areas[index + 1]! + areas[index + 3]!);
      y++
    ) {
      if (endX > startX) cells.fill(0, (y + 1) * stride + 1 + startX, (y + 1) * stride + 1 + endX);
    }
  }
  if (shapedRoles) {
    for (let y = 0; y < h; y++) {
      for (let x = 0, index = (y + 1) * stride + 1; x < w; x++, index++) {
        if (cells[index] === 2) {
          const path = neighbors
            ? neighbors[
                +(cells[index - 1] !== 0) |
                  (+(cells[index + 1] !== 0) << 1) |
                  (+(cells[index - stride] !== 0) << 2) |
                  (+(cells[index + stride] !== 0) << 3)
              ]
            : constant;
          if (path === undefined) cells[index] = 1;
          else layer.tile(path, x, y);
        }
      }
    }
  }
  // Last row, width, and rectangle index for each starting column. -2 marks no previous run.
  const runs = new Int32Array(w * 3).fill(-2);
  for (let y = 0; y < h; y++) {
    for (let x = 0, index = (y + 1) * stride + 1; x < w; x++, index++) {
      if (cells[index] === 1) {
        const start = x;
        do {
          x++;
          index++;
        } while (cells[index] === 1);
        const runLength = x - start;
        const run = start * 3;
        if (runs[run] === y - 1 && runs[run + 1] === runLength) {
          rects[runs[run + 2]! + 3]!++;
        } else {
          runs[run + 1] = runLength;
          runs[run + 2] = rects.length;
          rects.push(start + offset, y + offset, runLength, 1);
        }
        runs[run] = y;
      }
    }
  }
}
