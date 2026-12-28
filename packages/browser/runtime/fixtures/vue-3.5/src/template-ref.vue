<script setup lang="ts">
// Only type-checked, never rendered. `useTemplateRef()` exists since Vue 3.5.
import {useTemplateRef} from 'vue';

import {QRCodeCanvas, type QRCodeDownloadHandle, QRCodeSVG} from '@qrcodesdk/vue';

const inferred = useTemplateRef('svg');
const instance = useTemplateRef<InstanceType<typeof QRCodeSVG>>('svg');
const handle = useTemplateRef<QRCodeDownloadHandle>('svg');
const canvas = useTemplateRef('canvas');

inferred.value?.download('qrcode');
instance.value?.download('qrcode');
handle.value?.download('qrcode');

// @ts-expect-error The filename must be a string.
inferred.value?.download(1);
// @ts-expect-error A Canvas has no download.
canvas.value?.download();
</script>

<template>
  <QRCodeSVG ref="svg" payload="HELLO" />
  <QRCodeCanvas ref="canvas" payload="HELLO" />
</template>
