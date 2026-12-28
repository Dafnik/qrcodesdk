import {mockCanvasRendering} from '@repo/core-testing';
import {mount} from '@vue/test-utils';
import {beforeEach, describe, expect, expectTypeOf, test, vi} from 'vite-plus/test';
import {reactive, ref} from 'vue';

import {qrcode} from '@qrcodesdk/core';

import * as vueApi from '../src';

type QRCodeDownloadHandle = import('../src').QRCodeDownloadHandle;
type QRCodeSVGProps = import('../src/QRCodeSVG').QRCodeSVGProps;

describe('Vue QR code component API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  test('includes wrapper attributes', () => {
    expectTypeOf<'id' extends keyof QRCodeSVGProps ? true : false>().toEqualTypeOf<true>();
    expectTypeOf<'onClick' extends keyof QRCodeSVGProps ? true : false>().toEqualTypeOf<true>();
  });

  test('exposes SVG and image download handles', () => {
    const svg = mount(vueApi.QRCodeSVG, {props: {payload: 'HELLO'}});
    const image = mount(vueApi.QRCodePNG, {props: {payload: 'HELLO'}});

    expect(svg.vm.download).toBeTypeOf('function');
    expect(image.vm.download).toBeTypeOf('function');
  });

  // The installed-package tests check the published types with every supported Vue version.
  test('types the download method of every instance except Canvas', () => {
    expectTypeOf<InstanceType<typeof vueApi.QRCodeSVG>>().toExtend<QRCodeDownloadHandle>();
    expectTypeOf<InstanceType<typeof vueApi.QRCodePNG>>().toExtend<QRCodeDownloadHandle>();
    expectTypeOf<InstanceType<typeof vueApi.QRCodeWebP>>().toExtend<QRCodeDownloadHandle>();
    expectTypeOf<InstanceType<typeof vueApi.QRCodeGIF>>().toExtend<QRCodeDownloadHandle>();
    expectTypeOf<InstanceType<typeof vueApi.QRCodeJPEG>>().toExtend<QRCodeDownloadHandle>();
    expectTypeOf<InstanceType<typeof vueApi.QRCodeCanvas>>().not.toHaveProperty('download');
  });

  test('re-exports the payload helpers', () => {
    const payload = vueApi.wifiPayload({ssid: 'Office', password: 'secret'});
    const wrapper = mount(vueApi.QRCodeSVG, {props: {payload}});

    expect(payload).toBe('WIFI:T:WPA;S:Office;P:secret;;');
    expect(wrapper.html()).toContain('<svg');
  });

  test('renders a Micro QR code through the matrix options', () => {
    const wrapper = mount(vueApi.QRCodeSVG, {
      props: {payload: '12345', options: {matrix: {symbol: vueApi.microQR()}}},
    });

    expect(wrapper.html()).toContain('viewBox="0 0 17 17"');
  });

  test('renders an rMQR code through the matrix options', () => {
    const wrapper = mount(vueApi.QRCodeSVG, {
      props: {payload: '12345', options: {matrix: {symbol: vueApi.rMQR()}}},
    });

    expect(wrapper.html()).toContain('viewBox="0 0 31 15"');
  });

  test('keeps factory images valid inside deep reactive options', async () => {
    const options = reactive<vueApi.QRCodeSVGOptions>({
      centerImage: vueApi.svgCenterImage('data:image/png;base64,a'),
    });
    const wrapper = mount(vueApi.QRCodeSVG, {props: {payload: 'reactive image', options}});
    expect(wrapper.find('image').attributes('href')).toBe('data:image/png;base64,a');
    await wrapper.setProps({
      options: reactive<vueApi.QRCodeSVGOptions>({
        centerImage: vueApi.svgCenterImage('data:image/png;base64,b'),
      }),
    });
    expect(wrapper.find('image').attributes('href')).toBe('data:image/png;base64,b');
    wrapper.unmount();
  });

  test('accepts the Kanji table inside deep reactive options', () => {
    const payload = '東京タワー';
    const markup = (options: vueApi.QRCodeSVGOptions) =>
      mount(vueApi.QRCodeSVG, {props: {payload, options}}).html();
    const expected = markup({matrix: {kanji: vueApi.kanji}});

    expect(expected).not.toBe(markup({}));
    expect(markup(reactive({matrix: {kanji: vueApi.kanji}}))).toBe(expected);
    expect(markup(ref({matrix: {kanji: vueApi.kanji}}).value)).toBe(expected);
    expect(
      qrcode(payload)
        .options(reactive({kanji: vueApi.kanji}))
        .matrix(),
    ).toEqual(qrcode(payload).options({kanji: vueApi.kanji}).matrix());
  });
});
