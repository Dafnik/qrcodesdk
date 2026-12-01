<script lang="ts">
  import {QRCodeJPEGImageRenderer} from '@qrcodesdk/browser/jpeg';

  import QRCodeImageBase from './QRCodeImageBase.svelte';
  import type {QRCodeDownloadHandle, QRCodeJPEGProps} from './types.js';

  let {...props}: QRCodeJPEGProps = $props();
  let image = $state<QRCodeDownloadHandle>();

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    image?.download(filename);
  }
</script>

<QRCodeImageBase bind:this={image} {...props} createRenderer={QRCodeJPEGImageRenderer} />
