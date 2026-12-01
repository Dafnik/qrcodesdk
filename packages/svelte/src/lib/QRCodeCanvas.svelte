<script lang="ts">
  import {type QRCodeCanvasOptions, QRCodeCanvasRenderer} from '@qrcodesdk/browser';
  import {qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import type {QRCodeCanvasProps} from './types.js';

  let {payload, options, ...attributes}: QRCodeCanvasProps = $props();
  let container = $state<HTMLDivElement>();

  // Each value keeps its identity while it stays equal by value, so only real changes re-render.
  const currentPayload = $derived(payload);
  const splitOptions = createQRCodeOptionsSplitter<QRCodeCanvasOptions>();
  const resolvedOptions = $derived(splitOptions(options));
  const matrixOptions = $derived(resolvedOptions[0]);
  const rendererOptions = $derived(resolvedOptions[1]);
  const builder = $derived(qrcode(currentPayload).options(matrixOptions));
  const canvasRenderer = $derived(QRCodeCanvasRenderer(rendererOptions));

  $effect(() => {
    if (!container) return;

    // Cleared first, so a failed render does not leave the previous QR code in place.
    container.replaceChildren();
    container.append(builder.render(canvasRenderer));
  });
</script>

<div bind:this={container} {...attributes}></div>
