import {createApp, defineComponent, h, onErrorCaptured, ref, version} from 'vue';

import {
  type QRCodeBuilder,
  QRCodeCanvas,
  QRCodeError,
  type QRCodeErrorCode,
  QRCodeJPEG,
  type QRCodeMatrix,
  QRCodePNG,
  QRCodeSVG,
  kanji,
  qrcode,
} from '@qrcodesdk/vue';

const options = {style: {moduleSize: 2, quietZone: 1}};
// Kanji mode fits this payload into version 1; UTF-8 octets would need version 2.
const kanjiOptions = {...options, matrix: {kanji}};
const imageOptions = {
  ...options,
  accessibility: {
    alt: 'Framework runtime QR code',
    ariaLabel: 'Framework runtime QR code',
  },
};

const oversized = 'A'.repeat(8000);

function validate(builder: QRCodeBuilder): QRCodeMatrix | QRCodeErrorCode {
  try {
    return builder.matrix();
  } catch (error) {
    if (error instanceof QRCodeError) return error.code;
    throw error;
  }
}

const InvalidQRCode = defineComponent(() => {
  const code = ref<QRCodeErrorCode>();
  onErrorCaptured((error) => {
    if (!(error instanceof QRCodeError)) return;
    code.value = error.code;
    return false;
  });
  return () => code.value ?? h(QRCodeSVG, {payload: oversized});
});

createApp({
  render: () =>
    h('main', [
      h('p', {'data-testid': 'framework-version'}, `Vue ${version}`),
      h('section', {'data-testid': 'qrcode-svg'}, [h(QRCodeSVG, {payload: 'HELLO', options})]),
      h('section', {'data-testid': 'qrcode-image'}, [
        h(QRCodePNG, {payload: 'HELLO', options: imageOptions}),
      ]),
      h('section', {'data-testid': 'qrcode-jpeg'}, [
        h(QRCodeJPEG, {payload: 'HELLO', options: imageOptions}),
      ]),
      h('section', {'data-testid': 'qrcode-canvas'}, [
        h(QRCodeCanvas, {payload: 'HELLO', options}),
      ]),
      h('section', {'data-testid': 'qrcode-kanji-svg'}, [
        h(QRCodeSVG, {payload: '東京タワー', options: kanjiOptions}),
      ]),
      h('p', {'data-testid': 'validation-error'}, String(validate(qrcode(oversized)))),
      h('section', {'data-testid': 'component-error'}, [h(InvalidQRCode)]),
    ]),
}).mount('#app');
