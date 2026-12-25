import {
  MyTasksScreenDef,
  OpenSchoolUiSetDef,
  ProfileUiModuleDef,
  TaskKindSocketDef,
  TasksUiModuleDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AnyUiModuleDef,
  AppCodeLoaders,
  Availability,
  type AvailabilityFns,
  CodeLoader,
  CodeLoaders,
  type DataOf,
  type InstanceView,
  type LoadContext,
  ScreenCode,
  UiSetDef,
} from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';

type Screen = typeof MyTasksScreenDef;

/** Задача «Моих задач» для теста вклада: вид задачи и `refs` у владельца. */
export type HostedTask = {
  readonly kind: string;
  readonly refs: Readonly<Record<string, string>>;
};

/** Вариант показа без подписи и «что будет»: действие и то, что решает код. */
export type ShownVariant = {
  readonly action: string;
  readonly link?: string;
  readonly disabled?: string;
};

/**
 * Показ вклада без текстов: тексты и подписи вариантов — шаблоны Def с
 * подстановкой платформы, их держит снимок карточек бота
 * (`runners/bot/src/ui/open-school-bot-task-cards.test.ts`); тест кода
 * вклада проверяет то, что решает код: варианты, `given`, `take`, `data`.
 */
export type ShownCase = {
  readonly plug: string;
  readonly key: string;
  readonly variants: readonly ShownVariant[];
  readonly given: unknown;
  readonly take: unknown;
  readonly data: unknown;
};

/**
 * Подставной код «Моих задач»: одна задача — показ вклада её вида через
 * `plugs.show` на месте `card.case`; «задачи нет» — без карточки. «О ком»,
 * «сколько ждёт» и листание — не дело вклада: их держит тест кода экрана
 * задач.
 */
class TaskCaseScreenCode extends ScreenCode<Screen> {
  override readonly actions: ActionSteps<Screen> = {
    profile: { done: TaskCaseScreenCode.hiddenDoor },
    prev: { done: TaskCaseScreenCode.hiddenDoor },
    next: { done: TaskCaseScreenCode.hiddenDoor },
    mainMenu: { done: () => MyTasksScreenDef.exits.mainMenu.with() },
  };

  /** Двери сервиса скрыты: одна задача, «о ком» — не дело вклада. */
  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    profile: () => Availability.hidden(),
    prev: () => Availability.hidden(),
    next: () => Availability.hidden(),
  };

  constructor(private readonly task: HostedTask) {
    super();
  }

  override async load({
    plugs,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const shown = await plugs.show(TaskKindSocketDef, this.task.kind, {
      refs: { ...this.task.refs },
    });
    return ok(
      shown === undefined
        ? { total: 0, page: 0 }
        : { total: 1, page: 0, card: { kind: 'case', case: shown } },
    );
  }

  /** Скрытая дверь сервиса: нажатие — дефект теста. */
  private static hiddenDoor(): never {
    throw new Error(
      'TaskCaseHost: дверь сервиса скрыта — её держит тест экрана задач',
    );
  }
}

/**
 * Хозяин места «вид задачи» для теста кода вклада у его владельца: код модуля
 * не видит кода модуля `tasks` (UI-30), поэтому настоящий экран «Мои задачи»
 * стоит в наборе с подставным кодом — одна задача, показ вклада её вида.
 * Владелец приходит своим реестром кода (настоящим); модули, куда ведут его
 * экраны и варианты, и профиль (дверь «Мои задачи») — реестрами
 * `ForeignCodes` пакета (вклады без задачи, переходам — `go` заглушкой);
 * уведомления «Моих задач» — без кода (тест вклада их не загружает).
 */
export class TaskCaseHost {
  private constructor() {}

  /**
   * Реестр кода набора: «Мои задачи» с подставным кодом на задаче `task`,
   * владелец — `owner`, модули `foreign` и профиль — `ForeignCodes`.
   */
  static codes(
    task: HostedTask,
    owner: CodeLoaders,
    foreign: readonly AnyUiModuleDef[] = [],
  ): AppCodeLoaders {
    const others = [
      ProfileUiModuleDef,
      ...foreign.filter((module) => module !== ProfileUiModuleDef),
    ];
    const set = UiSetDef.define({
      name: OpenSchoolUiSetDef.name,
      label: 'UI платформы',
      description: `Набор «Моих задач» и модуля ${owner.module.name} для тестов вклада.`,
      app: OpenSchoolUiSetDef.app,
      modules: [TasksUiModuleDef, owner.module, ...others],
    });
    return AppCodeLoaders.ofSet(set, [
      CodeLoaders.of(TasksUiModuleDef, [
        CodeLoader.screen(
          MyTasksScreenDef,
          async () => new TaskCaseScreenCode(task),
        ),
        ...TasksUiModuleDef.notifications.map((notification) =>
          CodeLoader.notification(notification, TaskCaseHost.noNotification),
        ),
      ]),
      owner,
      ...others.map((module) => ForeignCodes.of(module)),
    ]);
  }

  /** Показ задачи на открытом экране без текстов; карточки нет — `undefined`. */
  static caseOf(view: InstanceView): ShownCase | undefined {
    const { card } = view.data as DataOf<Screen>;
    if (card?.kind !== 'case') return undefined;
    const { plug, key, variants, given, take, data } = card.case;
    return {
      plug,
      key,
      variants: variants.map(
        ({ action, link, disabled }): ShownVariant => ({
          action,
          ...(link === undefined ? {} : { link }),
          ...(disabled === undefined ? {} : { disabled }),
        }),
      ),
      given,
      take,
      // Копия: `toMatchObject` Bun 1.4.4 с асимметричным матчером подменяет
      // поле полученного объекта — данные экрана не должны меняться проверкой.
      data: structuredClone(data),
    };
  }

  /** Уведомления сервиса тесту вклада не нужны: загрузка — дефект теста. */
  private static async noNotification(): Promise<never> {
    throw new Error(
      'TaskCaseHost: уведомления «Моих задач» тест вклада не загружает',
    );
  }
}
