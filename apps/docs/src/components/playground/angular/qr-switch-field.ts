import {Component, input, output} from '@angular/core';

import {HlmFieldImports} from '@spartan-ng/helm/field';
import {HlmSwitchImports} from '@spartan-ng/helm/switch';

/** A bordered switch with a label and a projected description. */
@Component({
  selector: 'qr-switch-field',
  imports: [HlmFieldImports, HlmSwitchImports],
  host: {class: 'block'},
  template: `
    <label class="border-input rounded-md border p-4" [for]="inputId()" hlmField>
      <div class="flex items-center justify-between gap-4">
        <div class="grid gap-1">
          <span hlmFieldLabel>{{ label() }}</span>
          <p hlmFieldDescription><ng-content /></p>
        </div>
        <hlm-switch
          [checked]="checked()"
          [inputId]="inputId()"
          (checkedChange)="checkedChange.emit($event)" />
      </div>
    </label>
  `,
})
export class QrSwitchField {
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly checked = input(false);
  readonly checkedChange = output<boolean>();
}
