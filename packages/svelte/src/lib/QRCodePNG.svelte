<script lang="ts">
  import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';

  import QRCodeImageBase from './QRCodeImageBase.svelte';
  import type {QRCodeDownloadHandle, QRCodePNGProps} from './types.js';

  let {...props}: QRCodePNGProps = $props();
  let image = $state<QRCodeDownloadHandle>();

  // Svelte 5.0 cannot compile type annotations on function parameters.
  export function download(filename = '') {
    image?.download(filename);
  }
</script>

<QRCodeImageBase bind:this={image} {...props} createRenderer={QRCodePNGImageRenderer} />
