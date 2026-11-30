import {Component, input, output} from '@angular/core';

import {HlmLabelImports} from '@spartan-ng/helm/label';
import {HlmSwitchImports} from '@spartan-ng/helm/switch';

/** A card whose switch enables the projected style controls. */
@Component({
  selector: 'playground-override-card',
  imports: [HlmLabelImports, HlmSwitchImports],
  host: {
    class:
      'border-input data-[checked=true]:border-primary/50 relative flex w-full items-start gap-2 rounded-md border shadow-xs outline-none',
    '[attr.data-checked]': 'checked() ? "true" : "false"',
  },
  template: `
    <label
      class="grid w-full gap-2 p-4 has-data-[disabled=true]:cursor-not-allowed has-data-[disabled=true]:opacity-70"
      [for]="inputId()"
      hlmLabel>
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm leading-4">{{ label() }}</span>
        <hlm-switch
          [checked]="checked()"
          [inputId]="inputId()"
          (checkedChange)="checkedChange.emit($event)" />
      </div>

      <ng-content />
    </label>
  `,
})
export class PlaygroundOverrideCard {
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly checked = input(false);
  readonly checkedChange = output<boolean>();
}
