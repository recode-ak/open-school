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
  type LoadContext,
  ScreenCode,
  UiSetDef,
} from 'dmg-ui';
import { ForeignCodes } from 'dmg-ui/testing';

type Screen = typeof MyTasksScreenDef;

/** Задача «Моих задач» для теста вклада: вид дела и `refs` у владельца. */
export type HostedTask = {
  readonly kind: string;
  readonly refs: Readonly<Record<string, string>>;
};

/**
 * Подставной код «Моих задач»: одна задача — показ вклада её вида через
 * `plugs.show` на месте `card.case`; «дела нет» — без карточки. «О ком»,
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
 * Хозяин места «вид дела» для теста кода вклада у его владельца: код модуля
 * не видит кода модуля `tasks` (UI-30), поэтому настоящий экран «Мои задачи»
 * стоит в наборе с подставным кодом — одна задача, показ вклада её вида.
 * Владелец приходит своим реестром кода (настоящим); модули, куда ведут его
 * экраны и варианты, и профиль (дверь «Мои задачи») — реестрами
 * `ForeignCodes` пакета (вклады без дела, переходам — `go` заглушкой);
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

  /** Уведомления сервиса тесту вклада не нужны: загрузка — дефект теста. */
  private static async noNotification(): Promise<never> {
    throw new Error(
      'TaskCaseHost: уведомления «Моих задач» тест вклада не загружает',
    );
  }
}
