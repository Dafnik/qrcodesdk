import {type Signal, computed, linkedSignal} from '@angular/core';

/** A switch that enables a group of optional style options. */
export interface OverrideSwitch {
  readonly checked: Signal<boolean>;
  /** Turns the switch on or off. Turning it off clears the group's options. */
  set(enabled: boolean): void;
}

/**
 * Creates a switch seeded from whether any option of the group is set. It follows the options only
 * when that changes, so turning it on before choosing a value survives edits to other options.
 */
export function createOverrideSwitch(
  hasOptions: () => boolean,
  clearOptions: () => void,
): OverrideSwitch {
  const hasAnyOption = computed(hasOptions);
  const checked = linkedSignal(() => hasAnyOption());
  return {
    checked: checked.asReadonly(),
    set(enabled) {
      checked.set(enabled);
      if (!enabled && hasAnyOption()) clearOptions();
    },
  };
}
