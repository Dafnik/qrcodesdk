import {defineComponent, h, ref} from 'vue';

import {QRCodeCanvasRenderer, type QRCodeCanvasRendererOptions} from '@qrcodesdk/browser';

import {unwrap} from './attempt';
import {qrcodeProps, renderIntoHost, useQRCode, withoutManagedContentAttributes} from './component';
import type {QRCodeBaseProps, QRCodeComponent, QRCodeComponentOptions} from './types';

export type QRCodeCanvasOptions = QRCodeComponentOptions<QRCodeCanvasRendererOptions>;
export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export const QRCodeCanvas: QRCodeComponent<QRCodeCanvasProps> = /* @__PURE__ */ defineComponent({
  name: 'QRCodeCanvas',
  inheritAttrs: false,
  props: qrcodeProps<QRCodeCanvasOptions>(),
  setup(props, {attrs}) {
    const container = ref<HTMLDivElement>();
    const {builder, renderer} = useQRCode(props, QRCodeCanvasRenderer);

    renderIntoHost(container, () => builder.value.render(unwrap(renderer.value)));

    return () => h('div', {...withoutManagedContentAttributes(attrs), ref: container});
  },
});
