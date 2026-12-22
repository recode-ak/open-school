import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
  type UserPublicView,
} from '@o-scl/domain/user/contract';
import { type DomainError, ErrorDef, err, ok } from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { TasksTestSet, TEST_CASE_KIND } from './tasks-test-set.test-kit';

// Мир тестов кода «Моих задач»: что отвечают `listMyTasks`, `getUsersByIds`,
// `getTelegramNicks` и `listClosedChannels` (ники людей и закрытые лички —
// отдельно от профилей).
// Задачи мир отдаёт в том порядке, в каком их отдаёт домен (давние первыми),
// страницу сужает так же, как домен (`MyTasksDqs`: за краем — последняя,
// пусто — 0); правила порядка и сужения держат тесты домена. Карточку дела
// приносит условный вклад набора (`TasksTestSet`): его ответ задаёт `refs`
// задачи — о ком, с какого момента и ждёт ли дело ещё. Профили —
// `withPerson`; кого нет — тот без профиля; закрытая личка —
// `withClosedChannel`. Часы кода экрана — `NOW`. Имена
// вымышленные.

/** Сейчас в тестах: 11.12.2026 07:00 UTC — 12:00 по Уральску. */
export const NOW = Date.UTC(2026, 11, 11, 7, 0);

/** Начало дел мира: 08.12.2026 09:35 UTC — 14:35 по Уральску, за 3 дня до `NOW`. */
export const SINCE = Date.UTC(2026, 11, 8, 9, 35);

/** Открытие задач мира: 09.12.2026 05:00 UTC — за 2 дня до `NOW`. */
export const OPENED_AT = Date.UTC(2026, 11, 9, 5, 0);

/** Люди дел мира. */
export const ALIYA = {
  userId: '00000000-0000-4000-8000-0000000a0101',
  name: 'Алия Студентова',
  nick: 'aliya_s',
} as const;
export const BAUYRZHAN = {
  userId: '00000000-0000-4000-8000-0000000a0102',
  name: 'Бауыржан Ахметов',
  nick: 'baur_a',
} as const;

/** Человек дела мира. */
export type Person = typeof ALIYA | typeof BAUYRZHAN;

/** Задача мира — так её отдаёт `listMyTasks`. */
export type TaskSeed = {
  readonly taskId: string;
  readonly kind: string;
  readonly key: string;
  readonly refs: Record<string, string>;
  readonly openedAt: number;
};

/** Что ответит условный вклад о деле задачи. */
export type CaseSeed = {
  /** О ком дело; нет — дело о себе. */
  readonly who?: Person;
  /** С какого момента дело ждёт; нет — строки «Ждёт» нет. */
  readonly since?: number;
  /** Дело у владельца уже не ждёт — вклад отвечает «дела нет». */
  readonly gone?: true;
};

const T0 = Date.UTC(2026, 7, 26, 10);

/** Профиль человека мира: так его отдаёт `getUsersByIds`; ник и личка — отдельно. */
const profileOf = (who: Person): UserPublicView => ({
  uuid: who.userId,
  name: who.name,
  createdAt: T0,
});

/** Ники людей мира по uuid: есть у обоих. */
const NICKS: Readonly<Record<string, string>> = {
  [ALIYA.userId]: ALIYA.nick,
  [BAUYRZHAN.userId]: BAUYRZHAN.nick,
};

/** Задача условного вида дела `n`: `refs` — ответ вклада. */
export const caseTask = (n: number, seed: CaseSeed = {}): TaskSeed => {
  const id = `00000000-0000-4000-8000-0000000c${String(n).padStart(4, '0')}`;
  return {
    taskId: id,
    kind: TEST_CASE_KIND,
    key: id,
    refs: {
      caseId: id,
      ...(seed.who === undefined ? {} : { who: seed.who.userId }),
      ...(seed.since === undefined ? {} : { since: String(seed.since) }),
      ...(seed.gone === undefined ? {} : { gone: 'yes' }),
    },
    openedAt: OPENED_AT,
  };
};

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

type Call = { readonly input: unknown };

export class TasksWorld {
  /** Открытые задачи зрителя в порядке домена. */
  private readonly tasks: TaskSeed[] = [];
  /** Люди с профилем; прочие — без профиля. */
  private readonly people = new Set<Person>();
  /** Люди, у которых личка бота закрыта. */
  private readonly closedChannels = new Set<string>();

  /** Задача условного вида: задачи — в порядке вызовов. */
  withCase(n: number, seed: CaseSeed = {}): this {
    this.tasks.push(caseTask(n, seed));
    return this;
  }

  /** Задача как есть — вид, которого нет среди вкладов места. */
  withTask(task: TaskSeed): this {
    this.tasks.push(task);
    return this;
  }

  /** Профиль человека; без него `getUsersByIds` его не находит. */
  withPerson(who: Person): this {
    this.people.add(who);
    return this;
  }

  /** Личка бота у человека закрыта: он есть в ответе `listClosedChannels`. */
  withClosedChannel(who: Person): this {
    this.closedChannels.add(who.userId);
    return this;
  }

  /** Набор «Моих задач» с кодом на часах `now` и мир, отвечающий на UC. */
  kit(now: () => number = () => NOW): RuntimeKit {
    const kit = new RuntimeKit(TasksTestSet.codes(now));
    kit.ucs.answer(ListMyTasksUcDef, (call) => this.page(call));
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return ok(
        [...this.people]
          .filter((who) => ids.includes(who.userId))
          .map((who) => profileOf(who)),
      );
    });
    kit.ucs.answer(ListClosedChannelsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return ok({ userIds: ids.filter((id) => this.closedChannels.has(id)) });
    });
    kit.ucs.answer(GetTelegramNicksUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return ok({
        nicks: ids.flatMap((userId) => {
          const nick = NICKS[userId];
          return nick === undefined ? [] : [{ userId, nick }];
        }),
      });
    });
    return kit;
  }

  /**
   * Страница как у домена: дело из входа среди задач — его страница; иначе
   * за краем — последняя, пусто — 0 без задачи.
   */
  private page(call: Call) {
    const input = call.input as {
      page?: number;
      task?: { kind: string; key: string };
    };
    const found = this.tasks.findIndex(
      (task) => task.kind === input.task?.kind && task.key === input.task?.key,
    );
    const asked = found < 0 ? (input.page ?? 0) : found;
    const total = this.tasks.length;
    if (total === 0) return ok({ total, page: 0 });
    const page = Math.min(asked, total - 1);
    return ok({ total, page, task: this.tasks[page] });
  }
}
