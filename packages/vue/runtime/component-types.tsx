// Only type-checked, never rendered. Component types that fall back to `any` accept every invalid
// line, so its unused `expect-error` directive fails the check.
import {type Component, createApp, defineComponent, h, ref} from 'vue';

import {
  QRCodeCanvas,
  type QRCodeDownloadHandle,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
} from '@qrcodesdk/vue';

declare module 'vue' {
  interface GlobalComponents {
    GlobalQRCode: typeof QRCodeSVG;
  }
}

export const elements = [
  <QRCodeSVG
    id="qrcode"
    payload="HELLO"
    options={{accessibility: {ariaLabel: 'QR code'}}}
    class="qrcode"
    style={{color: 'red'}}
    data-test="qrcode"
    onClick={(event: MouseEvent) => event.clientX}
  />,
  // @ts-expect-error The payload is required.
  <QRCodeSVG />,
  // @ts-expect-error The payload must be a string or number.
  <QRCodeSVG payload={{}} />,
  // @ts-expect-error SVG options have no alternative text.
  <QRCodeSVG payload="HELLO" options={{accessibility: {alt: 'QR code'}}} />,
  // @ts-expect-error The component replaces its content.
  <QRCodeSVG payload="HELLO" innerHTML="" />,
];

export const renderCalls = [
  h(QRCodeSVG, {
    payload: 1,
    options: {accessibility: {ariaLabel: 'QR code'}},
    id: 'qrcode',
    class: ['qrcode'],
    style: {color: 'red'},
    'data-test': 'qrcode',
    onClick: [() => {}, () => {}],
  }),
  // @ts-expect-error The payload is required.
  h(QRCodeSVG, {}),
  // @ts-expect-error The payload must be a string or number.
  h(QRCodeSVG, {payload: {}}),
  // @ts-expect-error SVG options have no alternative text.
  h(QRCodeSVG, {payload: 'HELLO', options: {accessibility: {alt: 'QR code'}}}),
  // @ts-expect-error The payload must be a string or number.
  h(QRCodeCanvas, {payload: true}),
];

export const components: Component[] = [QRCodeSVG, QRCodePNG, QRCodeCanvas];
createApp(QRCodeSVG, {payload: 'HELLO'}).component('GlobalQRCode', QRCodeSVG);
defineComponent({components: {QRCodeSVG}, extends: QRCodeSVG});

export function useInstances(
  svg: InstanceType<typeof QRCodeSVG>,
  png: InstanceType<typeof QRCodePNG>,
  webp: InstanceType<typeof QRCodeWebP>,
  gif: InstanceType<typeof QRCodeGIF>,
  jpeg: InstanceType<typeof QRCodeJPEG>,
  canvas: InstanceType<typeof QRCodeCanvas>,
) {
  const handle = ref<QRCodeDownloadHandle | null>(null);
  for (const instance of [svg, png, webp, gif, jpeg]) {
    handle.value = instance;
    instance.download();
    instance.download('qrcode');
  }
  const payload: string | number = svg.$props.payload;

  // @ts-expect-error The filename must be a string.
  svg.download(1);
  // @ts-expect-error Attributes are not instance properties.
  void svg.id;
  // @ts-expect-error A Canvas has no download.
  canvas.download();
  // @ts-expect-error A Canvas has no download.
  handle.value = canvas;

  return payload;
}
