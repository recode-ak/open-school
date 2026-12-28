import {
  AddGoalUcDef,
  CreateProjectUcDef,
  GetProjectUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { ReportsModuleDef } from '@o-scl/domain/reports/contract';
import {
  type Caller,
  CoreErrors,
  type Identified,
  type InputOf,
  type OutputOf,
  type Trace,
} from 'dmg-core';
import {
  type AnyModuleFromDef,
  type AppMode,
  type ModuleClient,
  type ModuleFactory,
  remoteModule,
} from 'dmg-core/app';
import { type OpenPolisSource, projects, reports } from 'open-polis/connect';

/**
 * Временный (D-DEBT-68): в пакете `open-polis` ещё нет `addGoal`, поэтому
 * вложенную цель здесь заводит `createProject` — рядом, под именем
 * «Внешняя: вложенная». Вложенности у такого polis нет: каскад и отказы
 * внешней цели проверяет только заглушка операций (`PolisGoals`). Живому polis
 * плоские цели не нужны, поэтому мост работает в тестах и в памяти.
 *
 * @see ./nested-goals-bridge.test.ts
 */
export class NestedGoalsBridge {
  private readonly isOpen: boolean;

  constructor(
    private readonly source: OpenPolisSource,
    mode: AppMode,
  ) {
    this.isOpen = 'companies' in source || mode === 'test';
  }

  /** Боевой запуск ждёт пакета: без него учёба в polis записалась бы наполовину. */
  static guard(mode: AppMode): void {
    if (mode !== 'production') return;
    throw new Error(
      'open-polis без addGoal: до подъёма пакета в production нельзя (D-DEBT-68)',
    );
  }

  /**
   * Модуль «Проекты» с `addGoal` — вместо `projects(…)` пакета. Прочее идёт в
   * модуль пакета напрямую: пройди запрос человека через оба, второй счёл бы
   * его повтором.
   */
  projects<U extends Identified>(): ModuleFactory<U> {
    return {
      def: ProjectsModuleDef,
      create: (deps) => {
        const inner = projects<U>(this.source).create(deps);
        const client = {
          dispatch: ({ input }, caller, trace) =>
            this.add(inner, input as never, caller, trace),
        } as ModuleClient<typeof ProjectsModuleDef, U>;
        const module = remoteModule(ProjectsModuleDef, client, deps);
        const addGoal = module.dispatch.bind(module);
        module.dispatch = (command, caller, trace) =>
          command.uc === AddGoalUcDef.name
            ? addGoal(command, caller, trace)
            : inner.dispatch(command, caller, trace);
        return module;
      },
    };
  }

  /** Модуль «Отчётность» пакета — под Def, что зависит от «Проектов» моста. */
  reports<U extends Identified>(): ModuleFactory<U> {
    return {
      def: ReportsModuleDef,
      create: (deps) => {
        const inner = reports<U>(this.source).create(deps);
        const client = {} as ModuleClient<typeof ReportsModuleDef, U>;
        const module = remoteModule(ReportsModuleDef, client, deps);
        module.dispatch = inner.dispatch.bind(inner);
        return module;
      },
    };
  }

  private async add<U extends Identified>(
    inner: AnyModuleFromDef<U>,
    goal: InputOf<typeof AddGoalUcDef>,
    caller: Caller<U>,
    trace: Trace,
  ) {
    if (!this.isOpen) {
      return CoreErrors.OPERATION_NOT_FOUND.err({
        module: ProjectsModuleDef.name,
        uc: AddGoalUcDef.name,
      });
    }
    const { goalId, projectId, name, result, managerId } = goal;
    const outer = await inner.dispatch(
      GetProjectUcDef.command({ projectId: goalId }) as never,
      caller,
      trace,
    );
    if (!outer.ok) return outer;
    // Тип модуля стёрт: операция та, чей Def назван выше
    const { polis, name: outerName } = outer.value as OutputOf<
      typeof GetProjectUcDef
    >;
    return inner.dispatch(
      CreateProjectUcDef.command({
        projectId,
        polisId: polis.polisId,
        name: `${outerName}: ${name}`,
        result,
        managerId,
      }) as never,
      caller,
      trace,
    );
  }
}
