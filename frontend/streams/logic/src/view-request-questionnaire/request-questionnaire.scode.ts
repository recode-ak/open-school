import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { People } from '@o-scl/fe-app';
import type { RequestQuestionnaireScreenDef } from '@o-scl/ui';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import { type DataOf, type LoadContext, ScreenCode } from 'dmg-ui';
import { NO_NAME } from '../decide-enrollment-request/enrollment-requests.scode';

type Screen = typeof RequestQuestionnaireScreenDef;

/**
 * Код анкеты подавшего заявку: ответы — `getRequestQuestionnaire` (желания),
 * отказ права — `closed`, прочий — отказ экрана. Имя — одно
 * `getUsersByIds` (нет профиля или отказ — «Студент», как у вклада заявки);
 * анкета есть — курс `getCourse` (отказ — без названия) и `shown`, ответы
 * стёрты — `erased` с днём, анкеты нет — `none`.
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
    const people = await People.readOrNone(read, [userId]);
    const name = people.nameOf(userId) ?? NO_NAME;
    if (questionnaire === undefined) return ok({ state: 'none', name });
    const course = await read(GetCourseUcDef, {
      courseId: questionnaire.courseId,
    });
    const whose = {
      name,
      ...(course.ok && { courseTitle: course.value.title }),
    };
    const { erasedAt } = questionnaire;
    if (erasedAt !== undefined) {
      return ok({ state: 'erased', ...whose, erasedAt });
    }
    return ok({
      state: 'shown',
      ...whose,
      completedAt: questionnaire.completedAt,
      answers: questionnaire.answers,
    });
  }
}
