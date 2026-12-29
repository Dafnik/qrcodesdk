import {describe, expect, test} from 'vite-plus/test';

import {type QRCodeGS1DigitalLinkPayload, gs1DigitalLinkPayload} from '../src/payload';

const GTIN = '09520123456788';

function expectInvalid(
  value: Partial<Record<keyof QRCodeGS1DigitalLinkPayload, unknown>>,
  field: string,
  reason: RegExp,
) {
  expect(() =>
    gs1DigitalLinkPayload({gtin: GTIN, ...value} as QRCodeGS1DigitalLinkPayload),
  ).toThrow(
    expect.objectContaining({
      name: 'QRCodeError',
      code: 'INVALID_PAYLOAD',
      details: {
        field,
        value: value[field as keyof QRCodeGS1DigitalLinkPayload],
        reason: expect.stringMatching(reason),
      },
    }),
  );
}

describe('GS1 Digital Link payloads', () => {
  // The expected URIs are copied from GS1 documents. DL is the GS1 Digital Link Standard: URI Syntax
  // 1.7.0 (https://ref.gs1.org/standards/digital-link/uri-syntax/1.7.0/).
  test.each<[source: string, value: QRCodeGS1DigitalLinkPayload, uri: string]>([
    ['DL 5.1, GTIN', {gtin: '9520123456788'}, 'https://id.gs1.org/01/09520123456788'],
    [
      'DL 5.1, custom domain',
      {gtin: GTIN, domain: 'https://brand.example.com'},
      'https://brand.example.com/01/09520123456788',
    ],
    [
      'DL 5.1, custom path',
      {gtin: GTIN, domain: 'https://brand.example.com/some-extra/pathinfo'},
      'https://brand.example.com/some-extra/pathinfo/01/09520123456788',
    ],
    ['DL 5.2, variant', {gtin: GTIN, variant: '2A'}, 'https://id.gs1.org/01/09520123456788/22/2A'],
    [
      'DL 5.3, batch',
      {gtin: GTIN, batch: 'ABC123'},
      'https://id.gs1.org/01/09520123456788/10/ABC123',
    ],
    [
      'DL 5.4, serial',
      {gtin: GTIN, serial: '12345'},
      'https://id.gs1.org/01/09520123456788/21/12345',
    ],
    [
      'DL 5.5, batch, serial, and expiry',
      {gtin: GTIN, expiry: '2018-04-26', serial: '12345', batch: 'ABC1'},
      'https://id.gs1.org/01/09520123456788/10/ABC1/21/12345?17=180426',
    ],
    [
      'DL 4.9, order of the qualifiers',
      {serial: '12345XYZ', batch: 'ABC123', variant: '2A', gtin: GTIN},
      'https://id.gs1.org/01/09520123456788/22/2A/10/ABC123/21/12345XYZ',
    ],
    [
      'GS1 General Specifications 26.0, figure 2-3',
      {gtin: '09506000134369', domain: 'https://example.com'},
      'https://example.com/01/09506000134369',
    ],
    [
      'GS1 solution provider 2D readiness 1.0.0, section 4.3',
      {
        gtin: '09521101530001',
        batch: 'ABC123',
        expiry: '2027-01-04',
        domain: 'https://example.com',
      },
      'https://example.com/01/09521101530001/10/ABC123?17=270104',
    ],
  ])('serializes the GS1 example %s', (_source, value, uri) => {
    expect(gs1DigitalLinkPayload(value)).toBe(uri);
  });

  // DL 4.2 lists these encodings. It leaves the quotation mark to RFC 3986, which has no literal
  // form for it.
  test('percent-encodes every symbol of character set 82', () => {
    const encodings = {
      '/': '%2F',
      '%': '%25',
      '&': '%26',
      '+': '%2B',
      ',': '%2C',
      '!': '%21',
      '(': '%28',
      ')': '%29',
      '*': '%2A',
      "'": '%27',
      ':': '%3A',
      ';': '%3B',
      '<': '%3C',
      '=': '%3D',
      '>': '%3E',
      '?': '%3F',
      '"': '%22',
      'a-b.c_d': 'a-b.c_d',
    };
    for (const [character, encoded] of Object.entries(encodings)) {
      expect(gs1DigitalLinkPayload({gtin: GTIN, batch: character})).toBe(
        `https://id.gs1.org/01/${GTIN}/10/${encoded}`,
      );
    }
    // The value and its encoding are from DL 5.10.
    expect(gs1DigitalLinkPayload({gtin: GTIN, serial: '32a/b'})).toMatch(/\/21\/32a%2Fb$/);
  });

  // DL 4.12: key=value pairs should be in lexical order of the key.
  test('sorts the dates by application identifier', () => {
    expect(
      gs1DigitalLinkPayload({gtin: GTIN, expiry: '2028-02-29', bestBefore: '2027-12-31'}),
    ).toBe(`https://id.gs1.org/01/${GTIN}?15=271231&17=280229`);
  });

  // The GTIN-12 is from GS1 General Specifications 26.0, section 2.1.7.
  test.each([
    ['96385074', '00000096385074'],
    ['614141234561', '00614141234561'],
    ['9520123456788', '09520123456788'],
    ['97612345000018', '97612345000018'],
  ])('pads GTIN %s to 14 digits', (gtin, expected) => {
    expect(gs1DigitalLinkPayload({gtin})).toBe(`https://id.gs1.org/01/${expected}`);
  });

  test.each([
    ['https://example.com/', 'https://example.com'],
    ['HTTP://Example.com:8080/a%20b/', 'http://example.com:8080/a%20b'],
    ['https://müller.example/@shop', 'https://xn--mller-kva.example/@shop'],
    ['https://[2001:db8::1]', 'https://[2001:db8::1]'],
  ])('appends the product data to %s', (domain, prefix) => {
    expect(gs1DigitalLinkPayload({gtin: GTIN, domain})).toBe(`${prefix}/01/${GTIN}`);
  });

  test('needs the URL API only for a custom domain', () => {
    const {URL} = globalThis;
    Reflect.deleteProperty(globalThis, 'URL');
    try {
      expect(gs1DigitalLinkPayload({gtin: GTIN})).toBe(`https://id.gs1.org/01/${GTIN}`);
    } finally {
      globalThis.URL = URL;
    }
  });

  test.each([
    undefined,
    9520123456788,
    '',
    '952012345678',
    '123456789',
    '1234567890',
    '009520123456788',
    '0952 0123456788',
    '9520123-456788',
    '９５２０１２３４５６７８８',
  ])('rejects the GTIN %s', (gtin) => {
    expectInvalid({gtin}, 'gtin', gtin === '952012345678' ? /check digit/ : /digits/);
  });

  test('rejects every wrong check digit and swapped neighbors', () => {
    for (const digit of '012345679') {
      expectInvalid({gtin: `952012345678${digit}`}, 'gtin', /check digit/);
    }
    expectInvalid({gtin: '9520123457688'}, 'gtin', /check digit/);
  });

  test.each(['variant', 'batch', 'serial'] as const)('validates %s', (field) => {
    expect(gs1DigitalLinkPayload({gtin: GTIN, [field]: 'x'.repeat(20)})).toContain('x'.repeat(20));
    for (const value of ['', 'x'.repeat(21), 'A B', 'A\n', 'é', '#', '$', '@', '~', 5, null]) {
      expectInvalid({[field]: value}, field, /character set 82/);
    }
    for (const value of ['.', '..']) expectInvalid({[field]: value}, field, /URL path/);
    expect(gs1DigitalLinkPayload({gtin: GTIN, [field]: '...'})).toMatch(/\/\.\.\.$/);
  });

  test.each(['expiry', 'bestBefore'] as const)('validates %s', (field) => {
    for (const value of [
      '',
      '271231',
      '2027-12-31T00:00:00Z',
      '31-12-2027',
      null,
      ['2027-12-31'],
      Symbol('2027-12-31'),
    ]) {
      expectInvalid({[field]: value}, field, /YYYY-MM-DD/);
    }
    for (const value of ['2027-02-29', '2027-13-01', '2027-12-00', '0000-01-01']) {
      expectInvalid({[field]: value}, field, /valid Gregorian date/);
    }
  });

  test('validates the domain', () => {
    for (const domain of [
      '',
      'example.com',
      'ftp://example.com',
      'https://example .com',
      null,
      Symbol('url'),
    ]) {
      expectInvalid({domain}, 'domain', /./);
    }
    for (const domain of [
      'https://example.com?a=b',
      'https://example.com/?',
      'https://example.com/path#part',
      'https://example.com/100%',
      'https://example.com/[a]',
      'https://exa{mple}.org',
      'https://example".org',
    ]) {
      expectInvalid({domain}, 'domain', /valid host and path/);
    }
  });

  test.each([
    'https://user:secret@example.com',
    'https:user:secret@example.com',
    'https:\\\\user:secret@example.com',
    ' https://user:secret@example.com',
    'https://user:secret@example .com',
    'ftp://user:secret@example.com',
    'user:secret@example.com',
  ])('rejects %s without its password', (domain) => {
    expect.assertions(2);
    try {
      gs1DigitalLinkPayload({gtin: GTIN, domain});
    } catch (error) {
      expect(error).toMatchObject({
        code: 'INVALID_PAYLOAD',
        details: {field: 'domain', value: '[REDACTED]'},
      });
      expect(JSON.stringify(error) + String(error)).not.toContain('secret');
    }
  });
});
