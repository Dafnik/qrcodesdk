<script lang="ts">
  import type {Component} from 'svelte';

  import type {QRCodeBaseProps} from '../src/lib/index.js';

  type Options = {matrix?: {version?: number}; style: {moduleSize: number}};
  type Props = {
    components: Component<QRCodeBaseProps<Options>>[];
    onerror?: (error: unknown) => void;
  };

  let {components, onerror}: Props = $props();
  let payload = $state('HELLO');
  let options = $state<Options>({style: {moduleSize: 2}});

  export function setPayload(value: string) {
    payload = value;
  }

  export function replaceOptions(value: Options) {
    options = value;
  }

  export function mutateOptions(mutate: (value: Options) => void) {
    mutate(options);
  }
</script>

{#snippet codes()}
  {#each components as QRCode, index (index)}
    <QRCode {payload} {options} id="host" />
  {/each}
{/snippet}

{#if onerror}
  <svelte:boundary {onerror}>
    {@render codes()}
    {#snippet failed(_error, reset)}
      <button onclick={reset}>Reset</button>
    {/snippet}
  </svelte:boundary>
{:else}
  {@render codes()}
{/if}
