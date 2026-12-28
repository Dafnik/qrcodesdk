import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';

import {NanostoresService} from '@nanostores/angular';
import {NgIcon, provideIcons} from '@ng-icons/core';
import {lucideImage, lucideImagePlus, lucideQrCode, lucideTrash2} from '@ng-icons/lucide';
import {HlmAlertImports} from '@spartan-ng/helm/alert';
import {HlmButtonImports} from '@spartan-ng/helm/button';
import {HlmFieldImports} from '@spartan-ng/helm/field';
import {HlmInputImports} from '@spartan-ng/helm/input';
import {HlmSwitchImports} from '@spartan-ng/helm/switch';

import {generatedPlaygroundSymbol} from '../playground-matrix.ts';
import {
  CENTER_IMAGE_DEFAULTS,
  type PlaygroundPreparedImage,
  clearPlaygroundImage,
  playgroundImageStatus,
  playgroundOptions,
  playgroundPreparedImage,
  preparePlaygroundImage,
  preparePlaygroundLogo,
  setPlaygroundImagePadding,
  setPlaygroundImageSize,
  updatePlaygroundImage,
} from '../playground-options.ts';

@Component({
  selector: 'playground-image-controls',
  imports: [
    FormsModule,
    HlmAlertImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSwitchImports,
    NgIcon,
  ],
  providers: [provideIcons({lucideImage, lucideImagePlus, lucideQrCode, lucideTrash2})],
  template: `
    <fieldset hlmFieldSet>
      <p hlmFieldDescription>Choose an image to place in the center of the QR code.</p>

      <div class="border-border bg-muted/30 grid min-w-0 gap-3 rounded-lg border p-3">
        <div class="flex min-w-0 items-center gap-3">
          <div
            class="border-border bg-background grid size-14 shrink-0 place-items-center overflow-hidden rounded-md border">
            @if (preparedImage(); as image) {
              <img
                class="size-full object-contain"
                [src]="image.dataUrl"
                alt=""
                width="56"
                height="56" />
            } @else {
              <ng-icon class="text-muted-foreground text-xl" name="lucideImage" />
            }
          </div>

          <div class="grid min-w-0 flex-1 gap-1">
            <p class="truncate text-sm font-medium">
              @if (preparedImage(); as image) {
                {{ image.fileName }}
              } @else if (status().state === 'loading') {
                Preparing image…
              } @else {
                No image selected
              }
            </p>
            <p class="text-muted-foreground text-xs">
              The image remains local to this browser session.
            </p>
          </div>
        </div>

        <input #imageInput (change)="selectImage($event)" type="file" accept="image/*" hidden />
        <div class="flex flex-wrap items-center gap-2">
          <button
            [disabled]="status().state === 'loading'"
            (click)="useQRCodeSDKLogo()"
            hlmBtn
            type="button"
            variant="secondary"
            size="sm">
            <ng-icon name="lucideQrCode" />
            Use QRCodeSDK logo
          </button>
          <button
            [disabled]="status().state === 'loading'"
            [attr.aria-label]="preparedImage() ? 'Replace center image' : 'Upload center image'"
            (click)="imageInput.click()"
            hlmBtn
            type="button"
            variant="outline"
            size="sm">
            <ng-icon name="lucideImagePlus" />
            {{ preparedImage() ? 'Replace' : 'Upload' }}
          </button>
          @if (preparedImage()) {
            <button
              (click)="removeImage(imageInput)"
              aria-label="Remove center image"
              title="Remove center image"
              hlmBtn
              type="button"
              variant="ghost"
              size="icon-sm">
              <ng-icon name="lucideTrash2" />
            </button>
          }
        </div>
      </div>

      @if (status(); as status) {
        @if (status.state === 'error') {
          <hlm-alert variant="destructive">
            <h4 hlmAlertTitle>Image preparation failed</h4>
            <p hlmAlertDescription>{{ status.message }}</p>
          </hlm-alert>
        }
      }

      @if (preparedImage(); as image) {
        <div class="grid gap-4 md:grid-cols-2" hlmFieldGroup>
          <div hlmField>
            <label hlmFieldLabel for="image-size">Relative size</label>
            <input
              id="image-size"
              [ngModel]="image.size ?? null"
              [placeholder]="CENTER_IMAGE_DEFAULTS.size"
              (ngModelChange)="setPlaygroundImageSize($event)"
              (change)="showImageValue($event, 'size')"
              hlmInput
              type="number"
              min="0.01"
              max="1"
              step="0.05" />
            <p hlmFieldDescription>Fraction of the QR matrix width, from 0.01 to 1.</p>
          </div>

          <div hlmField>
            <label hlmFieldLabel for="image-padding">Clear padding</label>
            <input
              id="image-padding"
              [ngModel]="image.padding ?? null"
              [placeholder]="CENTER_IMAGE_DEFAULTS.padding"
              (ngModelChange)="setPlaygroundImagePadding($event)"
              (change)="showImageValue($event, 'padding')"
              hlmInput
              type="number"
              min="0"
              step="0.25" />
            <p hlmFieldDescription>Padding around the image in QR module units.</p>
          </div>

          <div class="md:col-span-2" hlmField orientation="horizontal">
            <div hlmFieldContent>
              <label hlmFieldLabel for="clear-image-background">Clear modules behind image</label>
              <p hlmFieldDescription>Remove every module the image or its padding touches.</p>
            </div>
            <hlm-switch
              [checked]="image.clearBackground"
              (checkedChange)="updatePlaygroundImage({clearBackground: $event})"
              inputId="clear-image-background" />
          </div>
        </div>

        @if (isMicro()) {
          <hlm-alert>
            <h4 hlmAlertTitle>Micro QR codes are too small for an image</h4>
            <p hlmAlertDescription>
              At the default size, the image covers part of the finder pattern and more data than
              error correction restores, so the code does not scan. Choose a standard QR code.
            </p>
          </hlm-alert>
        }

        <p class="text-muted-foreground text-xs">
          Preparing the image set error correction to the highest level that the symbol supports.
          Large images can still make a QR code impossible to scan.
        </p>
      }
    </fieldset>
  `,
})
export class PlaygroundImageControls {
  private readonly nanostores = inject(NanostoresService);

  protected readonly preparedImage = toSignal(this.nanostores.useStore(playgroundPreparedImage), {
    requireSync: true,
  });
  protected readonly status = toSignal(this.nanostores.useStore(playgroundImageStatus), {
    requireSync: true,
  });
  private readonly options = toSignal(this.nanostores.useStore(playgroundOptions), {
    requireSync: true,
  });
  protected readonly isMicro = computed(
    () => generatedPlaygroundSymbol(this.options()) === 'micro',
  );
  protected readonly CENTER_IMAGE_DEFAULTS = CENTER_IMAGE_DEFAULTS;
  protected readonly setPlaygroundImageSize = setPlaygroundImageSize;
  protected readonly setPlaygroundImagePadding = setPlaygroundImagePadding;
  protected readonly updatePlaygroundImage = updatePlaygroundImage;

  protected async selectImage(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    await preparePlaygroundImage(file);
    input.value = '';
  }

  protected async useQRCodeSDKLogo(): Promise<void> {
    await preparePlaygroundLogo();
  }

  /** Replaces a finished edit with the value in use, such as an out-of-range or incomplete number. */
  protected showImageValue(
    event: Event,
    property: keyof Pick<PlaygroundPreparedImage, 'size' | 'padding'>,
  ): void {
    const value = this.preparedImage()?.[property];
    (event.target as HTMLInputElement).value = value === undefined ? '' : String(value);
  }

  protected removeImage(input: HTMLInputElement): void {
    clearPlaygroundImage();
    input.value = '';
  }
}
