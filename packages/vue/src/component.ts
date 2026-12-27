import {type PropType, type Ref, computed, watchPostEffect} from 'vue';

import {
  type QRCodeMatrixOptions,
  type QRCodePayload,
  type QRCodeRenderer,
  qrcode,
} from '@qrcodesdk/core';
import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

import {attempt} from './attempt';

/** The props of every component. Other attributes apply to the component host. */
export function qrcodeProps<TOptions>() {
  return {
    payload: {
      type: [String, Number] as PropType<QRCodePayload>,
      required: true,
    },
    options: Object as PropType<TOptions>,
  } as const;
}

/**
 * Creates the QR code builder and renderer of a component. Each part of the options keeps its
 * identity while it stays equal by value, so new but equal options objects do not re-encode the QR
 * code or recreate its renderer. Options mutated in place still count as changed.
 */
export function useQRCode<TOptions extends {readonly matrix?: QRCodeMatrixOptions}, TOutput>(
  props: {readonly payload: QRCodePayload; readonly options?: TOptions},
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<TOutput>,
) {
  const split = createQRCodeOptionsSplitter<TOptions>();
  const options = computed(() => split(props.options));
  return {
    builder: computed(() => qrcode(props.payload).options(options.value[0])),
    renderer: computed(() => attempt(() => createRenderer(options.value[1]))),
  };
}

/** Renders an element into the component host after every change, in the browser only. */
export function renderIntoHost(host: Ref<HTMLElement | undefined>, render: () => Element): void {
  watchPostEffect(() => {
    const element = host.value;
    if (!element) return;

    // Cleared first, so a failed render does not leave the previous QR code in place.
    element.replaceChildren();
    element.append(render());
  });
}

/** Removes attributes that would replace the rendered QR code. */
export function withoutManagedContentAttributes(
  attributes: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const safeAttributes = {...attributes};
  delete safeAttributes['innerHTML'];
  delete safeAttributes['innerText'];
  delete safeAttributes['textContent'];
  return safeAttributes;
}
