<script lang="ts">
  import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

  import {type QRCodeMatrixOptions, QRCodePNG, QRCodeSVG, kanji} from '../src/lib/index.js';

  let options = $state<{matrix: QRCodeMatrixOptions}>({matrix: {kanji}});
  const payload = '東京タワー';
  const direct = $derived(qrcode(payload).options(options.matrix).render(QRCodeSVGRenderer()));
</script>

<div data-testid="direct">{@html direct}</div>
<QRCodeSVG data-testid="svg" {payload} {options} />
<QRCodePNG data-testid="png" {payload} {options} />
<button onclick={() => (options.matrix = {})}>Disable Kanji</button>
<button onclick={() => (options.matrix = {kanji})}>Enable Kanji</button>
