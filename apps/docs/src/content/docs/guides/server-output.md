---
title: Serve a QR code
description: Return SVG strings or PNG, WebP, GIF, and JPEG Buffers from HTTP handlers with correct content types and response behavior.
docType: guide

related:
  - ../reference/renderers/svg.md
  - ../packages/node.mdx
  - ./download-or-save.md
  - ../reference/errors.md
---

Render the QR code inside an HTTP handler, set the matching `Content-Type`, and return the result.

## Choose the response format

| Format | Renderer             | Package           | Body     | `Content-Type`                 |
| ------ | -------------------- | ----------------- | -------- | ------------------------------ |
| SVG    | `QRCodeSVGRenderer`  | `@qrcodesdk/core` | `string` | `image/svg+xml; charset=utf-8` |
| PNG    | `QRCodePNGRenderer`  | `@qrcodesdk/node` | `Buffer` | `image/png`                    |
| WebP   | `QRCodeWebPRenderer` | `@qrcodesdk/node` | `Buffer` | `image/webp`                   |
| GIF    | `QRCodeGIFRenderer`  | `@qrcodesdk/node` | `Buffer` | `image/gif`                    |
| JPEG   | `QRCodeJPEGRenderer` | `@qrcodesdk/node` | `Buffer` | `image/jpeg`                   |

Use SVG unless the client needs an image file. See
[Choose a file format](/guides/download-or-save/#choose-a-file-format) for the differences.

`@qrcodesdk/node` needs Node.js or a compatible runtime. Edge runtimes without Node.js APIs can
serve SVG only.

The raster examples use PNG. For another format, swap the renderer and the `Content-Type`.

## Web `Response`

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

export function handleQRCodeRequest(): Response {
  const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());

  return new Response(svg, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
      'Content-Type': 'image/svg+xml; charset=utf-8',
    },
  });
}
```

For PNG, change the renderer and wrap the `Buffer` in a `Uint8Array`:

```ts
import {qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer} from '@qrcodesdk/node';

export function handlePNGRequest(): Response {
  const png = qrcode('https://qrcodesdk.dev').render(QRCodePNGRenderer({style: {moduleSize: 8}}));

  return new Response(new Uint8Array(png), {
    headers: {
      'Cache-Control': 'public, max-age=3600',
      'Content-Type': 'image/png',
    },
  });
}
```

## Express

```ts
import express from 'express';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer} from '@qrcodesdk/node';

const app = express();

app.get('/qrcode.svg', (_request, response) => {
  const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());

  response.set('Content-Type', 'image/svg+xml; charset=utf-8').send(svg);
});

app.get('/qrcode.png', (_request, response) => {
  const png = qrcode('https://qrcodesdk.dev').render(QRCodePNGRenderer());

  response.type('image/png').send(png);
});
```

## Fastify

```ts
import Fastify from 'fastify';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer} from '@qrcodesdk/node';

const fastify = Fastify();

fastify.get('/qrcode.svg', (_request, reply) => {
  const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());

  return reply.type('image/svg+xml; charset=utf-8').send(svg);
});

fastify.get('/qrcode.png', (_request, reply) => {
  const png = qrcode('https://qrcodesdk.dev').render(QRCodePNGRenderer());

  return reply.type('image/png').send(png);
});
```

## NestJS

Wrap the PNG `Buffer` in `StreamableFile`:

```ts
import {Controller, Get, Header, StreamableFile} from '@nestjs/common';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer} from '@qrcodesdk/node';

@Controller()
export class QRCodeController {
  @Get('qrcode.svg')
  @Header('Content-Type', 'image/svg+xml; charset=utf-8')
  svg(): string {
    return qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());
  }

  @Get('qrcode.png')
  png(): StreamableFile {
    const png = qrcode('https://qrcodesdk.dev').render(QRCodePNGRenderer());

    return new StreamableFile(png, {type: 'image/png'});
  }
}
```

## Hono

```ts
import {Hono} from 'hono';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer} from '@qrcodesdk/node';

const app = new Hono();

app.get('/qrcode.svg', (context) => {
  const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());

  context.header('Content-Type', 'image/svg+xml; charset=utf-8');
  return context.body(svg);
});

app.get('/qrcode.png', (context) => {
  const png = qrcode('https://qrcodesdk.dev').render(QRCodePNGRenderer());

  context.header('Content-Type', 'image/png');
  return context.body(new Uint8Array(png));
});
```

## Handle dynamic input

When the payload comes from the request, limit its length and answer client mistakes with a `4xx`
status:

```ts
import {QRCodeError, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

const MAX_PAYLOAD_LENGTH = 1024;
const renderer = QRCodeSVGRenderer({style: {moduleSize: 8}});

export function handleDynamicQRCodeRequest(request: Request): Response {
  const payload = new URL(request.url).searchParams.get('text');

  if (!payload) {
    return textResponse(400, 'Pass the QR code text in the "text" query parameter.');
  }
  if (payload.length > MAX_PAYLOAD_LENGTH) {
    return textResponse(413, `The text must not exceed ${MAX_PAYLOAD_LENGTH} characters.`);
  }

  try {
    const svg = qrcode(payload).render(renderer);

    return new Response(svg, {
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': 'image/svg+xml; charset=utf-8',
      },
    });
  } catch (error) {
    if (error instanceof QRCodeError && error.code === 'INVALID_PAYLOAD') {
      return textResponse(400, 'The text cannot be encoded as a QR code.');
    }
    if (error instanceof QRCodeError && error.code === 'PAYLOAD_TOO_LARGE') {
      return textResponse(413, 'The text is too long for a QR code.');
    }

    console.error(error);
    return textResponse(500, 'The QR code could not be generated.');
  }
}

function textResponse(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}
```

`no-store` keeps responses for user-supplied text out of shared caches.

To cache them instead, put the payload and every option that affects the output in the cache key.
