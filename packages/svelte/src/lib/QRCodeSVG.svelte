<script lang="ts">
  import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
  import {type QRCodeSVGOptions, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import {Failure, attempt, unwrap} from './attempt.js';
  import type {QRCodeSVGProps} from './types.js';

  let {payload, options, ...attributes}: QRCodeSVGProps = $props();

  // Each value keeps its identity while it stays equal by value, so only real changes re-render.
  const currentPayload = $derived(payload);
  const splitOptions = createQRCodeOptionsSplitter<QRCodeSVGOptions>();
  const resolvedOptions = $derived(splitOptions(options));
  const matrixOptions = $derived(resolvedOptions[0]);
  const rendererOptions = $derived(resolvedOptions[1]);
  const builder = $derived(qrcode(currentPayload).options(matrixOptions));
  const svgRenderer = $derived(attempt(() => QRCodeSVGRenderer(rendererOptions)));
  const svg = $derived(attempt(() => builder.render(unwrap(svgRenderer))));
  let rendered = false;

  // An error of the first render throws here, also on the server. A failed update removes the
  // previous QR code instead, and the effect below throws after every DOM update has finished.
  function markup() {
    if (rendered && svg instanceof Failure) return '';

    const result = unwrap(svg);
    rendered = true;
    return result;
  }

  $effect(() => {
    unwrap(svg);
  });

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    if (typeof document === 'undefined') return;

    builder.render(QRCodeDownloadSVGRenderer({renderer: unwrap(svgRenderer), filename}));
  }
</script>

<div {...attributes}>{@html markup()}</div>
