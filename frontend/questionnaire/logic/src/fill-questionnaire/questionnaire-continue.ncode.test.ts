import { describe, expect, test } from 'bun:test';
import { CourseErrors, GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  AnswerErrors,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { QuestionnaireScreenDef } from '@o-scl/ui';
import { err, ok } from 'dmg-core';
import {
  COURSE_ID,
  COURSE_TITLE,
  QUESTIONNAIRE_ID,
  QuestionnaireWorld,
  RESPONDENT_ID,
  readsOf,
  told,
} from '../questionnaire-world.test-kit';
import { QuestionnaireContinueNotificationCode } from './questionnaire-continue.ncode';

// Напоминание «продолжим анкету»: сколько осталось и по какому курсу — от
// имени получателя; ссылка — экран анкеты. Текст — представление, доставку
// проверяет мир беседы.

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };
const PAYLOAD = {
  ...{ userId: RESPONDENT_ID, courseId: COURSE_ID },
  questionnaireId: QUESTIONNAIRE_ID,
};

const code = new QuestionnaireContinueNotificationCode();
const load = (stub: ReturnType<typeof readsOf>) =>
  code.load(stub.notificationContext({ place: PLACE, payload: PAYLOAD }));

describe('questionnaireContinue', () => {
  test('сколько вопросов без ответа и название курса', async () => {
    const stub = readsOf(new QuestionnaireWorld(told(1)));

    expect(await load(stub)).toStrictEqual(
      ok({ remaining: 3, course: COURSE_TITLE }),
    );
  });

  test('курс не прочитан — без названия, напоминание есть', async () => {
    const stub = readsOf(new QuestionnaireWorld(told(1))).answer(
      GetCourseUcDef,
      err(CourseErrors.NOT_FOUND.make({ courseId: COURSE_ID })),
    );

    expect(await load(stub)).toStrictEqual(ok({ remaining: 3 }));
  });

  test.each([
    ['закончена', new QuestionnaireWorld().finish(), AnswerErrors.FINISHED],
    ['закрыта', new QuestionnaireWorld().close(), RoundErrors.CLOSED],
  ])('анкета уже %s — уведомления нет', async (_, world, { code: refused }) => {
    expect(await load(readsOf(world))).toMatchObject({
      ...{ ok: false, error: { code: refused } },
    });
  });

  test('ссылка — экран анкеты', () => {
    expect(code.links({}, PAYLOAD)).toEqual([
      QuestionnaireScreenDef.at({ questionnaireId: QUESTIONNAIRE_ID }),
    ]);
  });
});
