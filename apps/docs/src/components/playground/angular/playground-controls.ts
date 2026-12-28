import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';

import {NANOSTORES, NanostoresService} from '@nanostores/angular';
import {NgIcon, provideIcons} from '@ng-icons/core';
import {lucideRotateCcw} from '@ng-icons/lucide';
import {HlmAccordionImports} from '@spartan-ng/helm/accordion';
import {HlmButtonImports} from '@spartan-ng/helm/button';
import {HlmFieldImports} from '@spartan-ng/helm/field';
import {HlmInputImports} from '@spartan-ng/helm/input';

import {DEFAULT_BACKGROUND, DEFAULT_FOREGROUND} from '../../../utils/qrcode-values.ts';
import {suppressInitialTransitions} from '../../angular/suppress-initial-transitions.ts';
import {resetCliOptions} from '../cli-playground.ts';
import {
  DEFAULT_JPEG_QUALITY,
  type PlaygroundOptions,
  playgroundOpenSections,
  playgroundOptions,
  resetQrOptions,
  setPlaygroundSectionOpen,
  updateQrOptions,
} from '../playground-options.ts';
import {CliPlaygroundControls} from './cli-playground-controls.ts';
import {PlaygroundImageControls} from './image-controls.ts';
import {createOverrideSwitch} from './override-switch.ts';
import {
  DARK_COLOR_PRESETS,
  LIGHT_COLOR_PRESETS,
  PlaygroundColorInput,
} from './playground-color-input.ts';
import {PlaygroundOverrideCard} from './playground-override-card.ts';
import {PlaygroundShapeSelect} from './playground-shape-select.ts';
import {PlaygroundPresetControls} from './preset-controls.ts';
import {QrEncodingControls, QrMatrixControls} from './qr-matrix-controls.ts';

@Component({
  template: `
    <div class="grid gap-4">
      <div class="flex items-center justify-between gap-4">
        <!-- The page hides Starlight's title, so this is the page heading (see PageTitle.astro). -->
        <h1 class="text-foreground m-0 text-3xl leading-tight" id="_top">Playground</h1>
        <button (click)="resetOptions()" type="button" hlmBtn variant="outline">
          Reset
          <ng-icon name="lucideRotateCcw" />
        </button>
      </div>
      @if (currentOptions().packageName === 'cli') {
        <cli-playground-controls />
      } @else {
        <qr-matrix-controls />
        @if (currentOptions().output === 'jpeg') {
          <div hlmField>
            <div class="flex items-center justify-between gap-4">
              <label hlmFieldLabel for="jpegQuality">JPEG quality</label>
              <output class="text-sm tabular-nums" for="jpegQuality">{{ jpegQuality() }}</output>
            </div>
            <input
              class="accent-primary w-full"
              id="jpegQuality"
              [ngModel]="jpegQuality()"
              (ngModelChange)="updateQrOptions({quality: $event})"
              type="range"
              min="1"
              max="100"
              step="1" />
            <p hlmFieldDescription>
              Lower quality makes smaller files but blurs module edges. Defaults to
              {{ DEFAULT_JPEG_QUALITY }}.
            </p>
          </div>
        }
        <div class="grid gap-4 md:grid-cols-2">
          <div hlmField>
            <label hlmFieldLabel for="darkColor">Dark color</label>
            <playground-color-input
              [presets]="DARK_COLOR_PRESETS"
              [color]="foreground()"
              (colorChange)="updateQrOptions({foreground: $event})"
              buttonId="darkColor"
              label="Dark color" />
          </div>

          <div hlmField>
            <label hlmFieldLabel for="lightColor">Light color</label>
            <playground-color-input
              [presets]="LIGHT_COLOR_PRESETS"
              [color]="background()"
              (colorChange)="updateQrOptions({background: $event})"
              buttonId="lightColor"
              label="Light color" />
          </div>
        </div>

        <playground-preset-controls />

        <hlm-accordion type="multiple">
          <hlm-accordion-item
            class="border-b-muted-foreground"
            [isOpened]="openSections().includes('image')"
            (openedChange)="setPlaygroundSectionOpen('image', $event)">
            <hlm-accordion-trigger class="w-full text-nowrap" triggerClass="w-full">
              Center image
            </hlm-accordion-trigger>
            <hlm-accordion-content>
              <playground-image-controls />
            </hlm-accordion-content>
          </hlm-accordion-item>
          <hlm-accordion-item
            class="border-b-muted-foreground"
            [isOpened]="openSections().includes('styling')"
            (openedChange)="setPlaygroundSectionOpen('styling', $event)">
            <hlm-accordion-trigger class="w-full text-nowrap" triggerClass="w-full">
              Advanced styling
            </hlm-accordion-trigger>
            <hlm-accordion-content>
              <div class="grid gap-4 py-2 md:grid-cols-2">
                <playground-override-card
                  [checked]="overrideModules.checked()"
                  (checkedChange)="overrideModules.set($event)"
                  inputId="override-modules"
                  label="Modules">
                  <playground-shape-select
                    [disabled]="!overrideModules.checked()"
                    [value]="moduleShape()"
                    (valueChange)="updateQrOptions({moduleShape: $event})"
                    selectId="moduleShape"
                    label="Module shape"
                    groupLabel="Module shape" />
                </playground-override-card>
                <playground-override-card
                  [checked]="overrideFinder.checked()"
                  (checkedChange)="overrideFinder.set($event)"
                  inputId="override-finder"
                  label="Finder patterns">
                  <div class="grid gap-2 md:grid-cols-2">
                    <playground-shape-select
                      [disabled]="!overrideFinder.checked()"
                      [value]="finderRingShape()"
                      (valueChange)="updateQrOptions({finderRingShape: $event})"
                      selectId="finderRingShape"
                      label="Finder ring"
                      groupLabel="Finder ring shape" />
                    <playground-shape-select
                      [disabled]="!overrideFinder.checked()"
                      [value]="finderCenterShape()"
                      (valueChange)="updateQrOptions({finderCenterShape: $event})"
                      selectId="finderCenterShape"
                      label="Finder center"
                      groupLabel="Finder center shape" />
                    <div class="md:col-span-2" hlmField>
                      <label hlmFieldLabel for="finderColor">Finder color</label>
                      <playground-color-input
                        [presets]="DARK_COLOR_PRESETS"
                        [color]="finderColor()"
                        [disabled]="!overrideFinder.checked()"
                        (colorChange)="updateQrOptions({finderColor: $event})"
                        buttonId="finderColor"
                        label="Finder color" />
                    </div>
                  </div>
                </playground-override-card>
                <!-- Micro QR codes have no alignment patterns; rMQR codes style their finder
                     sub-pattern as one. -->
                @if (!currentOptions().micro || currentOptions().rmqr) {
                  <playground-override-card
                    [checked]="overrideAlignment.checked()"
                    (checkedChange)="overrideAlignment.set($event)"
                    inputId="override-alignment"
                    label="Alignment patterns">
                    <div class="grid gap-2 md:grid-cols-2">
                      <playground-shape-select
                        [disabled]="!overrideAlignment.checked()"
                        [value]="alignmentRingShape()"
                        (valueChange)="updateQrOptions({alignmentRingShape: $event})"
                        selectId="alignmentRingShape"
                        label="Alignment ring"
                        groupLabel="Alignment ring shape" />
                      <playground-shape-select
                        [disabled]="!overrideAlignment.checked()"
                        [value]="alignmentCenterShape()"
                        (valueChange)="updateQrOptions({alignmentCenterShape: $event})"
                        selectId="alignmentCenterShape"
                        label="Alignment center"
                        groupLabel="Alignment center shape" />
                      <div class="md:col-span-2" hlmField>
                        <label hlmFieldLabel for="alignmentColor">Alignment color</label>
                        <playground-color-input
                          [presets]="DARK_COLOR_PRESETS"
                          [color]="alignmentColor()"
                          [disabled]="!overrideAlignment.checked()"
                          (colorChange)="updateQrOptions({alignmentColor: $event})"
                          buttonId="alignmentColor"
                          label="Alignment color" />
                      </div>
                    </div>
                  </playground-override-card>
                }
              </div>
            </hlm-accordion-content>
          </hlm-accordion-item>
          <hlm-accordion-item
            class="border-b-muted-foreground"
            [isOpened]="openSections().includes('encoding')"
            (openedChange)="setPlaygroundSectionOpen('encoding', $event)">
            <hlm-accordion-trigger class="w-full text-nowrap" triggerClass="w-full">
              Advanced encoding
            </hlm-accordion-trigger>
            <hlm-accordion-content>
              <qr-encoding-controls class="block py-2" />
            </hlm-accordion-content>
          </hlm-accordion-item>
          <hlm-accordion-item
            class="border-b-muted-foreground"
            [isOpened]="openSections().includes('accessibility')"
            (openedChange)="setPlaygroundSectionOpen('accessibility', $event)">
            <hlm-accordion-trigger class="w-full text-nowrap" triggerClass="w-full">
              Accessibility
            </hlm-accordion-trigger>
            <hlm-accordion-content>
              <div class="grid gap-4 py-2 md:grid-cols-2">
                <div hlmField>
                  <label hlmFieldLabel for="alt">Alt</label>
                  <input
                    id="alt"
                    [ngModel]="currentOptions().alt"
                    (ngModelChange)="updateQrOptions({alt: $event})"
                    hlmInput />
                </div>
                <div hlmField>
                  <label hlmFieldLabel for="ariaLabel">aria-label</label>
                  <input
                    id="ariaLabel"
                    [ngModel]="currentOptions().ariaLabel"
                    (ngModelChange)="updateQrOptions({ariaLabel: $event})"
                    hlmInput />
                </div>
                <div hlmField>
                  <label hlmFieldLabel for="title">Title</label>
                  <input
                    id="title"
                    [ngModel]="currentOptions().title"
                    (ngModelChange)="updateQrOptions({title: $event})"
                    hlmInput />
                </div>
              </div>
            </hlm-accordion-content>
          </hlm-accordion-item>
        </hlm-accordion>
      }
    </div>
  `,
  providers: [{provide: NANOSTORES, useClass: NanostoresService}, provideIcons({lucideRotateCcw})],
  selector: 'playground-controls',
  imports: [
    HlmFieldImports,
    HlmInputImports,
    HlmAccordionImports,
    HlmButtonImports,
    NgIcon,
    FormsModule,
    PlaygroundColorInput,
    PlaygroundImageControls,
    QrMatrixControls,
    QrEncodingControls,
    CliPlaygroundControls,
    PlaygroundPresetControls,
    PlaygroundOverrideCard,
    PlaygroundShapeSelect,
  ],
})
export class PlaygroundControls {
  protected readonly updateQrOptions = updateQrOptions;
  protected readonly setPlaygroundSectionOpen = setPlaygroundSectionOpen;

  /** Reset the selected package's settings without discarding the other configuration. */
  protected resetOptions(): void {
    if (this.currentOptions().packageName === 'cli') resetCliOptions();
    else resetQrOptions();
  }
  private readonly nanostores = inject(NanostoresService);
  protected readonly currentOptions = toSignal(this.nanostores.useStore(playgroundOptions), {
    requireSync: true,
  });
  protected readonly openSections = toSignal(this.nanostores.useStore(playgroundOpenSections), {
    requireSync: true,
  });
  protected readonly foreground = computed(
    () => this.currentOptions().foreground ?? DEFAULT_FOREGROUND,
  );
  protected readonly background = computed(
    () => this.currentOptions().background ?? DEFAULT_BACKGROUND,
  );
  protected readonly moduleShape = computed(() => this.currentOptions().moduleShape ?? 'square');
  protected readonly finderRingShape = computed(
    () => this.currentOptions().finderRingShape ?? 'square',
  );
  protected readonly finderCenterShape = computed(
    () => this.currentOptions().finderCenterShape ?? 'square',
  );
  protected readonly finderColor = computed(
    () => this.currentOptions().finderColor ?? this.foreground(),
  );

  /**
   * Alignment patterns take the module shape until a part styles them. Inside the part, an unset
   * shape is square, so the selects show "Auto" only while no alignment option is set.
   */
  protected readonly alignmentRingShape = computed(
    () =>
      this.currentOptions().alignmentRingShape ??
      (hasAlignmentOptions(this.currentOptions()) ? 'square' : undefined),
  );
  protected readonly alignmentCenterShape = computed(
    () =>
      this.currentOptions().alignmentCenterShape ??
      (hasAlignmentOptions(this.currentOptions()) ? 'square' : undefined),
  );
  protected readonly alignmentColor = computed(
    () => this.currentOptions().alignmentColor ?? this.foreground(),
  );

  protected readonly overrideModules = createOverrideSwitch(
    () => this.currentOptions().moduleShape !== undefined,
    () => updateQrOptions({moduleShape: undefined}),
  );
  protected readonly overrideFinder = createOverrideSwitch(
    () => hasFinderOptions(this.currentOptions()),
    () =>
      updateQrOptions({
        finderRingShape: undefined,
        finderCenterShape: undefined,
        finderColor: undefined,
      }),
  );
  protected readonly overrideAlignment = createOverrideSwitch(
    () => hasAlignmentOptions(this.currentOptions()),
    () =>
      updateQrOptions({
        alignmentRingShape: undefined,
        alignmentCenterShape: undefined,
        alignmentColor: undefined,
      }),
  );

  protected readonly jpegQuality = computed(
    () => this.currentOptions().quality ?? DEFAULT_JPEG_QUALITY,
  );
  protected readonly DEFAULT_JPEG_QUALITY = DEFAULT_JPEG_QUALITY;
  protected readonly DARK_COLOR_PRESETS = DARK_COLOR_PRESETS;
  protected readonly LIGHT_COLOR_PRESETS = LIGHT_COLOR_PRESETS;

  constructor() {
    suppressInitialTransitions();
  }
}

function hasFinderOptions(options: PlaygroundOptions): boolean {
  return (
    options.finderRingShape !== undefined ||
    options.finderCenterShape !== undefined ||
    options.finderColor !== undefined
  );
}

function hasAlignmentOptions(options: PlaygroundOptions): boolean {
  return (
    options.alignmentRingShape !== undefined ||
    options.alignmentCenterShape !== undefined ||
    options.alignmentColor !== undefined
  );
}
