import {computed, defineComponent, h} from 'vue';

import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
import {type QRCodeSVGOptions, QRCodeSVGRenderer} from '@qrcodesdk/core';

import {attempt, unwrap} from './attempt';
import {qrcodeProps, useQRCode, withoutManagedContentAttributes} from './component';
import type {QRCodeBaseProps, QRCodeDownloadHandle} from './types';

export type QRCodeSVGProps = QRCodeBaseProps<QRCodeSVGOptions>;

export const QRCodeSVG = /* @__PURE__ */ defineComponent({
  name: 'QRCodeSVG',
  inheritAttrs: false,
  props: qrcodeProps<QRCodeSVGOptions>(),
  setup(props, {attrs, expose}) {
    const {builder, renderer} = useQRCode(props, QRCodeSVGRenderer);
    const svg = computed(() => attempt(() => builder.value.render(unwrap(renderer.value))));

    const handle: QRCodeDownloadHandle = {
      download(filename?: string) {
        if (typeof document === 'undefined') return;

        builder.value.render(
          QRCodeDownloadSVGRenderer({renderer: unwrap(renderer.value), filename}),
        );
      },
    };
    expose(handle);

    return () =>
      h('div', {...withoutManagedContentAttributes(attrs), innerHTML: unwrap(svg.value)});
  },
});
