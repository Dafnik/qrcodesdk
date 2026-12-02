import {Component, input, output} from '@angular/core';
import {FormsModule} from '@angular/forms';

import {HlmFieldImports} from '@spartan-ng/helm/field';
import {HlmSelectImports} from '@spartan-ng/helm/select';

import {PLAYGROUND_SHAPES, type PlaygroundShape} from '../playground-style.ts';
import {sentenceCase} from './sentence-case.ts';

/** A labeled select of the playground shapes that shows "Auto" while no shape is set. */
@Component({
  selector: 'playground-shape-select',
  imports: [FormsModule, HlmFieldImports, HlmSelectImports],
  host: {class: 'block'},
  template: `
    <div hlmField>
      <label [for]="selectId()" hlmFieldLabel>{{ label() }}</label>
      <hlm-select
        [disabled]="disabled()"
        [itemToString]="sentenceCase"
        [ngModel]="value()"
        (ngModelChange)="valueChange.emit($event)">
        <hlm-select-trigger class="w-full" [buttonId]="selectId()">
          <hlm-select-value placeholder="Auto" />
        </hlm-select-trigger>
        <hlm-select-content *hlmSelectPortal>
          <hlm-select-group>
            <hlm-select-label>{{ groupLabel() }}</hlm-select-label>
            @for (shape of SHAPES; track shape) {
              <hlm-select-item [value]="shape">{{ sentenceCase(shape) }}</hlm-select-item>
            }
          </hlm-select-group>
        </hlm-select-content>
      </hlm-select>
    </div>
  `,
})
export class PlaygroundShapeSelect {
  readonly selectId = input.required<string>();
  readonly label = input.required<string>();
  readonly groupLabel = input.required<string>();
  readonly value = input<PlaygroundShape | undefined>();
  readonly disabled = input(false);
  readonly valueChange = output<PlaygroundShape>();

  protected readonly SHAPES = PLAYGROUND_SHAPES;
  protected readonly sentenceCase = sentenceCase;
}
