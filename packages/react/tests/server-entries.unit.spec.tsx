import {renderToString} from 'react-dom/server';
import {describe, expect, test} from 'vite-plus/test';

import * as corePayload from '@qrcodesdk/core/payload';

import * as reactApi from '../src';
import * as payload from '../src/payload';
import * as style from '../src/style';

describe('entries for Server Components', () => {
  test.each([
    ['rounded', style.rounded({radius: 0.4})],
    ['circle', style.circle({size: 0.8})],
    ['diagonal', style.diagonal()],
    ['customShape', style.customShape({module: 'm.5 0 .5 .5-.5 .5-.5-.5z'})],
  ])('%s() draws the same shape after it is serialized', (_name, modules) => {
    const markup = (shape: style.QRCodeModuleShape) =>
      renderToString(<reactApi.QRCodeSVG payload="SERVER" options={{style: {modules: shape}}} />);

    // Cloning rejects functions and drops object identity, as the server-client boundary does.
    expect(markup(structuredClone(modules))).toBe(markup(modules));
    expect(markup(modules)).not.toBe(renderToString(<reactApi.QRCodeSVG payload="SERVER" />));
  });

  test('share the factories of the main entry', () => {
    expect(reactApi).toMatchObject({...style});
    expect(reactApi).toMatchObject({...payload});
    expect({...payload}).toEqual({...corePayload});
  });
});
