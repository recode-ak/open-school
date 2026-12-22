import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import {
  GetUsersByIdsUcDef,
  type UserPublicView,
} from '@o-scl/domain/user/contract';
import {
  CardGuard,
  ClosedChannels,
  ProfilePerson,
  TelegramNicks,
  Visible,
} from '@o-scl/fe-app';
import {
  MyTasksScreenDef,
  ProfileScreenDef,
  TaskKindSocketDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  type ParamsOf,
  ScreenCode,
} from 'dmg-ui';
import type {
  FirstRead,
  MyTask,
  MyTaskCard,
  MyTasksPlugs,
  MyTasksRead,
  ShownPage,
  ShownTask,
  TaskCase,
} from './my-tasks.types';
import { WaitingDays } from './waiting-days';

type Screen = typeof MyTasksScreenDef;
type Data = DataOf<Screen>;
type Params = ParamsOf<Screen>;

/**
 * Код «Моих задач» — экрана сервисного модуля: задачи и фактическая страница —
 * `listMyTasks`; карточку дела приносит вклад владельца в место «вид дела»
 * (`plugs.show` по виду задачи, `given` — её `refs`). Вклад ответил «дела
 * нет» — задачу экран не показывает и не считает, даже если реакция владельца
 * её ещё не закрыла: на её месте соседняя. Вида нет среди вкладов места —
 * карточка `other` с днями от открытия задачи. По `take` вклада: `who` —
 * «о ком» одним `getUsersByIds` (профиля нет или отказ — без человека,
 * `directClosed` false), ник человека — там же, `TelegramNicks` (отказ —
 * человек без ника), закрытая личка бота — `ClosedChannels` (отказ — без
 * пометки), `since` — календарные дни ожидания по зоне места.
 * Открыт по ссылке «▶️ К задаче» (`kind` и `key`) — первое чтение со своим
 * делом: страницу выбирает домен среди открытых задач вызывающего; закрытое
 * или чужое — страница адреса. Листание ведёт по номеру — ключ уходит.
 * Имён владельцев дел код не знает. Часы — `now`, у сборки — системные.
 *
 * @see ./my-tasks.scode.test.ts
 */
export class MyTasksScreenCode extends ScreenCode<Screen> {
  override readonly actions: ActionSteps<Screen> = {
    profile: {
      done: ({ data }) =>
        ProfileScreenDef.at({ userId: MyTasksScreenCode.about(data).userId }),
    },
    prev: { done: ({ data }) => MyTasksScreenDef.at({ page: data.page - 1 }) },
    next: { done: ({ data }) => MyTasksScreenDef.at({ page: data.page + 1 }) },
    mainMenu: { done: () => MyTasksScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    profile: ({ data }) =>
      Visible.when(
        data.card?.kind === 'case' && data.card.about?.person !== undefined,
      ),
    prev: ({ data }) => Visible.when(data.page > 0),
    next: ({ data }) => Visible.when(data.page < data.total - 1),
  };

  constructor(private readonly now: () => number = Date.now) {
    super();
  }

  override async load({
    params,
    read,
    plugs,
    context,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const mine = await MyTasksScreenCode.page(
      MyTasksScreenCode.firstRead(params),
      read,
      plugs,
    );
    if (!mine.ok) return mine;
    const { total, page, shown } = mine.value;
    if (shown === undefined) return ok({ total, page });
    const waiting = new WaitingDays(context.timeZone, this.now());
    const days = (since: number): number => waiting.since(since);
    return ok({
      total,
      page,
      card: await MyTasksScreenCode.card(shown, days, read),
    });
  }

  /**
   * Карточка задачи: `other` — дни от открытия задачи; показ вклада — «о ком»
   * по `take.who`, «сколько ждёт» по `take.since`, каждое независимо.
   */
  private static async card(
    { task, shown }: ShownTask,
    days: (since: number) => number,
    read: MyTasksRead,
  ): Promise<MyTaskCard> {
    if (shown === 'other') {
      return { kind: 'other', waitingDays: days(task.openedAt) };
    }
    const { who, since } = shown.take;
    return {
      kind: 'case',
      case: shown,
      ...(who === undefined
        ? {}
        : { about: await MyTasksScreenCode.aboutOf(who, read) }),
      ...(since === undefined ? {} : { waiting: { days: days(since), since } }),
    };
  }

  /**
   * Первое чтение `listMyTasks` по адресу: вид и ключ дела вместе — страница
   * этого дела среди своих открытых (нет — `page`); один из двух — как без
   * них.
   */
  private static firstRead({ page = 0, kind, key }: Params): FirstRead {
    return kind === undefined || key === undefined
      ? { page }
      : { page, task: { kind, key } };
  }

  /**
   * Страница задач без задач, на которые вклад ответил «дела нет»: такая
   * задача не в счёте, на её месте — соседняя: следующая, за последней —
   * предыдущая; «дела нет» и у соседней — следующая за ней.
   */
  private static async page(
    asked: FirstRead,
    read: MyTasksRead,
    plugs: MyTasksPlugs,
  ): Promise<Result<ShownPage, DomainError>> {
    const mine = await read(ListMyTasksUcDef, asked);
    if (!mine.ok) return mine;
    const { total, page } = mine.value;
    let skipped = 0;
    let task = mine.value.task;
    for (let at = page; task !== undefined; ) {
      const shown = await MyTasksScreenCode.shown(task, plugs);
      if (shown !== undefined) {
        return ok({ total: total - skipped, page, shown: { task, shown } });
      }
      skipped += 1;
      at += 1;
      if (at >= total) break;
      const next = await read(ListMyTasksUcDef, { page: at });
      if (!next.ok) return next;
      task = next.value.task;
    }
    for (let at = page - 1; at >= 0; at -= 1) {
      const previous = await read(ListMyTasksUcDef, { page: at });
      if (!previous.ok) return previous;
      const before = previous.value.task;
      if (before === undefined) break;
      const shown = await MyTasksScreenCode.shown(before, plugs);
      if (shown !== undefined) {
        return ok({
          total: total - skipped,
          page: at,
          shown: { task: before, shown },
        });
      }
      skipped += 1;
    }
    return ok({ total: total - skipped, page: 0 });
  }

  /**
   * Ответ вклада вида задачи: показ; вида нет среди вкладов места — `other`;
   * вклад ответил «дела нет» — `undefined`.
   */
  private static async shown(
    task: MyTask,
    plugs: MyTasksPlugs,
  ): Promise<TaskCase | 'other' | undefined> {
    if (!plugs.keys(TaskKindSocketDef).includes(task.kind)) return 'other';
    return plugs.show(TaskKindSocketDef, task.kind, { refs: task.refs });
  }

  /**
   * «О ком» по человеку дела: профиль, ник и закрытая личка — по чтению на
   * каждое; профиля нет или отказ — без человека и без пометки, ника нет или
   * отказ — человек без ника, отказ о личке — без пометки.
   */
  private static async aboutOf(userId: string, read: MyTasksRead) {
    const [user, nicks, closed] = await Promise.all([
      MyTasksScreenCode.profile(userId, read),
      TelegramNicks.read(read, [userId]),
      ClosedChannels.read(read, [userId]),
    ]);
    return {
      userId,
      ...(user === undefined
        ? {}
        : { person: ProfilePerson.of(user, nicks.of(userId)) }),
      directClosed: user !== undefined && closed.has(userId),
    };
  }

  /** Профиль человека; нет или чтение отказало — `undefined`. */
  private static async profile(
    userId: string,
    read: MyTasksRead,
  ): Promise<UserPublicView | undefined> {
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    return users.ok
      ? users.value.find((one) => one.uuid === userId)
      : undefined;
  }

  /** «О ком» карточки из данных шага; без него «Профиль» скрыт доступностью. */
  private static about(data: Data) {
    return CardGuard.required(
      data.card?.kind === 'case' ? data.card.about : undefined,
      'myTasks',
      'человека карточки',
    );
  }
}
