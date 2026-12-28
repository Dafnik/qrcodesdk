<script setup lang="ts">
// Only type-checked, never rendered. Component types that fall back to `any` accept every invalid
// line, so its unused `expect-error` directive fails the check.
import {type Component, defineAsyncComponent, ref} from 'vue';

import {QRCodeCanvas, type QRCodeDownloadHandle, QRCodePNG, QRCodeSVG} from '@qrcodesdk/vue';

const instance = ref<InstanceType<typeof QRCodeSVG> | null>(null);
const handle = ref<QRCodeDownloadHandle | null>(null);
const AsyncQRCode = defineAsyncComponent(async () => QRCodeSVG);
const dynamicComponent: Component = QRCodeSVG;
const nullableId: string | null = null;

function download() {
  instance.value?.download();
  handle.value?.download('qrcode');
}
</script>

<template>
  <QRCodeSVG
    id="qrcode"
    ref="instance"
    payload="HELLO"
    :options="{accessibility: {ariaLabel: 'QR code'}}"
    class="qrcode"
    :style="{color: 'red'}"
    data-test="qrcode"
    aria-describedby="description"
    @click="download"
    @keydown.enter="(event: KeyboardEvent) => event.key" />
  <QRCodePNG :id="nullableId" ref="handle" :payload="1" :options="{accessibility: {alt: 'QR'}}" />
  <QRCodeCanvas payload="HELLO" v-bind="$attrs" />
  <AsyncQRCode payload="HELLO" />
  <GlobalQRCode payload="HELLO" />
  <component :is="QRCodeSVG" payload="HELLO" />
  <component :is="dynamicComponent" payload="HELLO" />

  <!-- @vue-expect-error The payload is required. -->
  <QRCodeSVG />
  <!-- @vue-expect-error The payload must be a string or number. -->
  <QRCodeSVG :payload="{}" />
  <!-- @vue-expect-error SVG options have no alternative text. -->
  <QRCodeSVG payload="HELLO" :options="{accessibility: {alt: 'QR code'}}" />
  <!-- @vue-expect-error The payload must be a string or number. -->
  <QRCodePNG :payload="true" />
  <!-- @vue-expect-error The module size must be a number. -->
  <QRCodeCanvas payload="HELLO" :options="{style: {moduleSize: '2'}}" />
  <!-- @vue-expect-error The payload must be a string or number. -->
  <AsyncQRCode :payload="{}" />
  <!-- @vue-expect-error The payload is required. -->
  <GlobalQRCode />
  <!-- @vue-expect-error The payload must be a string or number. -->
  <component :is="QRCodeSVG" :payload="{}" />
</template>
