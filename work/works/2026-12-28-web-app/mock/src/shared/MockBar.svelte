<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import { DropdownMenu } from 'bits-ui';
  import type { Person } from '../../data/mock.types.ts';
  import { usersPage, usersPersonOf } from '../users/page.svelte.ts';
  import UsersMenu from '../users/UsersMenu.svelte';
  import type { Route } from './route.ts';
  import { router } from './router.svelte.ts';
  import { school } from './school.svelte.ts';
  import { clockTime } from './time.ts';

  const { route }: { route: Route } = $props();

  const person = $derived(school.person(route.personId));
  const record = $derived(school.recordOf(route.personId));
  const left = $derived(school.leftOf(route.personId));
  const other = $derived(school.counterpartOf(route.personId));
  const time = $derived(clockTime(school.now, person?.timeZone ?? school.timeZone));
  const schoolTime = $derived(clockTime(school.now, school.timeZone));

  const studying = $derived(
    record !== null && school.studyOf(record).kind === 'in-session',
  );
  /** Экраны без меню школы: общие сбои на них не показаны. */
  const fullScreen = $derived(
    ['lesson', 'read', 'enroll', 'telegram', 'polis', 'dev'].includes(route.screen) ||
      (route.concept === 'a'
        ? route.screen === 'summary'
        : route.screen === 'users'),
  );
  /** Экраны, где есть ход из polis. */
  const hasPart = $derived(
    route.screen === 'student' ||
      (school.mentoredBy(route.personId) !== null &&
        (route.screen === 'now' ||
          (route.concept === 'b' && ['stream', 'course', 'tasks'].includes(route.screen)))),
  );
  /** В Б решают в карточке студента, в А — на экране задач. */
  const decides = $derived(
    route.screen === 'tasks' ||
      (route.concept === 'b' &&
        route.screen === 'student' &&
        school.mentoredBy(route.personId) !== null),
  );
  /** Что именно не запишется — словом экрана. */
  const failing = $derived(
    decides
      ? 'Следующее решение не запишется'
      : route.screen === 'pause'
        ? 'Пауза не запишется'
        : route.screen === 'enroll'
          ? 'Запись не пройдёт'
          : route.screen === 'leave'
            ? 'Уход не запишется'
            : left
              ? 'Просьба не запишется'
              : 'Следующее «Выполнено» не запишется',
  );
  const canFail = $derived(
    record !== null ||
      left !== null ||
      decides ||
      ['pause', 'enroll', 'leave'].includes(route.screen),
  );

  /** Страница users: у неё свои сбои. */
  const inUsers = $derived(usersPersonOf(route) !== null);

  /** Та же школа глазами второго: у ментора — сразу к задаче об этом студенте. */
  const lookAs = (next: Person) => {
    const about = school
      .tasksOf(next.id)
      .filter((task) => task.kind === 'student-idle' || task.kind === 'return-request')
      .find(({ recordId }) => recordId === (record ?? left)?.id);
    school.lookAs(next);
    router.open({
      concept: route.concept,
      personId: next.id,
      screen: about ? 'tasks' : 'now',
      stepId: null,
      // В А задачу открывают по ней самой, в Б — карточкой студента.
      itemId: about ? (route.concept === 'a' ? about.id : about.recordId) : null,
      program: false,
    });
  };

  /** Очередь задач и страницу users начинают с них же, остальное — с «Сейчас». */
  const restart = () => {
    school.reset();
    usersPage.reset();
    router.to(
      inUsers
        ? { screen: 'users', itemId: route.itemId }
        : { screen: route.screen === 'tasks' ? 'tasks' : 'now' },
      'open',
    );
  };
</script>

{#snippet item(title: string, note: string | null)}
  <span class="flex-1">{title}</span>
  {#if note}<span class="text-mock-muted">{note}</span>{/if}
{/snippet}

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    class="relative z-40 flex h-11 w-full items-center gap-3 bg-mock-bg px-5 font-mono text-[13px] text-mock-ink focus-visible:-outline-offset-4 focus-visible:outline-mock-ink lg:sticky lg:top-0 lg:h-9 lg:px-10"
  >
    <span class="font-semibold">Макет {route.concept === 'a' ? 'А' : 'Б'}</span>
    <span class="truncate text-mock-muted">
      {person?.name ?? route.personId}, {time}
    </span>
    <span class="ml-auto flex items-center gap-1">
      Меню <ChevronDown class="size-4" aria-hidden="true" />
    </span>
  </DropdownMenu.Trigger>

  <DropdownMenu.Portal>
    <DropdownMenu.Content
      align="end"
      sideOffset={0}
      collisionPadding={0}
      class="z-50 max-h-(--bits-dropdown-menu-content-available-height) w-[min(26rem,100vw)] overflow-y-auto rounded-b-xl bg-mock-bg pb-2 font-mono text-[13px] text-mock-ink shadow-2xl lg:mr-6"
    >
      <p class="px-5 pt-3 pb-1 text-mock-muted">
        В школе {schoolTime}. Время идёт только на занятии.
      </p>

      {#if inUsers}
        <UsersMenu />
      {:else}
        <DropdownMenu.Group>
          <DropdownMenu.GroupHeading class="mock-heading">
            Что случилось
          </DropdownMenu.GroupHeading>
          <DropdownMenu.Item
            class="mock-row"
            disabled={!studying}
            onSelect={() => record && school.jumpToReminder(record)}
          >
            {@render item(
              'До закрытия 10 минут',
              studying ? null : 'на занятии',
            )}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            class="mock-row"
            disabled={!studying}
            onSelect={() => record && school.jumpToTimeout(record)}
          >
            {@render item(
              'Прошёл час без действий',
              studying ? null : 'на занятии',
            )}
          </DropdownMenu.Item>
        </DropdownMenu.Group>

        <DropdownMenu.Group>
          <DropdownMenu.GroupHeading class="mock-heading">
            Что сломалось
          </DropdownMenu.GroupHeading>
          <DropdownMenu.CheckboxItem
            class="mock-row"
            disabled={!canFail}
            bind:checked={school.nextActionFails}
          >
            {#snippet children({ checked })}
              {@render item(failing, canFail ? null : 'на задачах')}
              {#if checked}<Check class="size-4" aria-hidden="true" />{/if}
            {/snippet}
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem
            class="mock-row"
            disabled={!hasPart}
            bind:checked={school.partMissing}
          >
            {#snippet children({ checked })}
              {@render item('Прогресс не получен', hasPart ? null : 'в потоке и карточке')}
              {#if checked}<Check class="size-4" aria-hidden="true" />{/if}
            {/snippet}
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem
            class="mock-row"
            disabled={fullScreen}
            bind:checked={school.unavailable}
          >
            {#snippet children({ checked })}
              {@render item('Сейчас недоступно', fullScreen ? 'в разделах' : null)}
              {#if checked}<Check class="size-4" aria-hidden="true" />{/if}
            {/snippet}
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.Item
            class="mock-row"
            disabled={fullScreen}
            onSelect={() => school.load(2500)}
          >
            {@render item('Долго загружается', fullScreen ? 'в разделах' : null)}
          </DropdownMenu.Item>
        </DropdownMenu.Group>
      {/if}

      <DropdownMenu.Group>
        <DropdownMenu.GroupHeading class="mock-heading">Макет</DropdownMenu.GroupHeading>
        {#if other && !inUsers}
          <DropdownMenu.Item class="mock-row" onSelect={() => lookAs(other)}>
            Глазами {school.mentoredBy(other.id) ? 'ментора' : 'студента'}: {other.name}
          </DropdownMenu.Item>
        {/if}
        <DropdownMenu.Item class="mock-row" onSelect={restart}>
          Начать заново
        </DropdownMenu.Item>
        <DropdownMenu.Item class="mock-row" onSelect={() => router.open(null)}>
          Сменить путь или концепцию
        </DropdownMenu.Item>
      </DropdownMenu.Group>
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>

<style>
  :global(.mock-heading) {
    padding: 0.75rem 1.25rem 0.25rem;
    color: var(--mock-muted);
  }

  :global(.mock-row) {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding-inline: 1.25rem;
    cursor: pointer;
    outline: none;
  }

  :global(.mock-row[data-highlighted]) {
    background: color-mix(in oklab, var(--mock-ink) 14%, transparent);
  }

  :global(.mock-row[data-disabled]) {
    opacity: 0.55;
    cursor: default;
  }
</style>
