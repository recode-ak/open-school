import { F, ModuleDef, UseCaseDef } from 'dmg-core';
import {
  AddStageUcDef,
  CreateProjectUcDef,
  ListProjectsUcDef,
  ImportGoalUcDef as PackageImportGoalUcDef,
  ProjectsModuleDef as PackageProjectsModuleDef,
  PolisErrors,
  ProjectErrors,
} from 'open-polis/projects';
import * as v from 'valibot';

/*
 * Временный файл (D-DEBT-68): договор вложенных целей polis (его решение 281),
 * которого в пакете ещё нет. Списан дословно с `addGoal` и `importGoal` polis
 * (`3fc503d9`), а `listNestedGoals` — в том, что сверяет перенос; кроме отказов о ходе внешней и её стадиях (`GOAL_WRONG_STATE`, `PLAN_BUSY`):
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

const past = PackageImportGoalUcDef.input.entries;

/** Перенос прошлой цели: ещё и внутрь другой, и без уроков (`3fc503d9`). */
export const ImportGoalUcDef = UseCaseDef.define({
  name: 'importGoal',
  label: PackageImportGoalUcDef.label,
  description: PackageImportGoalUcDef.description,
  type: 'command',
  aggregate: PackageImportGoalUcDef.aggregate,
  callers: ['system'],
  visible: true,
  policy: PackageImportGoalUcDef.policy,
  rules: [],
  input: v.strictObject({
    ...past,
    goalId: v.pipe(
      v.optional(F.uuid('цели')),
      v.description('Внешняя цель того же полиса; нет — кладут верхнюю'),
    ),
    before: v.pipe(
      v.optional(F.uuid('цели')),
      v.description('Перед какой соседней поставить; нет — последней'),
    ),
    lessons: v.pipe(
      v.array(past.lessons.item),
      v.description(
        'Прошлые уроки, все закрытые; пусто — своих у цели не было',
      ),
    ),
  }),
  output: PackageImportGoalUcDef.output,
  errors: [
    PolisErrors.NOT_FOUND,
    ProjectErrors.ID_TAKEN,
    ProjectErrors.DAY_AHEAD,
    ProjectErrors.NOT_FOUND,
    ProjectErrors.HAS_OWN_POLIS,
    ProjectErrors.CLOSED,
    ProjectErrors.NAME_TAKEN,
    PolisErrors.CLOSED,
    ProjectErrors.MANAGER_NOT_MEMBER,
  ],
  emits: [],
});

const listed = ListProjectsUcDef.output.item.entries;

/** Вложенные цели полиса: из ответа polis — только то, что сверяет перенос. */
export const ListNestedGoalsUcDef = UseCaseDef.define({
  name: 'listNestedGoals',
  label: 'Вложенные цели',
  description:
    'Цели внутри цели или полиса, и закрытые. Назвали goalId — прямые вложенные этой цели по порядку, без внуков. Назвали polisId — все вложенные полиса на любой глубине в порядке заведения. Верхние — в listProjects.',
  type: 'query',
  aggregate: ListProjectsUcDef.aggregate,
  callers: ['guest', 'user', 'system'],
  visible: true,
  policy: ListProjectsUcDef.policy,
  input: v.strictObject({
    goalId: v.pipe(
      v.optional(F.uuid('внешней цели')),
      v.description('Прямые вложенные этой цели; нет — назван polisId'),
    ),
    polisId: v.pipe(
      v.optional(F.uuid('полиса')),
      v.description('Все вложенные этого полиса; нет — назван goalId'),
    ),
  }),
  output: v.array(
    v.object({
      projectId: listed.projectId,
      goalId: F.uuid('внешней цели'),
      name: listed.name,
      result: project.result,
      manager: listed.manager,
      state: listed.state,
      step: F.picklist(
        ['next', 'started', 'submitted', 'accepted', 'done'],
        'хода вложенной',
      ),
      happened: v.pipe(
        v.optional(v.object({ day: F.day('заведения') })),
        v.description('Когда завели на деле; нет — в день записи'),
      ),
      closed: listed.closed,
    }),
  ),
  errors: [ProjectErrors.NOT_FOUND, PolisErrors.NOT_FOUND],
});

type PackageUseCase = (typeof PackageProjectsModuleDef.useCases)[number];
type KeptUseCase = Exclude<PackageUseCase, typeof PackageImportGoalUcDef>;

/** Операции пакета, кроме той, что описана здесь заново. */
const kept = PackageProjectsModuleDef.useCases.filter(
  (it): it is KeptUseCase => it !== PackageImportGoalUcDef,
);

/** Модуль «Проекты» пакета и вложенные цели: по нему фасад узнаёт операцию. */
export const ProjectsModuleDef = ModuleDef.define({
  name: PackageProjectsModuleDef.name,
  label: PackageProjectsModuleDef.label,
  description: PackageProjectsModuleDef.description,
  external: true,
  dependsOn: PackageProjectsModuleDef.dependsOn,
  aggregates: PackageProjectsModuleDef.aggregates,
  useCases: [...kept, AddGoalUcDef, ImportGoalUcDef, ListNestedGoalsUcDef],
  reactions: [],
  jobs: [],
});
