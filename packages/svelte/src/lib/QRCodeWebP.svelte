<script lang="ts">
  import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
  import {type QRCodeWebPImageOptions, QRCodeWebPImageRenderer} from '@qrcodesdk/browser/webp';
  import {qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import type {QRCodeWebPProps} from './types.js';

  // Each image component holds its whole state instead of wrapping a shared base component, so it
  // does not load the Svelte runtime for spreading component props.
  let {
    payload,
    options,
    // These components used to forward their props to a shared base component, which kept a
    // `createRenderer` attribute out of the DOM. It is excluded here to keep that behavior.
    // @ts-expect-error -- Not a declared prop, so it stays out of the public props type.
    createRenderer: _createRenderer, // eslint-disable-line @typescript-eslint/no-unused-vars -- Excluded only.
    ...attributes
  }: QRCodeWebPProps = $props();
  let container = $state<HTMLDivElement>();

  // Each value keeps its identity while it stays equal by value, so only real changes re-render.
  const currentPayload = $derived(payload);
  const splitOptions = createQRCodeOptionsSplitter<QRCodeWebPImageOptions>();
  const resolvedOptions = $derived(splitOptions(options));
  const matrixOptions = $derived(resolvedOptions[0]);
  const rendererOptions = $derived(resolvedOptions[1]);
  const builder = $derived(qrcode(currentPayload).options(matrixOptions));
  const imageRenderer = $derived(QRCodeWebPImageRenderer(rendererOptions));

  $effect(() => {
    if (!container) return;

    // Cleared first, so a failed render does not leave the previous QR code in place.
    container.replaceChildren();
    container.append(builder.render(imageRenderer));
  });

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    // Like before mount, a destroyed component has no container and does not download.
    if (typeof document === 'undefined' || !container) return;

    builder.render(QRCodeDownloadImageRenderer({renderer: imageRenderer, filename}));
  }
</script>

<div bind:this={container} {...attributes}></div>
