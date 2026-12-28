import {defineComponent, h, ref} from 'vue';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import type {QRCodeMatrixOptions, QRCodeRenderer} from '@qrcodesdk/core';

import {unwrap} from './attempt';
import {qrcodeProps, renderIntoHost, useQRCode, withoutManagedContentAttributes} from './component';
import type {QRCodeBaseProps, QRCodeComponent, QRCodeDownloadHandle} from './types';

/** Creates an image component for one image format, so each format loads only its own encoder. */
export function createQRCodeImageComponent<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
>(
  name: string,
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<HTMLImageElement>,
) {
  const component = defineComponent({
    name,
    inheritAttrs: false,
    props: qrcodeProps<TOptions>(),
    setup(props, {attrs, expose}) {
      const container = ref<HTMLDivElement>();
      const {builder, renderer} = useQRCode(props, createRenderer);

      renderIntoHost(container, () => builder.value.render(unwrap(renderer.value)));

      const handle: QRCodeDownloadHandle = {
        download(filename?: string) {
          if (typeof document === 'undefined') return;

          builder.value.render(
            QRCodeDownloadImageRenderer({renderer: unwrap(renderer.value), filename}),
          );
        },
      };
      expose(handle);

      return () => h('div', {...withoutManagedContentAttributes(attrs), ref: container});
    },
  });
  // TypeScript cannot compare the two component types while the options are generic.
  return component as unknown as QRCodeComponent<QRCodeBaseProps<TOptions>, QRCodeDownloadHandle>;
}
