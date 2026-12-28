import { F, ModuleDef, UseCaseDef } from 'dmg-core';
import {
  AddStageUcDef,
  CreateProjectUcDef,
  ProjectsModuleDef as PackageProjectsModuleDef,
  PolisErrors,
  ProjectErrors,
} from 'open-polis/projects';
import { ReportsModuleDef as PackageReportsModuleDef } from 'open-polis/reports';
import * as v from 'valibot';

/*
 * Временный файл (D-DEBT-68): договор вложенных целей polis (его решение 281),
 * которого в пакете ещё нет. Списан дословно с `addGoal` polis (`3fc503d9`),
 * кроме отказов о ходе внешней и её стадиях (`GOAL_WRONG_STATE`, `PLAN_BUSY`):
 * стадий у целей школы нет, а код чужого агрегата не принял бы `arch:check`.
 * Выйдет пакет с ним — удалить вместе с экспортами в `contract.ts`.
 */

const project = CreateProjectUcDef.input.entries;
const stage = AddStageUcDef.input.entries;

export const AddGoalUcDef = UseCaseDef.define({
  name: 'addGoal',
  label: 'Завести цель внутри цели',
  description:
    'Заводит вложенную цель: что будет готово и, если названо, как это проверить. Встаёт последней или перед названной соседней; потом не переставить. Руководителя не назвали — ведёт руководитель внешней. Своего заказчика у вложенной нет: он у верхней. Глубина любая. Внутри цели либо стадии, либо вложенные цели; в закрытую, в сданную и в проект со своим полисом цель не кладут. Имя свободно среди соседних. Id можно дать свой: тогда повтор после обрыва ответит PROJECT_ID_TAKEN, что бы за это время ни стало с внешней, а второй цели не появится. Завели раньше и теперь переносят — happened. Слова, день и автор видны всем и остаются в истории: секретов и чужих тайн не писать.',
  type: 'command',
  aggregate: CreateProjectUcDef.aggregate,
  callers: ['user', 'system'],
  visible: true,
  policy: AddStageUcDef.policy,
  rules: [],
  // Как у polis: незнакомое поле — отказ, а не молчание
  input: v.strictObject({
    goalId: v.pipe(
      F.uuid('цели'),
      v.description('Внешняя цель: внутри неё заводят эту'),
    ),
    projectId: v.pipe(
      v.optional(F.uuid('цели')),
      v.description('Id новой цели от приложения; нет — даст сервер'),
    ),
    name: project.name,
    result: project.result,
    check: v.pipe(
      v.optional(stage.check),
      v.description('Как проверить, что готово; нет — не сказано'),
    ),
    managerId: v.pipe(
      v.optional(F.uuid('руководителя')),
      v.description('Кто ведёт; нет — руководитель внешней'),
    ),
    due: project.due,
    before: v.pipe(
      v.optional(F.uuid('цели')),
      v.description('Перед какой соседней поставить; нет — последней'),
    ),
    happened: project.happened,
  }),
  output: CreateProjectUcDef.output,
  errors: [
    ProjectErrors.NOT_FOUND,
    PolisErrors.NOT_FOUND,
    ProjectErrors.ID_TAKEN,
    PolisErrors.OWNER_APP_OTHER,
    PolisErrors.OWNER_APP_ABSENT,
    PolisErrors.CLOSED,
    ProjectErrors.HAS_OWN_POLIS,
    ProjectErrors.CLOSED,
    ProjectErrors.MANAGER_NOT_MEMBER,
    ProjectErrors.NAME_TAKEN,
  ],
  emits: [],
});

/** Модуль «Проекты» пакета и `addGoal`: по нему фасад узнаёт операцию. */
export const ProjectsModuleDef = ModuleDef.define({
  name: PackageProjectsModuleDef.name,
  label: PackageProjectsModuleDef.label,
  description: PackageProjectsModuleDef.description,
  external: true,
  dependsOn: PackageProjectsModuleDef.dependsOn,
  aggregates: PackageProjectsModuleDef.aggregates,
  useCases: [...PackageProjectsModuleDef.useCases, AddGoalUcDef],
  reactions: [],
  jobs: [],
});

/**
 * «Отчётность» пакета, зависящая от «Проектов» выше: с пакетными в графе
 * приложения было бы два модуля `projects`.
 */
export const ReportsModuleDef = ModuleDef.define({
  name: PackageReportsModuleDef.name,
  label: PackageReportsModuleDef.label,
  description: PackageReportsModuleDef.description,
  external: true,
  dependsOn: PackageReportsModuleDef.dependsOn.map((it) =>
    it.name === ProjectsModuleDef.name ? ProjectsModuleDef : it,
  ),
  aggregates: PackageReportsModuleDef.aggregates,
  useCases: PackageReportsModuleDef.useCases,
  reactions: [],
  jobs: [],
});
