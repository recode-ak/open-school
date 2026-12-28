<script lang="ts">
  /** Подтверждение: что будет и для кого. Сбой виден здесь же, окно не закрывается. */
  import { AlertDialog } from 'bits-ui';
  import type { Snippet } from 'svelte';
  import type { ActionResult } from '../shared/school.svelte.ts';
  import Action from './Action.svelte';
  import NotRecorded from './NotRecorded.svelte';

  let {
    open = $bindable(),
    title,
    description,
    action,
    children,
    act,
    ondone,
  }: {
    open: boolean;
    title: string;
    description: string;
    /** Подпись кнопки — глагол действия. */
    action: string;
    children?: Snippet;
    /** `null` — действовать рано: не хватает того, что в окне. */
    act: () => Promise<ActionResult> | null;
    ondone: () => void;
  } = $props();

  let state = $state<'idle' | 'sending' | 'not-recorded'>('idle');

  const submit = async () => {
    if (state === 'sending') return;
    const answer = act();
    if (!answer) return;
    state = 'sending';
    const result = await answer;
    state = result === 'done' ? 'idle' : 'not-recorded';
    if (result !== 'done') return;
    open = false;
    ondone();
  };
</script>

<AlertDialog.Root
  bind:open
  onOpenChange={(next) => {
    if (!next) state = 'idle';
  }}
>
  <AlertDialog.Portal>
    <AlertDialog.Overlay class="a-veil fixed inset-0 z-50 bg-black/45" />
    <AlertDialog.Content
      class="a-sheet fixed inset-x-0 bottom-0 z-50 max-h-[92svh] overflow-y-auto rounded-t-3xl bg-bg px-(--page) pt-7 pb-[calc(env(safe-area-inset-bottom)+1rem)] outline-none lg:inset-x-auto lg:top-[22vh] lg:bottom-auto lg:left-[calc(50%-17rem)] lg:w-[34rem] lg:rounded-3xl lg:p-8"
    >
      <AlertDialog.Title class="text-2xl font-semibold tracking-tight lg:text-3xl">
        {title}
      </AlertDialog.Title>
      <AlertDialog.Description class="mt-3 text-lg text-pretty">
        {description}
      </AlertDialog.Description>
      {@render children?.()}
      {#if state === 'not-recorded'}
        <div class="mt-5"><NotRecorded /></div>
      {/if}
      <div class="mt-7 flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
        <Action busy={state === 'sending'} onclick={submit}>{action}</Action>
        <AlertDialog.Cancel class="a-quiet">Отмена</AlertDialog.Cancel>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
