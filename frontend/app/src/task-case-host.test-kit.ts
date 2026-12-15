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
  type AnyPlugDef,
  type AnyUiModuleDef,
  AppCodeLoaders,
  Availability,
  type AvailabilityFns,
  CodeLoader,
  CodeLoaders,
  type DataOf,
  type LoadContext,
  PlugCode,
  ScreenCode,
  UiSetDef,
} from 'dmg-ui';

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
 * Код вклада чужого модуля: дела нет — показа нет. У перехода вклада — шаг,
 * который не исполнится (показа нет): юнит вклада требует `go` каждому
 * варианту-переходу, а `ForeignCodes` пакета его не даёт.
 */
class AbsentPlugCode extends PlugCode<AnyPlugDef, never> {
  override readonly go: Readonly<Record<string, () => never>>;

  constructor(def: AnyPlugDef) {
    super();
    this.go = Object.fromEntries(
      Object.values(def.variants)
        .filter((variant) => variant.kind === 'go')
        .map((variant) => [variant.variant, AbsentPlugCode.noCase]),
    );
  }

  override async load(): Promise<undefined> {
    return undefined;
  }

  /** Перехода без показа нет: вызов — дефект теста. */
  private static noCase(): never {
    throw new Error(
      'TaskCaseHost: у чужого вклада нет показа — нет и перехода',
    );
  }
}

/**
 * Хозяин места «вид дела» для теста кода вклада у его владельца: код модуля
 * не видит кода модуля `tasks` (UI-30), поэтому настоящий экран «Мои задачи»
 * стоит в наборе с подставным кодом — одна задача, показ вклада её вида.
 * Владелец приходит своим реестром кода (настоящим); модули, куда ведут его
 * экраны и варианты, и профиль (дверь «Мои задачи») — с пустым реестром;
 * уведомления «Моих задач» — без кода (тест вклада их не загружает).
 */
export class TaskCaseHost {
  private constructor() {}

  /**
   * Реестр кода набора: «Мои задачи» с подставным кодом на задаче `task`,
   * владелец — `owner`, модули `foreign` и профиль — пустые реестры.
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
      ...others.map((module) => TaskCaseHost.foreign(module)),
    ]);
  }

  /**
   * Реестр чужого модуля: экраны и уведомления — как `ForeignCodes` пакета
   * (загрузка — бросок с именем модуля), вклады — без дела, с шагом у
   * каждого перехода (`AbsentPlugCode`).
   */
  private static foreign(module: AnyUiModuleDef): CodeLoaders {
    const absent = async (): Promise<never> => {
      throw new Error(
        `TaskCaseHost: код модуля ${module.name} в этом наборе не нужен`,
      );
    };
    return CodeLoaders.of(module, [
      ...module.screens.map((screen) => CodeLoader.screen(screen, absent)),
      ...module.notifications.map((notification) =>
        CodeLoader.notification(notification, absent),
      ),
      ...module.plugs.map((plug) =>
        CodeLoader.plug(plug, async () => new AbsentPlugCode(plug)),
      ),
    ]);
  }

  /** Уведомления сервиса тесту вклада не нужны: загрузка — дефект теста. */
  private static async noNotification(): Promise<never> {
    throw new Error(
      'TaskCaseHost: уведомления «Моих задач» тест вклада не загружает',
    );
  }
}
