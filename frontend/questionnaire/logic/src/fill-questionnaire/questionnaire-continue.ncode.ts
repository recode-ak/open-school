import {
  AnswerErrors,
  GetMyAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import {
  type QuestionnaireContinueNotificationDef,
  QuestionnaireScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { CourseTitle } from '../shared/course-title';

type Note = typeof QuestionnaireContinueNotificationDef;

/**
 * Код `questionnaireContinue`: сколько осталось и курс читаются от имени
 * получателя. Анкету закончили или закрыли, пока весть шла, — отказ, и
 * уведомления нет.
 *
 * @see ./questionnaire-continue.ncode.test.ts
 */
export class QuestionnaireContinueNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { questionnaireId: askedId, courseId } = payload;
    const mine = await read(GetMyAnswerUcDef, { askedId });
    if (!mine.ok) return mine;
    const { answer, round } = mine.value;
    if (answer.state === 'finished') return AnswerErrors.FINISHED.err();
    if (round.closed) {
      const { by, at: closedAt } = round.closed;
      return RoundErrors.CLOSED.err({ by, closedAt });
    }
    const course = await CourseTitle.of(courseId, read);
    return ok({ remaining: answer.left, ...(course && { course }) });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { questionnaireId } = payload;
    return [QuestionnaireScreenDef.at({ questionnaireId })];
  }
}
