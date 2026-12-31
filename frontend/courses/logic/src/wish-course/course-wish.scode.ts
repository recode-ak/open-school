import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  GetOpenCourseQuestionnaireUcDef,
  ListUserWishesUcDef,
} from '@o-scl/domain/wish/contract';
import {
  CourseWishScreenDef,
  NOT_NOW_TEXTS,
  QuestionnaireScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  type ParamsOf,
  ScreenCode,
} from 'dmg-ui';
import type { CoursesSubject } from '../shared/courses-subject';
import { TargetWish } from '../shared/target-wish';

type Wish = typeof CourseWishScreenDef;

/**
 * Код желания курса: состояние — по активному желанию субъекта на курс.
 * Действия пишут и перечитывают тот же экран; гонки «желание уже есть» и
 * «желания уже нет» перехвачены — экран покажет актуальное состояние.
 * Отказ чтения курса или желаний закрывает экран: без них он бессмыслен;
 * отказ чтения анкеты прячет только «Продолжить анкету».
 */
export class CourseWishScreenCode extends ScreenCode<Wish, CoursesSubject> {
  override readonly actions: Partial<ActionSteps<Wish, CoursesSubject>> = {
    want: {
      command: ({ params }) => ({ courseId: params.courseId }),
      done: ({ params }, output) =>
        output.questionnaireId === undefined
          ? CourseWishScreenDef.at(params)
          : QuestionnaireScreenDef.at({
              questionnaireId: output.questionnaireId,
              intro: true,
            }),
      caught: ({ params }, error) => this.again(params, error),
    },
    questionnaire: {
      done: ({ data }) => {
        if (data.questionnaireId === undefined) {
          throw new Error('courseWish: «Продолжить анкету» без анкеты');
        }
        return QuestionnaireScreenDef.at({
          questionnaireId: data.questionnaireId,
        });
      },
    },
    cancel: {
      command: ({ params }) => ({ kind: 'course', courseId: params.courseId }),
      done: ({ params }) => CourseWishScreenDef.at(params),
      caught: ({ params }, error) => this.again(params, error),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Wish, CoursesSubject>
  > = {
    want: TargetWish.want,
    questionnaire: ({ data }) =>
      data.canResume && data.questionnaireId !== undefined
        ? Availability.yes()
        : Availability.hidden(),
    cancel: TargetWish.cancel,
  };

  /** Гонка — экран как есть сейчас; polis не ответил — ещё и просьба повторить. */
  private again(params: ParamsOf<Wish>, { code }: DomainError) {
    const to = CourseWishScreenDef.at(params);
    return Object.hasOwn(NOT_NOW_TEXTS, code)
      ? { to, note: CourseWishScreenDef.notes.notNow.with() }
      : to;
  }

  override async load({
    params,
    read,
    context,
  }: LoadContext<Wish, CoursesSubject>): Promise<
    Result<DataOf<Wish>, DomainError>
  > {
    if (context.subject === undefined) {
      throw new Error('courseWish без субъекта');
    }
    const course = await read(GetCourseUcDef, { courseId: params.courseId });
    if (!course.ok) return course;
    const wishes = await read(ListUserWishesUcDef, {});
    if (!wishes.ok) return wishes;
    const { courseId } = params;
    const wish = TargetWish.of(wishes.value, context.subject.uuid, {
      ...{ kind: 'course', courseId },
    });
    const found = wish.canResume
      ? await read(GetOpenCourseQuestionnaireUcDef, { courseId })
      : undefined;
    const open = found?.ok ? found.value.questionnaire : undefined;
    return ok({
      ...{ title: course.value.title, ...wish },
      ...(open && {
        ...{ questionnaireId: open.questionnaireId, remaining: open.left },
      }),
    });
  }
}
