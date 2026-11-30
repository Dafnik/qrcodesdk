import {Component, ElementRef, computed, input, output, viewChild} from '@angular/core';

import type {QRCodeExplanation} from '../explain/qrcode-analyzer.ts';
import {
  type QRCodeAnatomySelection,
  anatomyTargetAt,
  darkModulesPath,
  modulesPath,
  quietZoneRects,
} from '../explain/qrcode-anatomy.ts';

export interface QRCodeAnatomyPointer {
  readonly selection: QRCodeAnatomySelection;
  readonly event: MouseEvent;
}

/**
 * Draws an explained symbol with its highlighted selection. The modules are paths, and the pointer
 * position selects the module or quiet zone under it.
 */
@Component({
  selector: 'qr-anatomy-svg',
  host: {class: 'contents'},
  styles: `
    .qr-base {
      fill: var(--foreground);
      shape-rendering: crispEdges;
      transition: opacity 140ms ease;
    }

    .qr-base.is-dimmed {
      opacity: 0.28;
    }

    .selection-module {
      fill: var(--explain-accent-soft);
      stroke: var(--explain-accent);
      stroke-width: 0.11;
      vector-effect: non-scaling-stroke;
    }

    .selection-cursor {
      fill: none;
      stroke: var(--explain-accent);
      stroke-width: 0.24;
      vector-effect: non-scaling-stroke;
    }

    .selection-quiet-zone {
      fill: var(--explain-accent-soft);
      stroke: var(--explain-accent);
      stroke-width: 0.14;
      vector-effect: non-scaling-stroke;
    }

    @media (prefers-reduced-motion: reduce) {
      .qr-base {
        transition: none;
      }
    }
  `,
  template: `
    <svg
      class="focus-visible:ring-ring/50 block h-auto max-h-[70vh] max-w-full touch-none outline-none focus-visible:ring-3"
      #svg
      [attr.aria-describedby]="selection() ? describedBy() : null"
      [attr.height]="pixelSize()"
      [attr.viewBox]="'0 0 ' + explanation().viewSize + ' ' + explanation().viewSize"
      [attr.width]="pixelSize()"
      (click)="onClick($event)"
      (pointerleave)="leave.emit()"
      (pointermove)="onPointerMove($event)"
      role="img"
      tabindex="0"
      aria-label="Interactive QR code anatomy. Use the pointer or arrow keys to inspect modules.">
      <rect
        [attr.height]="explanation().viewSize"
        [attr.width]="explanation().viewSize"
        fill="var(--background)" />
      <path class="qr-base" [class.is-dimmed]="selection()" [attr.d]="darkPath()" />

      @if (selection()?.role === 'quiet-zone') {
        <g class="selection-quiet-zone" pointer-events="none">
          @for (rect of quietZone(); track $index) {
            <rect
              [attr.height]="rect.height"
              [attr.width]="rect.width"
              [attr.x]="rect.x"
              [attr.y]="rect.y" />
          }
        </g>
      } @else if (highlightPath()) {
        <path class="selection-module" [attr.d]="highlightPath()" pointer-events="none" />
      }

      @if (selection()?.module; as module) {
        <rect
          class="selection-cursor"
          [attr.height]="1"
          [attr.width]="1"
          [attr.x]="module.column + explanation().quietZone"
          [attr.y]="module.row + explanation().quietZone"
          pointer-events="none" />
      }
    </svg>
  `,
})
export class QRCodeAnatomySvg {
  readonly explanation = input.required<QRCodeExplanation>();
  readonly selection = input<QRCodeAnatomySelection>();
  /** The id of the element that describes the selection. */
  readonly describedBy = input<string>();

  /** The pointer moved over a module or the quiet zone. */
  readonly hover = output<QRCodeAnatomyPointer>();
  /** The pointer left the symbol. */
  readonly leave = output<void>();
  /** A module or the quiet zone was clicked or tapped. */
  readonly pick = output<QRCodeAnatomyPointer>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');

  protected readonly pixelSize = computed(
    () => this.explanation().viewSize * this.explanation().moduleSize,
  );
  protected readonly darkPath = computed(() => darkModulesPath(this.explanation()));
  protected readonly quietZone = computed(() => quietZoneRects(this.explanation()));
  protected readonly highlightPath = computed(() => {
    const selection = this.selection();
    const explanation = this.explanation();
    if (selection === undefined || selection.role === 'quiet-zone') return '';
    const modules = explanation.groups.get(selection.role)?.modules ?? [];
    return modulesPath(modules, explanation.quietZone);
  });

  protected onPointerMove(event: PointerEvent): void {
    const selection = this.targetAt(event);
    if (selection) this.hover.emit({selection, event});
  }

  protected onClick(event: MouseEvent): void {
    const selection = this.targetAt(event);
    if (selection) this.pick.emit({selection, event});
  }

  /** Maps the pointer through the rendered SVG transform, including any padding from scaling. */
  private targetAt(event: MouseEvent): QRCodeAnatomySelection | undefined {
    const transform = this.svg().nativeElement.getScreenCTM();
    if (transform === null) return undefined;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    return anatomyTargetAt(this.explanation(), point.x, point.y);
  }
}
