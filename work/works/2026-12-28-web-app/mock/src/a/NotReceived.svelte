<script lang="ts">
  /** Часть экрана не пришла: это не ноль и не пустой список. */
  import CloudOff from '@lucide/svelte/icons/cloud-off';
  import { school } from '../shared/school.svelte.ts';
</script>

<p class="flex flex-wrap items-center gap-x-2 text-lg">
  <CloudOff class="size-5 shrink-0 text-muted" aria-hidden="true" />
  Данные не получены
  <button
    type="button"
    class="a-quiet"
    onclick={() => (school.partMissing = false)}>Повторить</button
  >
</p>
