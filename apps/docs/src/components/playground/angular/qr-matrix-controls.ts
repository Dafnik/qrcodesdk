import {CdkTextareaAutosize} from '@angular/cdk/text-field';
import {Component, Directive, computed, inject, input} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';

import {NANOSTORES, NanostoresService} from '@nanostores/angular';
import {HlmAlertImports} from '@spartan-ng/helm/alert';
import {HlmFieldImports} from '@spartan-ng/helm/field';
import {HlmInputImports} from '@spartan-ng/helm/input';
import {HlmSelectImports} from '@spartan-ng/helm/select';
import {HlmTextareaImports} from '@spartan-ng/helm/textarea';

import type {QRCodeErrorCorrectionLevel} from '@qrcodesdk/core';
import type {QRCodeRMQRHeight, QRCodeRMQRVersion} from '@qrcodesdk/core/rmqr';

import {
  DEFAULT_ERROR_CORRECTION_LEVEL,
  ERROR_CORRECTION_LEVELS,
  MICRO_MASKS,
  MICRO_VERSIONS,
  QR_CODE_MASKS,
  QR_CODE_MODES,
  QR_CODE_VERSIONS,
  RMQR_ERROR_CORRECTION_LEVELS,
  RMQR_HEIGHTS,
  RMQR_VERSIONS,
} from '../../../utils/qrcode-values.ts';
import {
  type PlaygroundSymbol,
  defaultSymbolQuietZone,
  generatedPlaygroundSymbol,
  isUnreliableMicroFinderRing,
  playgroundSymbol,
  playgroundSymbolPatch,
  unreliableRMQRPatterns,
} from '../playground-matrix.ts';
import {
  DEFAULT_MODULE_SIZE,
  type PlaygroundOptions,
  playgroundOptions,
  updateQrOptions,
} from '../playground-options.ts';
import {QrSwitchField} from './qr-switch-field.ts';
import {sentenceCase} from './sentence-case.ts';

/** Shared inputs for controls that edit either the playground store or a passed-in copy. */
@Directive()
abstract class QrOptionsControls {
  readonly options = input<PlaygroundOptions>();
  readonly update = input<(patch: Partial<PlaygroundOptions>) => void>(updateQrOptions);
  readonly idPrefix = input('');
  protected readonly updateQrOptions = (patch: Partial<PlaygroundOptions>) => this.update()(patch);

  private readonly nanostores = inject(NanostoresService);
  private readonly storedOptions = toSignal(this.nanostores.useStore(playgroundOptions), {
    requireSync: true,
  });

  protected readonly currentOptions = computed(() => this.options() ?? this.storedOptions());
}

/**
 * Number inputs emit `null` while they are empty or hold an incomplete number such as `-`. The
 * options then stay unset, which means the default. Binding `null` back keeps what was typed.
 */
@Component({
  selector: 'qr-matrix-controls',
  imports: [
    CdkTextareaAutosize,
    FormsModule,
    HlmFieldImports,
    HlmInputImports,
    HlmSelectImports,
    HlmTextareaImports,
  ],
  providers: [{provide: NANOSTORES, useClass: NanostoresService}],
  template: `
    <div class="grid gap-4">
      <div hlmField>
        <label [for]="idPrefix() + 'payload'" hlmFieldLabel>Payload</label>
        <textarea
          #autosize="cdkTextareaAutosize"
          [id]="idPrefix() + 'payload'"
          [ngModel]="currentOptions().payload"
          (ngModelChange)="updateQrOptions({payload: $event})"
          hlmTextarea
          cdkTextareaAutosize></textarea>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <div hlmField>
          <label [for]="idPrefix() + 'mode'" hlmFieldLabel>Mode</label>
          <hlm-select
            [ngModel]="currentOptions().mode ?? 'auto'"
            [itemToString]="sentenceCase"
            (ngModelChange)="updateQrOptions({mode: $event})">
            <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'mode'">
              <hlm-select-value placeholder="Auto" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-group>
                <hlm-select-label>Modes</hlm-select-label>
                @for (mode of MODES; track mode) {
                  <hlm-select-item [value]="mode">{{ sentenceCase(mode) }}</hlm-select-item>
                }
              </hlm-select-group>
            </hlm-select-content>
          </hlm-select>
        </div>

        <div hlmField>
          <label [for]="idPrefix() + 'errorCorrection'" hlmFieldLabel>Error correction</label>
          <hlm-select
            [ngModel]="currentOptions().errorCorrectionLevel ?? DEFAULT_ERROR_CORRECTION_LEVEL"
            [itemToString]="errorCorrectionLabel"
            (ngModelChange)="setErrorCorrectionLevel($event)">
            <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'errorCorrection'">
              <hlm-select-value />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-group>
                <hlm-select-label>Error correction levels</hlm-select-label>
                @for (level of errorCorrectionLevels(); track level) {
                  <hlm-select-item [value]="level">
                    {{ errorCorrectionLabel(level) }}
                  </hlm-select-item>
                }
              </hlm-select-group>
            </hlm-select-content>
          </hlm-select>
        </div>

        <div hlmField>
          <label [for]="idPrefix() + 'size'" hlmFieldLabel>Size</label>
          <input
            [id]="idPrefix() + 'size'"
            [ngModel]="currentOptions().moduleSize ?? null"
            [placeholder]="defaultModuleSize()"
            (ngModelChange)="updateQrOptions({moduleSize: $event ?? undefined})"
            hlmInput
            type="number"
            min="1" />
        </div>

        <div hlmField>
          <label [for]="idPrefix() + 'quiet-zone'" hlmFieldLabel>Quiet zone</label>
          <input
            [id]="idPrefix() + 'quiet-zone'"
            [ngModel]="currentOptions().quietZone ?? null"
            [placeholder]="defaultQuietZone() ?? symbolQuietZone()"
            (ngModelChange)="updateQrOptions({quietZone: $event ?? undefined})"
            hlmInput
            type="number"
            min="0" />
        </div>
      </div>
    </div>
  `,
})
export class QrMatrixControls extends QrOptionsControls {
  readonly defaultModuleSize = input(DEFAULT_MODULE_SIZE);
  /** Defaults to the quiet zone that core uses for the generated symbol. */
  readonly defaultQuietZone = input<number>();

  protected readonly sentenceCase = sentenceCase;
  protected readonly MODES = QR_CODE_MODES;
  protected readonly DEFAULT_ERROR_CORRECTION_LEVEL = DEFAULT_ERROR_CORRECTION_LEVEL;
  protected readonly symbolQuietZone = computed(() =>
    defaultSymbolQuietZone(generatedPlaygroundSymbol(this.currentOptions())),
  );
  protected readonly errorCorrectionLevels = computed((): readonly QRCodeErrorCorrectionLevel[] =>
    this.currentOptions().rmqr ? RMQR_ERROR_CORRECTION_LEVELS : ERROR_CORRECTION_LEVELS,
  );
  protected readonly errorCorrectionLabel = (level: QRCodeErrorCorrectionLevel): string =>
    level === DEFAULT_ERROR_CORRECTION_LEVEL ? `${level} (default)` : level;

  protected setErrorCorrectionLevel(level: QRCodeErrorCorrectionLevel): void {
    this.updateQrOptions({
      errorCorrectionLevel: level === DEFAULT_ERROR_CORRECTION_LEVEL ? undefined : level,
    });
  }
}

@Component({
  selector: 'qr-encoding-controls',
  imports: [FormsModule, HlmAlertImports, HlmFieldImports, HlmSelectImports, QrSwitchField],
  providers: [{provide: NANOSTORES, useClass: NanostoresService}],
  template: `
    <div class="grid gap-4">
      @if (allowSymbols()) {
        <div hlmField>
          <label [for]="idPrefix() + 'symbol'" hlmFieldLabel>Symbol</label>
          <hlm-select
            [ngModel]="symbol()"
            [itemToString]="symbolLabel"
            (ngModelChange)="setSymbol($event)">
            <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'symbol'">
              <hlm-select-value />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-group>
                <hlm-select-label>Symbols</hlm-select-label>
                <hlm-select-item value="standard">{{ symbolLabel('standard') }}</hlm-select-item>
                <hlm-select-item value="micro">{{ symbolLabel('micro') }}</hlm-select-item>
                <hlm-select-item value="rmqr">{{ symbolLabel('rmqr') }}</hlm-select-item>
              </hlm-select-group>
            </hlm-select-content>
          </hlm-select>
          @if (symbol() === 'micro') {
            <p hlmFieldDescription>
              11 to 17 modules wide for up to 35 digits, 21 alphanumeric characters, or 15 bytes.
              Many phone camera apps cannot read Micro QR codes.
            </p>
          } @else if (symbol() === 'rmqr') {
            <p hlmFieldDescription>
              7 to 17 modules high and 27 to 139 modules wide for up to 361 digits, 219 alphanumeric
              characters, or 150 bytes. Many phone camera apps cannot read rMQR codes.
            </p>
          }
        </div>
      }

      @if (symbol() === 'rmqr') {
        <div hlmField>
          <label [for]="idPrefix() + 'rmqr-version'" hlmFieldLabel>Version</label>
          <hlm-select
            [ngModel]="currentOptions().rmqrVersion"
            [itemToString]="rmqrVersionLabel"
            (ngModelChange)="updateQrOptions({rmqrVersion: $event})">
            <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'rmqr-version'">
              <hlm-select-value placeholder="Auto (fewest modules)" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-group>
                <hlm-select-label>Heights</hlm-select-label>
                <hlm-select-item [value]="undefined">Auto (fewest modules)</hlm-select-item>
                @for (height of RMQR_HEIGHT_OPTIONS; track height) {
                  <hlm-select-item [value]="height">{{ rmqrVersionLabel(height) }}</hlm-select-item>
                }
              </hlm-select-group>
              <hlm-select-group>
                <hlm-select-label>Versions</hlm-select-label>
                @for (version of RMQR_VERSION_OPTIONS; track version) {
                  <hlm-select-item [value]="version">{{ version }}</hlm-select-item>
                }
              </hlm-select-group>
            </hlm-select-content>
          </hlm-select>
        </div>

        @if (unreliableRMQRPatterns().length > 0) {
          <hlm-alert>
            <h4 hlmAlertTitle>Patterns may not scan</h4>
            <p hlmAlertDescription>
              Scanners locate an rMQR code by its finder pattern and finder sub-pattern. ZXing
              cannot reliably find a shaped {{ unreliableRMQRPatterns().join(' or ') }}; keep it
              square.
            </p>
          </hlm-alert>
        }
      } @else if (symbol() === 'micro') {
        <div class="grid gap-4 md:grid-cols-2">
          <div hlmField>
            <label [for]="idPrefix() + 'micro-version'" hlmFieldLabel>Version</label>
            <hlm-select
              [ngModel]="currentOptions().microVersion"
              (ngModelChange)="updateQrOptions({microVersion: $event})">
              <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'micro-version'">
                <hlm-select-value placeholder="Auto" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-group>
                  <hlm-select-label>Micro QR versions</hlm-select-label>
                  <hlm-select-item [value]="undefined">Auto</hlm-select-item>
                  @for (version of MICRO_VERSION_OPTIONS; track version) {
                    <hlm-select-item [value]="version">{{ version }}</hlm-select-item>
                  }
                </hlm-select-group>
              </hlm-select-content>
            </hlm-select>
          </div>

          <div hlmField>
            <label [for]="idPrefix() + 'micro-mask'" hlmFieldLabel>Mask</label>
            <hlm-select
              [ngModel]="currentOptions().microMask"
              (ngModelChange)="updateQrOptions({microMask: $event})">
              <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'micro-mask'">
                <hlm-select-value placeholder="Auto" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-group>
                  <hlm-select-label>Micro QR masks</hlm-select-label>
                  <hlm-select-item [value]="undefined">Auto</hlm-select-item>
                  @for (mask of MICRO_MASK_OPTIONS; track mask) {
                    <hlm-select-item [value]="mask">{{ mask }}</hlm-select-item>
                  }
                </hlm-select-group>
              </hlm-select-content>
            </hlm-select>
          </div>
        </div>

        @if (allowMicroFallback()) {
          <qr-switch-field
            [checked]="currentOptions().microFallback ?? false"
            [inputId]="idPrefix() + 'micro-fallback'"
            (checkedChange)="updateQrOptions({microFallback: $event})"
            label="Fall back to a standard QR code">
            Generate a standard QR code when no Micro QR code holds the payload at the error
            correction level.
          </qr-switch-field>
        }

        @if (hasUnreliableFinderRing()) {
          <hlm-alert>
            <h4 hlmAlertTitle>Finder ring may not scan</h4>
            <p hlmAlertDescription>
              Scanners locate a Micro QR code by its one finder pattern. ZXing cannot reliably find
              {{ currentOptions().finderRingShape }} finder rings; use a square or diagonal ring.
            </p>
          </hlm-alert>
        }
      } @else {
        <div class="grid gap-4 md:grid-cols-2">
          <div hlmField>
            <label [for]="idPrefix() + 'version'" hlmFieldLabel>Version</label>
            <hlm-select
              [ngModel]="currentOptions().version"
              (ngModelChange)="updateQrOptions({version: $event})">
              <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'version'">
                <hlm-select-value placeholder="Auto" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-group>
                  <hlm-select-label>Versions</hlm-select-label>
                  <hlm-select-item [value]="undefined">Auto</hlm-select-item>
                  @for (version of VERSION_OPTIONS; track version) {
                    <hlm-select-item [value]="version">{{ version }}</hlm-select-item>
                  }
                </hlm-select-group>
              </hlm-select-content>
            </hlm-select>
          </div>

          <div hlmField>
            <label [for]="idPrefix() + 'mask'" hlmFieldLabel>Mask</label>
            <hlm-select
              [ngModel]="currentOptions().mask"
              (ngModelChange)="updateQrOptions({mask: $event})">
              <hlm-select-trigger class="w-full" [buttonId]="idPrefix() + 'mask'">
                <hlm-select-value placeholder="Auto" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-group>
                  <hlm-select-label>Masks</hlm-select-label>
                  <hlm-select-item [value]="undefined">Auto</hlm-select-item>
                  @for (mask of MASK_OPTIONS; track mask) {
                    <hlm-select-item [value]="mask">{{ mask }}</hlm-select-item>
                  }
                </hlm-select-group>
              </hlm-select-content>
            </hlm-select>
          </div>
        </div>

        <qr-switch-field
          [checked]="currentOptions().optimizeSegments ?? false"
          [inputId]="idPrefix() + 'optimize-segments'"
          (checkedChange)="updateQrOptions({optimizeSegments: $event})"
          label="Optimize mixed-mode segments">
          Auto mode can combine encoding modes to fit more data. Uses additional processing time.
          Explicit modes bypass this option.
        </qr-switch-field>

        <qr-switch-field
          [checked]="currentOptions().eci ?? false"
          [inputId]="idPrefix() + 'eci'"
          (checkedChange)="updateQrOptions({eci: $event})"
          label="UTF-8 ECI">
          Emit assignment 26 before the first octet segment to explicitly declare UTF-8.
        </qr-switch-field>
      }

      <qr-switch-field
        [checked]="currentOptions().kanji ?? false"
        [inputId]="idPrefix() + 'kanji'"
        (checkedChange)="updateQrOptions({kanji: $event})"
        label="Kanji mode">
        Auto mode and optimized segments encode Japanese text in 13 bits per character instead of
        UTF-8 bytes. Adds a Shift JIS table of about 13 kB gzipped. The Kanji mode always loads the
        table.
      </qr-switch-field>
    </div>
  `,
})
export class QrEncodingControls extends QrOptionsControls {
  readonly allowSymbols = input(true);
  readonly allowMicroFallback = input(true);
  /** The default quiet zone of standard QR codes, which the CLI sets to its own default. */
  readonly standardQuietZone = input(defaultSymbolQuietZone('standard'));

  protected readonly VERSION_OPTIONS = QR_CODE_VERSIONS;
  protected readonly MASK_OPTIONS = QR_CODE_MASKS;
  protected readonly MICRO_VERSION_OPTIONS = MICRO_VERSIONS;
  protected readonly MICRO_MASK_OPTIONS = MICRO_MASKS;
  protected readonly RMQR_HEIGHT_OPTIONS = RMQR_HEIGHTS;
  protected readonly RMQR_VERSION_OPTIONS = RMQR_VERSIONS;

  protected readonly symbol = computed(() =>
    this.allowSymbols() ? playgroundSymbol(this.currentOptions()) : 'standard',
  );
  protected readonly hasUnreliableFinderRing = computed(() =>
    isUnreliableMicroFinderRing(this.currentOptions().finderRingShape),
  );
  protected readonly unreliableRMQRPatterns = computed(() =>
    unreliableRMQRPatterns(this.currentOptions()),
  );
  protected readonly symbolLabel = (symbol: PlaygroundSymbol): string =>
    symbol === 'micro'
      ? 'Micro QR code'
      : symbol === 'rmqr'
        ? 'Rectangular Micro QR (rMQR) code'
        : 'QR code (default)';
  protected readonly rmqrVersionLabel = (
    version: QRCodeRMQRVersion | QRCodeRMQRHeight | undefined,
  ): string =>
    version === undefined
      ? 'Auto (fewest modules)'
      : version.includes('x')
        ? version
        : `${version.slice(1)} modules high`;

  protected setSymbol(symbol: PlaygroundSymbol): void {
    this.updateQrOptions(
      playgroundSymbolPatch(this.currentOptions(), symbol, this.standardQuietZone()),
    );
  }
}
