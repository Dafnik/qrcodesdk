import type {PreparedShapePath} from '../shape-path';
import type {QRCodeColor, QRCodeMatrix, QRCodeModuleRole} from '../types';

export type QRCodeStyler = (matrix: QRCodeMatrix) => QRCodeDrawing;

/** Renderer-neutral geometry in view coordinates, where one unit is one module. */
export type QRCodeDrawing = {
  /** Matrix width in modules, without the quiet zone. */
  readonly moduleWidth: number;
  /** Matrix height in modules, without the quiet zone. */
  readonly moduleHeight: number;
  readonly moduleSize: number;
  readonly quietZone: number;
  /** Width in modules, including the quiet zone. */
  readonly viewWidth: number;
  /** Height in modules, including the quiet zone. */
  readonly viewHeight: number;
  /** Width in pixels. */
  readonly outputWidth: number;
  /** Height in pixels. */
  readonly outputHeight: number;
  readonly background: QRCodeColor;
  /** Layers in paint order. Geometry never overlaps, within or across layers. */
  readonly layers: readonly QRCodeDrawingLayer[];
};

/**
 * One color of the drawing. Its geometry is private to Core. Other packages pass the layer to
 * `toQRCodePathData()`.
 */
export type QRCodeDrawingLayer = {
  readonly color: QRCodeColor;
  /** @internal Filled rectangles as flat x, y, width, height values. */
  readonly rects: readonly number[];
  /**
   * @internal Whether any rectangle has a fractional position or size, so its edges need
   * antialiasing.
   */
  readonly fractional: boolean;
  /** @internal Shaped pieces: one path and the flat x, y positions of its top-left corners. */
  readonly tiles: readonly (readonly [path: PreparedShapePath, positions: readonly number[]])[];
};

/**
 * Draws one group of modules, such as the finder patterns, before the remaining modules. Renderer
 * parts, such as center images, run before style parts.
 */
export type QRCodeStylePart = (context: QRCodeDrawContext) => void;

export interface QRCodeDrawContext {
  readonly matrix: QRCodeMatrix;
  /** Stops drawing modules with these roles as modules, because the part draws them itself. */
  claimRoles(...roles: QRCodeModuleRole[]): void;
  /** Stops drawing every module touched by this area in matrix coordinates, leaving the background. */
  claimArea(x: number, y: number, width: number, height: number): void;
  /**
   * Whether claimed areas cover every module of this integer area, so a part can skip patterns
   * hidden behind them. Partly covered patterns stay complete to keep the symbol scannable.
   */
  isAreaCleared(x: number, y: number, width: number, height: number): boolean;
  /** Returns the layer for a color, or for the foreground when the color is omitted. */
  layer(color?: QRCodeColor): QRCodeDrawLayer;
}

/** Collects geometry in matrix coordinates. */
export interface QRCodeDrawLayer {
  /** Draws a rectangle with finite coordinates and non-negative dimensions. */
  rect(x: number, y: number, width: number, height: number): void;
  /** Places a path at finite coordinates, which may be fractional. */
  tile(path: PreparedShapePath, x: number, y: number): void;
}
