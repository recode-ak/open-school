<script lang="ts">
  /** Сбои страницы users в «Меню» полосы макета. */
  import Check from '@lucide/svelte/icons/check';
  import { DropdownMenu } from 'bits-ui';
  import type { PersonPage } from '../../data/mock.types.ts';
  import { usersPage } from './page.svelte.ts';

  const views: readonly {
    readonly id: PersonPage['id'];
    readonly title: string;
    readonly note: string | null;
  }[] = [
    { id: 'all-received', title: 'Всё получено', note: null },
    { id: 'school-silent', title: 'Школа не отвечает', note: null },
    {
      id: 'part-missing',
      title: 'Участие и итоги не получены',
      note: 'молчит polis',
    },
  ];
</script>

<DropdownMenu.Group>
  <DropdownMenu.GroupHeading class="mock-heading">Что сломалось</DropdownMenu.GroupHeading>
  <DropdownMenu.RadioGroup value={usersPage.view ?? ''}>
    {#each views as { id, title, note } (id)}
      <DropdownMenu.RadioItem class="mock-row" value={id} onSelect={() => usersPage.show(id)}>
        {#snippet children({ checked })}
          <span class="flex-1">{title}</span>
          {#if note}<span class="text-mock-muted">{note}</span>{/if}
          {#if checked}<Check class="size-4" aria-hidden="true" />{/if}
        {/snippet}
      </DropdownMenu.RadioItem>
    {/each}
  </DropdownMenu.RadioGroup>
  <DropdownMenu.Item class="mock-row" onSelect={() => usersPage.slowDown()}>
    <span class="flex-1">Долго загружается</span>
  </DropdownMenu.Item>
</DropdownMenu.Group>
