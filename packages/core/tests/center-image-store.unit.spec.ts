import {describe, expect, test} from 'vite-plus/test';

import {QRCodeSVGRenderer, svgCenterImage} from '../src';
import {createCenterImageStore} from '../src/center-image-store';

const SOURCE = 'data:image/png;base64,a';
const image = svgCenterImage(SOURCE);

describe('center image recognition', () => {
  test('resolves created and omitted images', () => {
    const store = createCenterImageStore<{id: number}>('testImage');
    const value = {id: 1};
    expect(store.resolve(store.create(value))).toBe(value);
    expect(store.resolve(undefined)).toBeUndefined();
  });

  test('rejects an image of another store', () => {
    const other = createCenterImageStore<{id: number}>('testImage').create({id: 1});
    expect(() => createCenterImageStore('testImage').resolve(other)).toThrowError(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
        message: expect.stringContaining('testImage()'),
        details: {field: 'centerImage', value: other},
      }),
    );
  });

  test.each([
    ['a data URL', SOURCE],
    ['null', null],
    ['an object', {}],
    ['a spread copy', {...image}],
  ])('the SVG renderer rejects %s', (_name, value) => {
    expect(() => QRCodeSVGRenderer({centerImage: value as never})).toThrowError(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
        message: expect.stringContaining('svgCenterImage()'),
        details: {field: 'centerImage', value},
      }),
    );
  });

  test('leaves the value out of the message', () => {
    expect(() => QRCodeSVGRenderer({centerImage: SOURCE as never})).toThrowError(
      expect.objectContaining({message: expect.not.stringContaining(SOURCE)}),
    );
  });
});
