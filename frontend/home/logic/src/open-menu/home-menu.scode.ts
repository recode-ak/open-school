import { ListOwnStudentsUcDef } from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import { Silence, Visible } from '@o-scl/fe-app';
import {
  CourseCardScreenDef,
  type HomeMenuScreenDef,
  MentorStreamsScreenDef,
  MyTasksScreenDef,
  ProfileScreenDef,
  SchoolHubScreenDef,
  StudyHubScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { HomeSubject } from '../home-subject.types';

type Screen = typeof HomeMenuScreenDef;

/**
 * Код «Главного меню»: данные — имя субъекта, признак записей студента
 * (`listOwnStudents`) и число задач, которые ждут решения человека
 * (`listMyTasks`). Отказ чтения скрывает только свою кнопку: «Моя учёба» или
 * «На мне». Молчит polis — обе остаются: о записях его спрашивают, только
 * когда они есть, а есть ли задачи, неизвестно — «На мне» идёт без числа. «Менторинг» — по субъекту: ментор школы или модератор; это показ, а
 * не защита — права на потоки проверяет UC. Имя временное — в приветствие
 * не идёт, вместо него признак `nameMissing`. Субъекта нет — состав гостя.
 *
 * @see ./home-menu.scode.test.ts
 */
export class HomeMenuScreenCode extends ScreenCode<Screen, HomeSubject> {
  override readonly actions: Partial<ActionSteps<Screen, HomeSubject>> = {
    school: { done: () => SchoolHubScreenDef.at({}) },
    courses: { done: () => CourseCardScreenDef.at({}) },
    study: { done: () => StudyHubScreenDef.at({}) },
    tasks: { done: () => MyTasksScreenDef.at({}) },
    mentoring: { done: () => MentorStreamsScreenDef.at({}) },
    profile: { done: () => ProfileScreenDef.at({}) },
  };

  override readonly availability: Partial<
    AvailabilityFns<Screen, HomeSubject>
  > = {
    study: ({ data }) =>
      data.hasStudy ? Availability.yes() : Availability.hidden(),
    tasks: ({ data }) => Visible.when(data.hasTasks),
    mentoring: ({ subject }) =>
      subject !== undefined &&
      (subject.isSchoolMentor() || subject.isModerator())
        ? Availability.yes()
        : Availability.hidden(),
  };

  override async load({
    read,
    context,
  }: LoadContext<Screen, HomeSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const own = await read(ListOwnStudentsUcDef, {});
    const tasks = await read(ListMyTasksUcDef, {});
    const subject = context.subject;
    const nameMissing = subject?.isNameDefault() ?? false;
    return ok({
      name: nameMissing ? '' : (subject?.name() ?? ''),
      hasStudy: own.ok ? own.value.length > 0 : Silence.is(own.error),
      nameMissing,
      hasTasks: tasks.ok ? tasks.value.total > 0 : Silence.is(tasks.error),
      ...(tasks.ok && tasks.value.total > 0
        ? { tasksCount: tasks.value.total }
        : {}),
    });
  }
}
