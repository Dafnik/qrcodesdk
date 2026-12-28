import {ScrollingModule} from '@angular/cdk/scrolling';
import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';

import {NgIcon, provideIcons} from '@ng-icons/core';
import {lucideScanQrCode, lucideSearch, lucideX} from '@ng-icons/lucide';
import {HlmBadge} from '@spartan-ng/helm/badge';
import {HlmButton} from '@spartan-ng/helm/button';
import {HlmInput} from '@spartan-ng/helm/input';
import {HlmNativeSelectImports} from '@spartan-ng/helm/native-select';
import {HlmProgressImports} from '@spartan-ng/helm/progress';

import {type DevFixture, describeMatrix} from '../fixtures/fixture-catalog';
import {DECODERS, type DecoderId, decoderLabel} from '../rendering/decode';
import {DecodeResults, resultKey} from '../state/decode-results';
import {DevToolsState, TILE_SIZES} from '../state/dev-tools-state';
import {QRTile} from './qr-tile';

type StatusFilter = 'all' | 'fail' | 'known-fail' | 'pass' | 'unchecked';

/** Row padding (py-3) plus the tile footer and gap. */
const ROW_CHROME = 24 + 30;
/**
 * Characters kept on each side of the ellipsis in long payload previews. Sized so the preview,
 * including the character count, fits the three clamped lines of the 18rem fixture column.
 */
const PAYLOAD_PREVIEW_EDGE_LENGTH = 44;

@Component({
  selector: 'app-results-view',
  imports: [
    ScrollingModule,
    QRTile,
    HlmBadge,
    HlmButton,
    HlmInput,
    HlmNativeSelectImports,
    HlmProgressImports,
    NgIcon,
  ],
  providers: [provideIcons({lucideScanQrCode, lucideSearch, lucideX})],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {class: 'flex min-h-0 min-w-0 flex-1 flex-col'},
  template: `
    @if (state.currentRun(); as run) {
      <div class="border-border flex flex-wrap items-center gap-2 border-b px-4 py-2">
        <div class="relative w-64">
          <ng-icon
            class="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
            name="lucideSearch" />
          <input
            class="ps-8"
            [value]="search()"
            (input)="search.set($any($event.target).value)"
            aria-label="Filter fixtures by name"
            hlmInput
            placeholder="Filter by name…"
            type="search" />
        </div>

        @if (state.decode()) {
          <hlm-native-select
            class="w-44"
            [value]="statusFilter()"
            (valueChange)="statusFilter.set($any($event))"
            aria-label="Filter by decode status">
            <option hlmNativeSelectOption value="all">All rows</option>
            <option hlmNativeSelectOption value="fail">With failures</option>
            <option hlmNativeSelectOption value="known-fail">With known failures</option>
            <option hlmNativeSelectOption value="pass">All passed</option>
            <option hlmNativeSelectOption value="unchecked">Not fully checked</option>
          </hlm-native-select>
        }

        <span class="text-muted-foreground text-sm">
          {{ rows().length }} / {{ run.fixtures.length }} fixtures ·
          {{ run.renderers.length }} renderers
        </span>

        @if (state.decode()) {
          <div class="ms-auto flex flex-wrap items-center gap-2">
            @for (decoder of state.decoders(); track decoder) {
              @let counts = results.summary()[decoder];
              <span class="text-xs font-medium">{{ decoderLabel(decoder) }}</span>
              <span class="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" hlmBadge>
                {{ counts.pass }} pass
              </span>
              <span hlmBadge variant="destructive">{{ counts.fail }} fail</span>
              <span class="text-amber-700 dark:text-amber-400" hlmBadge variant="outline">
                {{ counts['known-fail'] }} known
              </span>
              @if (counts.error > 0) {
                <span hlmBadge variant="destructive">{{ counts.error }} not decoded</span>
              }
              <span class="text-muted-foreground text-xs">
                {{ results.checked(decoder) }} / {{ totalRenders() }} checked
              </span>
            }

            @if (results.unavailable()) {
              <span
                class="text-destructive text-xs"
                role="alert"
                title="The decode workers could not start. Press Decode all or Run to try again.">
                Decoding unavailable
              </span>
            }

            @if (results.bulkProgress(); as progress) {
              <hlm-progress class="w-32" [value]="progress.done" [max]="progress.total">
                <hlm-progress-indicator />
              </hlm-progress>
              <button (click)="results.cancelDecodeAll()" hlmBtn size="sm" variant="outline">
                <ng-icon name="lucideX" />
                Cancel
              </button>
            } @else {
              <button
                [disabled]="allChecked()"
                (click)="results.decodeAll(run.fixtures, run.renderers, state.decoders())"
                hlmBtn
                size="sm"
                variant="outline">
                <ng-icon name="lucideScanQrCode" />
                Decode all
              </button>
            }
          </div>
        }
      </div>

      @if (rows().length === 0) {
        <p class="text-muted-foreground p-8 text-sm">No fixtures match the filters.</p>
      }

      <cdk-virtual-scroll-viewport
        class="min-h-0 flex-1"
        [itemSize]="rowHeight()"
        [maxBufferPx]="rowHeight() * 6"
        [minBufferPx]="rowHeight() * 3">
        <div
          class="border-border flex w-max min-w-full gap-4 border-b px-4 py-3"
          *cdkVirtualFor="let fixture of rows(); trackBy: trackById"
          [style.height.px]="rowHeight()">
          <div class="flex w-72 shrink-0 flex-col gap-1 overflow-hidden">
            <span class="truncate font-mono text-sm font-medium" [title]="fixture.name">
              {{ fixture.name }}
            </span>
            <div class="flex flex-wrap gap-1">
              <span hlmBadge variant="secondary">{{ fixture.category }}</span>
              @for (issue of knownIssues(fixture); track issue.decoder) {
                <span
                  class="text-amber-700 dark:text-amber-400"
                  [title]="issue.message"
                  hlmBadge
                  variant="outline">
                  known {{ issue.label }} issue
                </span>
              }
            </div>
            <span class="text-muted-foreground text-xs">{{ matrix(fixture) }}</span>
            <span
              class="text-muted-foreground line-clamp-3 font-mono text-xs break-all"
              [title]="
                fixture.payload.length > 500
                  ? fixture.payload.length + ' characters'
                  : fixture.payload
              ">
              {{ payloadPreview(fixture) }}
            </span>
          </div>
          @for (renderer of run.renderers; track renderer) {
            <app-qr-tile [fixture]="fixture" [renderer]="renderer" [size]="tileSize()" />
          }
        </div>
      </cdk-virtual-scroll-viewport>
    } @else {
      <div class="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-2 p-8">
        <p class="text-foreground text-lg font-medium">Nothing rendered yet</p>
        <p class="max-w-md text-center text-sm">
          Pick fixtures and renderers in the sidebar, then press Run. Large selections such as all
          combinations render lazily while you scroll.
        </p>
      </div>
    }
  `,
})
export class ResultsView {
  protected readonly state = inject(DevToolsState);
  protected readonly results = inject(DecodeResults);

  protected readonly search = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly tileSize = computed(() => TILE_SIZES[this.state.tileSize()]);
  protected readonly rowHeight = computed(() => this.tileSize() + ROW_CHROME);

  protected readonly totalRenders = computed(() => {
    const run = this.state.currentRun();
    return run ? run.fixtures.length * run.renderers.length : 0;
  });

  protected readonly allChecked = computed(() =>
    this.state.decoders().every((decoder) => this.results.checked(decoder) >= this.totalRenders()),
  );

  protected readonly rows = computed<readonly DevFixture[]>(() => {
    const run = this.state.currentRun();
    if (!run) return [];
    const terms = this.search().trim().toLowerCase().split(/\s+/u).filter(Boolean);
    const status = this.state.decode() ? this.statusFilter() : 'all';
    if (status !== 'all') this.results.version();

    return run.fixtures.filter((fixture) => {
      if (terms.length > 0) {
        const haystack = `${fixture.category}/${fixture.name}`.toLowerCase();
        if (!terms.every((term) => haystack.includes(term))) return false;
      }
      if (status === 'all') return true;

      const decoders = this.state.decoders();
      const statuses = run.renderers.flatMap((renderer) =>
        decoders.map((decoder) => this.results.get(resultKey(fixture, renderer, decoder))?.status),
      );
      switch (status) {
        case 'fail':
        case 'known-fail':
          return statuses.includes(status);
        case 'pass':
          return statuses.every((value) => value === 'pass');
        case 'unchecked':
          return statuses.includes(undefined) || statuses.includes('error');
      }
    });
  });

  protected readonly trackById = (_index: number, fixture: DevFixture) => fixture.id;

  protected readonly decoderLabel = decoderLabel;

  protected knownIssues(
    fixture: DevFixture,
  ): readonly {readonly decoder: DecoderId; readonly label: string; readonly message: string}[] {
    return DECODERS.flatMap(({id, label}) => {
      const message = fixture.knownDecodeIssues?.[id];
      return message === undefined ? [] : [{decoder: id, label, message}];
    });
  }

  protected matrix(fixture: DevFixture): string {
    return fixture.matrixDescription ?? describeMatrix(fixture.matrix);
  }

  protected payloadPreview(fixture: DevFixture): string {
    const {payload} = fixture;
    if (payload === '') return '(empty payload)';
    // Code points, so multi-byte characters such as emoji are never split.
    const characters = Array.from(payload);
    if (characters.length <= PAYLOAD_PREVIEW_EDGE_LENGTH * 2 + 1) return payload;
    const start = characters.slice(0, PAYLOAD_PREVIEW_EDGE_LENGTH).join('');
    const end = characters.slice(-PAYLOAD_PREVIEW_EDGE_LENGTH).join('');
    return `${start}…${end} (${characters.length} chars)`;
  }
}
