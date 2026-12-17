import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import type { RequestQuestionnaireScreenDef } from '@o-scl/ui';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import { type DataOf, type LoadContext, ScreenCode } from 'dmg-ui';
import { NO_NAME } from '../decide-enrollment-request/enrollment-requests.scode';

type Screen = typeof RequestQuestionnaireScreenDef;

/**
 * Код анкеты подавшего заявку: ответы и право — `getRequestQuestionnaire`
 * (желания: ментор потока, пока заявка ждёт); отказ права — `closed` одной
 * фразой, без причины; прочий отказ — экран отказывает. Имя — одно
 * `getUsersByIds` (нет профиля или отказ — «Студент», как у вклада заявки);
 * анкета есть — курс `getCourse` (отказ — без названия) и `shown`, нет —
 * `none`.
 *
 * @see ./request-questionnaire.scode.test.ts
 */
export class RequestQuestionnaireScreenCode extends ScreenCode<Screen> {
  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const answers = await read(GetRequestQuestionnaireUcDef, {
      studentId: params.studentId,
    });
    if (!answers.ok) {
      return answers.error.code === CoreErrors.ACCESS_DENIED.code
        ? ok({ state: 'closed' })
        : answers;
    }
    const { userId, questionnaire } = answers.value;
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === userId) : undefined)
        ?.name ?? NO_NAME;
    if (questionnaire === undefined) return ok({ state: 'none', name });
    const course = await read(GetCourseUcDef, {
      courseId: questionnaire.courseId,
    });
    return ok({
      state: 'shown',
      name,
      ...(course.ok && { courseTitle: course.value.title }),
      completedAt: questionnaire.completedAt,
      answers: questionnaire.answers,
    });
  }
}
