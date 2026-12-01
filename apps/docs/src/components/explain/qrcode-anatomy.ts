import {
  type QRCodeExplainModule,
  type QRCodeExplainRole,
  type QRCodeExplanation,
  QR_CODE_EXPLAIN_ROLE_DETAILS,
  QR_CODE_EXPLAIN_ROLE_ORDER,
} from './qrcode-analyzer.ts';

/** A module role, or the quiet zone around the symbol. */
export type QRCodeAnatomyRole = QRCodeExplainRole | 'quiet-zone';

/**
 * A highlighted part of the anatomy. Selections with the same `id` toggle each other: every module
 * of a role shares the role as its id, and legend entries have their own.
 */
export interface QRCodeAnatomySelection {
  readonly id: string;
  readonly role: QRCodeAnatomyRole;
  readonly module?: QRCodeExplainModule;
}

export interface QRCodeAnatomyLegendItem {
  readonly id: string;
  readonly role: QRCodeAnatomyRole;
  readonly label: string;
  readonly count: number;
}

export interface QRCodeAnatomyRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function moduleSelection(module: QRCodeExplainModule): QRCodeAnatomySelection {
  return {id: module.role, role: module.role, module};
}

export function legendSelection(item: QRCodeAnatomyLegendItem): QRCodeAnatomySelection {
  return {id: item.id, role: item.role};
}

/**
 * Returns the module or quiet zone at a point in view box units, where the view box includes the
 * quiet zone, or `undefined` outside the symbol.
 */
export function anatomyTargetAt(
  {viewSize, quietZone, moduleGrid}: QRCodeExplanation,
  x: number,
  y: number,
): QRCodeAnatomySelection | undefined {
  if (!(x >= 0 && y >= 0 && x < viewSize && y < viewSize)) return undefined;
  const module = moduleGrid[Math.floor(y) - quietZone]?.[Math.floor(x) - quietZone];
  if (module !== undefined) return moduleSelection(module);
  return quietZone > 0 ? {id: 'quiet-zone', role: 'quiet-zone'} : undefined;
}

/**
 * Path data of the dark modules in view box units. Horizontal runs share one rectangle, so a
 * version 40 symbol draws as one compact path instead of thousands of elements.
 */
export function darkModulesPath({moduleGrid, quietZone}: QRCodeExplanation): string {
  let path = '';
  for (const row of moduleGrid) {
    let column = 0;
    while (column < row.length) {
      if (row[column]!.value === 0) {
        column++;
        continue;
      }
      const start = column;
      while (column < row.length && row[column]!.value === 1) column++;
      const width = column - start;
      path += `M${start + quietZone} ${row[start]!.row + quietZone}h${width}v1h-${width}z`;
    }
  }
  return path;
}

/** Path data of one square per module, so each highlighted module keeps its own outline. */
export function modulesPath(modules: readonly QRCodeExplainModule[], quietZone: number): string {
  let path = '';
  for (const {row, column} of modules) {
    path += `M${column + quietZone} ${row + quietZone}h1v1h-1z`;
  }
  return path;
}

/** The top, bottom, left, and right bands of the quiet zone. */
export function quietZoneRects({
  quietZone,
  viewSize,
  matrix,
}: QRCodeExplanation): QRCodeAnatomyRect[] {
  if (quietZone === 0) return [];
  const size = matrix.width;
  return [
    {x: 0, y: 0, width: viewSize, height: quietZone},
    {x: 0, y: quietZone + size, width: viewSize, height: quietZone},
    {x: 0, y: quietZone, width: quietZone, height: size},
    {x: quietZone + size, y: quietZone, width: quietZone, height: size},
  ];
}

/** Labels of the resolved symbol, version, mode, level, mask, and size. */
export function resolvedOptionLabels(explanation: QRCodeExplanation): string[] {
  const {symbol, microFallback, version, mode, errorCorrectionLevel, mask, matrix} = explanation;
  return [
    ...(symbol === 'micro' ? ['Micro QR'] : []),
    ...(microFallback ? ['Standard QR fallback'] : []),
    typeof version === 'number' ? `V${String(version)}` : version,
    mode,
    errorCorrectionLevel === undefined ? 'Error detection only' : `ECC ${errorCorrectionLevel}`,
    `Mask ${String(mask)}`,
    `${String(matrix.width)}×${String(matrix.width)} modules`,
  ];
}

/** Legend entries of the quiet zone and of every role that has modules. */
export function anatomyLegendItems(explanation: QRCodeExplanation): QRCodeAnatomyLegendItem[] {
  const roles = [
    ...(explanation.quietZone > 0 ? (['quiet-zone'] as const) : []),
    ...QR_CODE_EXPLAIN_ROLE_ORDER,
  ];
  return roles
    .map((role) => ({
      id: `role:${role}`,
      role,
      label: QR_CODE_EXPLAIN_ROLE_DETAILS[role].label,
      count:
        role === 'quiet-zone'
          ? explanation.viewSize ** 2 - explanation.matrix.width ** 2
          : (explanation.groups.get(role)?.modules.length ?? 0),
    }))
    .filter(({count}) => count > 0);
}
