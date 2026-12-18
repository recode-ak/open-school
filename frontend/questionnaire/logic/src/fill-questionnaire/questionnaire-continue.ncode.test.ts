import { describe, expect, test } from 'bun:test';
import { QuestionnaireErrors } from '@o-scl/domain/questionnaire/contract';
import { QuestionnaireScreenDef } from '@o-scl/ui';
import { err, ok } from 'dmg-core';
import {
  COURSE_ID,
  COURSE_TITLE,
  payloadOf,
  QUESTIONNAIRE_ID,
  RespondentViews,
  readsOf,
} from '../questionnaire-world.test-kit';
import { QuestionnaireContinueNotificationCode } from './questionnaire-continue.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления «продолжим анкету»: данные — число оставшихся вопросов
// (`total − index + 1`, читается от имени получателя) и название курса из
// `ownerInfo`; ссылка — экран анкеты. Текст и кнопки — представление; доставку
// и получателей проверяет мир беседы.

const code = new QuestionnaireContinueNotificationCode();

describe('questionnaireContinue — данные', () => {
  test('вопрос 2 из 3 и курс владельца: осталось 2, название курса; прочие поля не копируются', async () => {
    const stub = readsOf(RespondentViews.multiple());

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf() }),
    );

    expect(result).toStrictEqual(ok({ remaining: 2, course: COURSE_TITLE }));
    expect(stub.calls).toHaveLength(2);
    expect(stub.calls).toContainEqual({
      uc: 'getRespondentView',
      input: { questionnaireId: QUESTIONNAIRE_ID },
    });
    expect(stub.calls).toContainEqual({
      uc: 'getCourse',
      input: { courseId: COURSE_ID },
    });
  });

  test('последний вопрос — осталось 1', async () => {
    const stub = readsOf(RespondentViews.text());

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload: payloadOf() }),
    );

    expect(result).toStrictEqual(ok({ remaining: 1, course: COURSE_TITLE }));
  });

  test.each([
    ['завершена', RespondentViews.completed()],
    ['прервана', RespondentViews.abandoned()],
  ])(
    'анкета %s (гонка с событием) — отказ NOT_IN_PROGRESS, уведомления нет',
    async (_, view) => {
      const stub = readsOf(view);

      const result = await code.load(
        stub.notificationContext({ place: PLACE, payload: payloadOf() }),
      );

      expect(result).toEqual(err(QuestionnaireErrors.NOT_IN_PROGRESS.make()));
    },
  );
});

describe('questionnaireContinue — ссылка', () => {
  test('экран анкеты по id из payload — сразу «Вопрос», без intro', () => {
    expect(code.links({ remaining: 2 }, payloadOf())).toEqual([
      QuestionnaireScreenDef.at({ questionnaireId: QUESTIONNAIRE_ID }),
    ]);
  });
});
