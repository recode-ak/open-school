import type { CourseView, ModuleView } from '@o-scl/domain/course/contract';
import { GetCourseUcDef, GetModuleUcDef } from '@o-scl/domain/course/contract';
import { ListUserWishesUcDef } from '@o-scl/domain/wish/contract';
import type { WishState, WishStatus } from '@o-scl/domain/wish/testing';
import { type DomainError, ErrorDef, err, ok } from 'dmg-core';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';

/** Субъект, чьи желания читает экран, и посторонний субъект. */
export const USER = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';
export const OTHER_USER = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

/** Курсы и модули экранов желаний. */
export const COURSE_ID = '0b9d3a52-6f0e-4c1c-9d58-2f4f0e1a7a01';
export const MODULE_ID = '5c1e7a90-3b2d-4f6e-8a14-9d0c2b7e4f02';

export const COURSE_TITLE = 'JavaScript с нуля';
export const MODULE_TITLE = 'Основы JavaScript';

const T0 = Date.UTC(2026, 7, 26, 10);

type Target = WishState['target'];

/** Цель-курс и цель-модуль. */
export const courseTarget = (courseId = COURSE_ID): Target => ({
  kind: 'course',
  courseId,
});
export const moduleTarget = (moduleId = MODULE_ID): Target => ({
  kind: 'module',
  moduleId,
});

let counter = 0;

/** Запись желания; `uuid` — уникальный на вызов, субъект по умолчанию — `USER`. */
export const wishState = (
  status: WishStatus,
  target: Target,
  extra: Partial<WishState> = {},
): WishState => {
  counter += 1;
  return {
    uuid: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    userId: USER,
    target,
    status,
    createdAt: T0 + counter,
    updatedAt: T0 + counter,
    version: 1,
    ...extra,
  };
};

/** Контекст рендера с субъектом `uuid`: экран читает `context.subject.uuid`. */
export const subjectContext = (uuid: string = USER) => ({
  subject: { uuid, hasRole: () => false },
});

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** `listUserWishes` отвечает текущим содержимым `wishes` — действие правит его, перечитывание видит. */
export const serveWishes = (kit: RuntimeKit, wishes: WishState[]) =>
  kit.ucs.answer(ListUserWishesUcDef, () => ok([...wishes]));

/** `getCourse` отвечает курсом `COURSE_TITLE`. */
export const serveCourse = (kit: RuntimeKit) =>
  kit.ucs.answer(GetCourseUcDef, ok(courseView()));

/** `getModule` отвечает модулем `MODULE_TITLE`. */
export const serveModule = (kit: RuntimeKit) =>
  kit.ucs.answer(GetModuleUcDef, ok(moduleView()));

/** Курс мира: `COURSE_ID`, `COURSE_TITLE`, полный ответ `getCourse`. */
export const courseView = (): CourseView => ({
  uuid: COURSE_ID,
  title: COURSE_TITLE,
  description: 'Первый курс',
  authorId: OTHER_USER,
  status: 'published',
  moduleIds: [MODULE_ID],
  stages: [],
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});

/** Модуль мира: `MODULE_ID`, `MODULE_TITLE`, полный ответ `getModule`. */
export const moduleView = (): ModuleView => ({
  uuid: MODULE_ID,
  title: MODULE_TITLE,
  description: 'Первый модуль',
  authorId: OTHER_USER,
  status: 'published',
  projects: [],
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});
