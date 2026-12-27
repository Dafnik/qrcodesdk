<script lang="ts">
  import {type QRCodeCanvasOptions, QRCodeCanvasRenderer} from '@qrcodesdk/browser';
  import {qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import {Failure, attempt, unwrap} from './attempt.js';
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
  const canvasRenderer = $derived(attempt(() => QRCodeCanvasRenderer(rendererOptions)));
  // Needs the container, because early Svelte 5 versions also evaluate `$derived` on the server.
  const canvas = $derived(container && attempt(() => builder.render(unwrap(canvasRenderer))));

  // Runs with the DOM updates, which finish before any effect can throw. A failed render removes the
  // previous QR code here, even if the error of another component stops the effects below.
  $effect.pre(() => {
    if (!container || !canvas) return;

    container.replaceChildren(...(canvas instanceof Failure ? [] : [canvas]));
  });

  $effect(() => {
    unwrap(canvas);
  });
</script>

<div bind:this={container} {...attributes}></div>
