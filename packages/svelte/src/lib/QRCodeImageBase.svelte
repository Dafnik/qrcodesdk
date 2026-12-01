<script lang="ts" generics="TOptions extends {readonly matrix?: QRCodeMatrixOptions}">
  import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
  import {type QRCodeMatrixOptions, type QRCodeRenderer, qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import type {QRCodeBaseProps} from './types.js';

  type Props = QRCodeBaseProps<TOptions> & {
    createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<HTMLImageElement>;
  };

  // Shared by the image components, so each format loads only its own encoder.
  let {payload, options, createRenderer, ...attributes}: Props = $props();
  let container = $state<HTMLDivElement>();

  // Each value keeps its identity while it stays equal by value, so only real changes re-render.
  const currentPayload = $derived(payload);
  const splitOptions = createQRCodeOptionsSplitter<TOptions>();
  const resolvedOptions = $derived(splitOptions(options));
  const matrixOptions = $derived(resolvedOptions[0]);
  const rendererOptions = $derived(resolvedOptions[1]);
  const builder = $derived(qrcode(currentPayload).options(matrixOptions));
  const currentCreateRenderer = $derived(createRenderer);
  const imageRenderer = $derived(currentCreateRenderer(rendererOptions));

  $effect(() => {
    if (!container) return;

    // Cleared first, so a failed render does not leave the previous QR code in place.
    container.replaceChildren();
    container.append(builder.render(imageRenderer));
  });

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    if (typeof document === 'undefined') return;

    builder.render(QRCodeDownloadImageRenderer({renderer: imageRenderer, filename}));
  }
</script>

<div bind:this={container} {...attributes}></div>
