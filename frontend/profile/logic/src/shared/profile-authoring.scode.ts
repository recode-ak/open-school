import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import { GetCourseUsageUcDef } from '@o-scl/domain/stream/contract';
import {
  PageWindow,
  ProfileAchievements,
  ProfileWindows,
  Silence,
  Visible,
} from '@o-scl/fe-app';
import {
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  StudentCardScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Screen = typeof ProfileAuthoringScreenDef;

/**
 * Код окна «Авторство»: курсы автора (без статуса: домен отдаёт
 * опубликованные); модули не читаются и не показываются. Курсы — обязательное
 * чтение: окно и есть эти данные, отказ — отказ экрана. Карточка — курс номер
 * `page`, за концом — последний; «Модулей» — длина его программы, остальное —
 * `getCourseUsage` только для показанного курса и декоративно: отказ — строк
 * использования нет. Промолчал сервис потоков — неполученное названо в данных.
 *
 * @see ./profile-authoring.scode.test.ts
 */
export class ProfileAuthoringScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    prev: {
      done: ({ params, data }) =>
        ProfileAuthoringScreenDef.at({
          userId: params.userId,
          page: data.index - 1,
        }),
    },
    next: {
      done: ({ params, data }) =>
        ProfileAuthoringScreenDef.at({
          userId: params.userId,
          page: data.index + 1,
        }),
    },
    study: {
      done: ({ params }) => StudentCardScreenDef.at({ userId: params.userId }),
    },
    mentoring: {
      done: ({ params }) =>
        ProfileMentoringScreenDef.at({ userId: params.userId, page: 0 }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
    next: ({ data }) =>
      Visible.when(PageWindow.hasNext(data.index, data.courses)),
    ...ProfileWindows.switches('author'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const authorId = params.userId;
    const [courses, others] = await Promise.all([
      read(ListCoursesUcDef, { authorId }),
      ProfileAchievements.load(read, authorId, 'author'),
    ]);
    if (!courses.ok) return courses;

    const {
      rows: [course],
      page: index,
    } = PageWindow.of(courses.value, params.page, 1);
    const usage =
      course === undefined
        ? undefined
        : await read(GetCourseUsageUcDef, { courseId: course.uuid });
    return ok({
      ...(others.kinds.length === 0 ? {} : { otherAchievements: others.kinds }),
      ...(others.silence === undefined
        ? {}
        : { silentKinds: others.silence.kinds }),
      ...(course === undefined
        ? {}
        : {
            item: {
              title: course.title,
              modules: course.moduleIds.length,
              ...(usage?.ok === true ? { usage: usage.value } : {}),
              ...(usage?.ok === false && Silence.is(usage.error)
                ? { usageSilent: true }
                : {}),
            },
          }),
      index,
      courses: courses.value.length,
    });
  }
}
