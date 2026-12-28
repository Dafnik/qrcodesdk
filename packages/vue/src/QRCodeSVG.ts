import {type VNodeRef, computed, defineComponent, h} from 'vue';

import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
import {QRCodeSVGRenderer, type QRCodeSVGRendererOptions} from '@qrcodesdk/core';

import {Failure, attempt, unwrap} from './attempt';
import {qrcodeProps, useQRCode, withoutManagedContentAttributes} from './component';
import type {
  QRCodeBaseProps,
  QRCodeComponent,
  QRCodeComponentOptions,
  QRCodeDownloadHandle,
} from './types';

export type QRCodeSVGOptions = QRCodeComponentOptions<QRCodeSVGRendererOptions>;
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

    // Not a reactive ref, because the render function reads it and would render again.
    let host: Element | null = null;
    const setHost: VNodeRef = (element) => {
      host = element as Element | null;
    };
    let failure: Failure | undefined;
    let failureCount = 0;

    return () => {
      const output = svg.value;
      if (output instanceof Failure) {
        // Other changes, such as a new class, render a failed QR code again. Its error throws once.
        if (output === failure) return null;

        failure = output;
        failureCount++;
        // Without an error handler, Vue rethrows during development and keeps the rendered element.
        // The new key replaces the element that is cleared here once the QR code renders again.
        host?.replaceChildren();
        throw output.error;
      }

      return h('div', {
        ...withoutManagedContentAttributes(attrs),
        key: failureCount,
        ref: setHost,
        innerHTML: output,
      });
    };
  },
}) as QRCodeComponent<QRCodeSVGProps, QRCodeDownloadHandle>;
