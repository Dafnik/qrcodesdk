import {NgClass} from '@angular/common';
import {Component, input, output} from '@angular/core';

import {HlmButtonImports} from '@spartan-ng/helm/button';

import type {QRCodeAnatomyLegendItem, QRCodeAnatomyRole} from '../explain/qrcode-anatomy.ts';

/** Buttons that preview a role on hover or focus and pin it on click. */
@Component({
  selector: 'qr-anatomy-legend',
  imports: [HlmButtonImports, NgClass],
  template: `
    <div class="grid grid-cols-2 gap-1 sm:grid-cols-3">
      @for (item of items(); track item.id) {
        <button
          class="h-auto min-h-10 justify-start gap-2 px-2 text-left"
          [attr.aria-pressed]="pinnedRole() === item.role"
          [variant]="activeRole() === item.role ? 'secondary' : 'ghost'"
          (blur)="preview.emit(undefined)"
          (click)="toggle.emit(item)"
          (focus)="preview.emit(item)"
          (pointerenter)="preview.emit(item)"
          (pointerleave)="preview.emit(undefined)"
          hlmBtn
          size="sm"
          type="button">
          <span
            class="size-2 shrink-0 rounded-[2px] border"
            [ngClass]="
              activeRole() === item.role ? 'bg-primary border-primary' : 'bg-background'
            "></span>
          <span class="min-w-0">
            <span class="block truncate text-xs">{{ item.label }}</span>
            <span class="text-muted-foreground block font-mono text-[0.625rem]">
              {{ item.count }}
            </span>
          </span>
        </button>
      }
    </div>
  `,
})
export class QRCodeAnatomyLegend {
  readonly items = input.required<readonly QRCodeAnatomyLegendItem[]>();
  readonly activeRole = input<QRCodeAnatomyRole>();
  readonly pinnedRole = input<QRCodeAnatomyRole>();

  readonly preview = output<QRCodeAnatomyLegendItem | undefined>();
  readonly toggle = output<QRCodeAnatomyLegendItem>();
}
