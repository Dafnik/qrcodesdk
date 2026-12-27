<script lang="ts">
  import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
  import {type QRCodeJPEGImageOptions, QRCodeJPEGImageRenderer} from '@qrcodesdk/browser/jpeg';
  import {qrcode} from '@qrcodesdk/core';
  import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

  import {Failure, attempt, unwrap} from './attempt.js';
  import type {QRCodeJPEGProps} from './types.js';

  // Each image component holds its whole state instead of wrapping a shared base component, so it
  // does not load the Svelte runtime for spreading component props.
  let {
    payload,
    options,
    // These components used to forward their props to a shared base component, which kept a
    // `createRenderer` attribute out of the DOM. It is excluded here to keep that behavior.
    // @ts-expect-error -- Not a declared prop, so it stays out of the public props type.
    createRenderer: _createRenderer,
    ...attributes
  }: QRCodeJPEGProps = $props();
  let container = $state<HTMLDivElement>();

  // Each value keeps its identity while it stays equal by value, so only real changes re-render.
  const currentPayload = $derived(payload);
  const splitOptions = createQRCodeOptionsSplitter<QRCodeJPEGImageOptions>();
  const resolvedOptions = $derived(splitOptions(options));
  const matrixOptions = $derived(resolvedOptions[0]);
  const rendererOptions = $derived(resolvedOptions[1]);
  const builder = $derived(qrcode(currentPayload).options(matrixOptions));
  const imageRenderer = $derived(attempt(() => QRCodeJPEGImageRenderer(rendererOptions)));
  // Needs the container, because early Svelte 5 versions also evaluate `$derived` on the server.
  const image = $derived(container && attempt(() => builder.render(unwrap(imageRenderer))));

  // Runs with the DOM updates, which finish before any effect can throw. A failed render removes the
  // previous QR code here, even if the error of another component stops the effects below.
  $effect.pre(() => {
    if (!container || !image) return;

    container.replaceChildren(...(image instanceof Failure ? [] : [image]));
  });

  $effect(() => {
    unwrap(image);
  });

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    // Like before mount, a destroyed component has no container and does not download.
    if (typeof document === 'undefined' || !container) return;

    builder.render(QRCodeDownloadImageRenderer({renderer: unwrap(imageRenderer), filename}));
  }
</script>

<div bind:this={container} {...attributes}></div>
