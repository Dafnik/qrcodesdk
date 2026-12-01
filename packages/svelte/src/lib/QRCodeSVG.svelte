<script lang="ts">
  import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
  import {type QRCodeSVGOptions, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import type {QRCodeSVGProps} from './types.js';

  let {payload, options, ...attributes}: QRCodeSVGProps = $props();

  // Each value keeps its identity while it stays equal by value, so only real changes re-render.
  const currentPayload = $derived(payload);
  const splitOptions = createQRCodeOptionsSplitter<QRCodeSVGOptions>();
  const resolvedOptions = $derived(splitOptions(options));
  const matrixOptions = $derived(resolvedOptions[0]);
  const rendererOptions = $derived(resolvedOptions[1]);
  const builder = $derived(qrcode(currentPayload).options(matrixOptions));
  const svgRenderer = $derived(QRCodeSVGRenderer(rendererOptions));
  const svg = $derived(builder.render(svgRenderer));

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    if (typeof document === 'undefined') return;

    builder.render(QRCodeDownloadSVGRenderer({renderer: svgRenderer, filename}));
  }
</script>

<div {...attributes}>{@html svg}</div>
