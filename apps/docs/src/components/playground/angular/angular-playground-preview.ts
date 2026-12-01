import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';

import {NanostoresService} from '@nanostores/angular';
import {HlmAlertImports} from '@spartan-ng/helm/alert';
import {HlmButtonImports} from '@spartan-ng/helm/button';

import {
  QRCodeCanvas,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
} from '@qrcodesdk/angular';

import {suppressInitialTransitions} from '../../angular/suppress-initial-transitions.ts';
import {playgroundOptions, playgroundPreparedImage} from '../playground-options.ts';
import {
  createPlaygroundCanvasOptions,
  createPlaygroundImageOptions,
  createPlaygroundSVGOptions,
} from '../playground-renderer-options.ts';
import {hasQRCodeError} from '../qrcode-error-checker.ts';

@Component({
  selector: 'qrcode-angular-playground-preview',
  imports: [
    QRCodeCanvas,
    QRCodeGIF,
    QRCodeJPEG,
    QRCodePNG,
    QRCodeSVG,
    QRCodeWebP,
    HlmButtonImports,
    HlmAlertImports,
  ],
  template: `
    <div class="flex flex-col items-center justify-center gap-4">
      @if (hasError(); as error) {
        <hlm-alert class="max-w-md" variant="destructive">
          <h4 hlmAlertTitle>QR code generation failed</h4>
          <p hlmAlertDescription>
            {{ error || 'These QR code options are invalid.' }}
          </p>
        </hlm-alert>
      } @else {
        @if (options().output === 'svg') {
          <qrcode-svg #qrcode [payload]="options().payload" [options]="svgOptions()" />
          <button
            class="min-w-64"
            (click)="qrcode.download('qrcodesdk')"
            size="lg"
            hlmBtn
            type="button">
            Download SVG
          </button>
        } @else if (options().output === 'png') {
          <qrcode-png #qrcode [payload]="options().payload" [options]="imageOptions()" />
          <button
            class="min-w-64"
            (click)="qrcode.download('qrcodesdk')"
            size="lg"
            hlmBtn
            type="button">
            Download PNG
          </button>
        } @else if (options().output === 'webp') {
          <qrcode-webp #qrcode [payload]="options().payload" [options]="imageOptions()" />
          <button
            class="min-w-64"
            (click)="qrcode.download('qrcodesdk')"
            size="lg"
            hlmBtn
            type="button">
            Download WebP
          </button>
        } @else if (options().output === 'gif') {
          <qrcode-gif #qrcode [payload]="options().payload" [options]="imageOptions()" />
          <button
            class="min-w-64"
            (click)="qrcode.download('qrcodesdk')"
            size="lg"
            hlmBtn
            type="button">
            Download GIF
          </button>
        } @else if (options().output === 'jpeg') {
          <qrcode-jpeg #qrcode [payload]="options().payload" [options]="imageOptions()" />
          <button
            class="min-w-64"
            (click)="qrcode.download('qrcodesdk')"
            size="lg"
            hlmBtn
            type="button">
            Download JPEG
          </button>
        } @else {
          <qrcode-canvas [payload]="options().payload" [options]="canvasOptions()" />
        }
      }
    </div>
  `,
})
export class AngularPlaygroundPreview {
  private readonly nanostores = inject(NanostoresService);
  protected readonly options = toSignal(this.nanostores.useStore(playgroundOptions), {
    requireSync: true,
  });
  protected readonly preparedImage = toSignal(this.nanostores.useStore(playgroundPreparedImage), {
    requireSync: true,
  });

  protected readonly svgOptions = computed(() =>
    createPlaygroundSVGOptions(this.options(), this.preparedImage()),
  );
  protected readonly imageOptions = computed(() =>
    createPlaygroundImageOptions(this.options(), this.preparedImage()),
  );
  protected readonly canvasOptions = computed(() =>
    createPlaygroundCanvasOptions(this.options(), this.preparedImage()),
  );
  protected readonly hasError = computed(() =>
    hasQRCodeError(this.options(), this.preparedImage()),
  );

  constructor() {
    suppressInitialTransitions();
  }
}
