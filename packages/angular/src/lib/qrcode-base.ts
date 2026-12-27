import {isPlatformBrowser} from '@angular/common';
import {
  Directive,
  ElementRef,
  PLATFORM_ID,
  Renderer2,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';

import {
  type QRCodeMatrixOptions,
  type QRCodePayload,
  type QRCodeRenderer,
  qrcode,
} from '@qrcodesdk/core';
import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

/**
 * Shared by every component: the inputs, and the QR code builder and renderer created from them.
 * Each part of the options keeps its identity while it stays equal by value, so new but equal
 * options objects do not re-encode the QR code or recreate its renderer.
 */
@Directive()
export abstract class QRCodeBase<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
  TOutput,
> {
  protected readonly domRenderer = inject(Renderer2);
  protected readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly payload = input.required<QRCodePayload>();

  readonly options = input<TOptions>();

  private readonly splitOptions = createQRCodeOptionsSplitter<TOptions>();
  private readonly resolvedOptions = computed(() => this.splitOptions(this.options()));
  private readonly matrixOptions = computed(() => this.resolvedOptions()[0]);
  private readonly rendererOptions = computed(() => this.resolvedOptions()[1]);

  protected readonly qrcodeBuilder = computed(() =>
    qrcode(this.payload()).options(this.matrixOptions()),
  );
  protected readonly outputRenderer = computed(() => this.createRenderer(this.rendererOptions()));

  protected abstract createRenderer(
    options: Omit<TOptions, 'matrix'> | undefined,
  ): QRCodeRenderer<TOutput>;
}

/** Shared by the Canvas and image components, which render elements in the browser only. */
@Directive()
export abstract class QRCodeElementBase<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
  TOutput extends Element,
> extends QRCodeBase<TOptions, TOutput> {
  constructor() {
    super();
    effect(() => {
      if (!this.isBrowser) return;

      const host = this.host.nativeElement;
      // Cleared first, so a failed render does not leave the previous QR code in place. Cleared
      // natively, because Angular's animation renderer only queues the removal of a child.
      host.replaceChildren();
      this.domRenderer.appendChild(host, this.qrcodeBuilder().render(this.outputRenderer()));
    });
  }
}
