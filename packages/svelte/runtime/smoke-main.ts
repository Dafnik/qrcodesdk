import {mount} from 'svelte';

import {
  type QRCodeBuilder,
  QRCodeError,
  type QRCodeErrorCode,
  type QRCodeMatrix,
  QRCodeSVG,
  qrcode,
} from '@qrcodesdk/svelte';

import App from './smoke-consumer.svelte';

const target = document.querySelector<HTMLDivElement>('#app');

if (!target) {
  throw new Error('Expected the Svelte consumer root element');
}

mount(App, {target});

const oversized = 'A'.repeat(8000);

function validate(builder: QRCodeBuilder): QRCodeMatrix | QRCodeErrorCode {
  try {
    return builder.matrix();
  } catch (error) {
    if (error instanceof QRCodeError) return error.code;
    throw error;
  }
}

function show(testId: string, text: string) {
  const element = document.createElement('p');
  element.dataset['testid'] = testId;
  element.textContent = text;
  target!.append(element);
}

show('validation-error', String(validate(qrcode(oversized))));
// `<svelte:boundary>` needs Svelte 5.3, so catch the error from `mount()`.
try {
  mount(QRCodeSVG, {target, props: {payload: oversized}});
} catch (error) {
  if (!(error instanceof QRCodeError)) throw error;
  show('component-error', error.code);
}
