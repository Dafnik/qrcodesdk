import {defineComponent, h, ref} from 'vue';

import {type QRCodeCanvasOptions, QRCodeCanvasRenderer} from '@qrcodesdk/browser';

import {qrcodeProps, renderIntoHost, useQRCode, withoutManagedContentAttributes} from './component';
import type {QRCodeBaseProps} from './types';

export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export const QRCodeCanvas = /* @__PURE__ */ defineComponent({
  name: 'QRCodeCanvas',
  inheritAttrs: false,
  props: qrcodeProps<QRCodeCanvasOptions>(),
  setup(props, {attrs}) {
    const container = ref<HTMLDivElement>();
    const {builder, renderer} = useQRCode(props, QRCodeCanvasRenderer);

    renderIntoHost(container, () => builder.value.render(renderer.value));

    return () => h('div', {...withoutManagedContentAttributes(attrs), ref: container});
  },
});
