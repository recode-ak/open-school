import {
  ListOwnStudentsUcDef,
  type StudentView,
} from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import { type DomainError, ErrorDef, err, ok } from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { HomeTestSet } from './home-test-set.test-kit';

// Мир тестов кода главного меню: чтения — `listOwnStudents` (есть ли у
// человека записи студента) и `listMyTasks` (сколько задач ждут его решения;
// задачи меню не читает — только число). Кто смотрит, определяет субъект
// контекста: доступность «Менторинга» читается с него, а не из мира.
// Содержимое записей меню не читает — нужно только их число, поэтому запись
// мира — минимум, которого хватает ответу. Имена вымышленные.

/** Человек мира: ментор школы и модератор — признаки субъекта, а не данные мира. */
export type PersonSeed = {
  readonly name?: string;
  readonly nameSource?: 'default' | 'given';
  readonly mentor?: boolean;
  readonly moderator?: boolean;
};

/** Имя человека мира по умолчанию — как в примерах экрана. */
export const PERSON_NAME = 'Алия';

/**
 * Поддельный субъект канала: то, что экран читает у человека (`isSchoolMentor`,
 * `isModerator`, `isNameDefault`, `name`); настоящий `OpenSchoolSubject` — боевой путь
 * мировых тестов. Сид `nameSource: 'default'` — временное имя.
 */
export const personOf = (seed: PersonSeed = {}) => ({
  isSchoolMentor: () => seed.mentor === true,
  isModerator: () => seed.moderator === true,
  isNameDefault: () => seed.nameSource === 'default',
  name: () => seed.name ?? PERSON_NAME,
});

/** Контекст рендера с субъектом; `undefined` — нет человека. */
export const subjectContext = (
  subject: ReturnType<typeof personOf> | undefined,
) => ({
  subject,
});

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

const RECORD_AT = Date.UTC(2026, 11, 1, 9);

/** Запись студента как её отдаёт домен: учится, без занятий; меню читает только число записей. */
const recordOf = (n: number): StudentView => ({
  uuid: `00000000-0000-4000-8000-0000000e1${String(n).padStart(3, '0')}`,
  streamId: '00000000-0000-4000-8000-0000000a0001',
  userId: '00000000-0000-4000-8000-0000000b0001',
  enrolledAt: RECORD_AT,
  status: 'active',
  currentStepId: '00000000-0000-4000-8000-0000000e0002',
  steps: [],
  createdAt: RECORD_AT,
  updatedAt: RECORD_AT,
  version: 1,
  session: {},
  outcome: { category: 'in_progress', signs: [] },
  inProgress: true,
  enrolled: false,
  neverStarted: false,
  passed: false,
});

/** Мир меню: есть ли у человека записи студента и сколько задач ждут его решения. */
export class HomeWorld {
  private records = 0;
  private tasks = 0;

  /** У человека `count` записей студента (по умолчанию одна). */
  withStudy(count = 1): this {
    this.records = count;
    return this;
  }

  /** Решения человека ждут `count` задач. */
  withTasks(count: number): this {
    this.tasks = count;
    return this;
  }

  /** Набор меню с кодом и мир, отвечающий на чтения записей и задач. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(HomeTestSet.codes());
    kit.ucs.answer(ListOwnStudentsUcDef, () =>
      ok(
        Array.from({ length: this.records }, (_, i) => ({
          student: recordOf(i + 1),
        })),
      ),
    );
    kit.ucs.answer(ListMyTasksUcDef, () => ok({ total: this.tasks, page: 0 }));
    return kit;
  }
}
