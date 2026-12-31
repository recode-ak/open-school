import { describe, expect, test } from 'bun:test';
import {
  CourseErrors,
  type CourseView,
  GetCourseUcDef,
} from '@o-scl/domain/course/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { userOf, usersFound } from '@o-scl/fe-app/testing';
import { RequestQuestionnaireScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { StreamsTestSet } from '../streams-test-set.test-kit';
import { MENTOR, refuse, subjectContext } from '../streams-world.test-kit';

// Анкета подавшего заявку: ответы и право — `getRequestQuestionnaire`
// (желания), имя — профиль подавшего (нет или отказ —
// «Студент»), курс — название (отказ — без названия). Анкеты нет — `none`;
// отказ права — `closed`, прочий отказ — экран отказывает.

const REQUEST = '00000000-0000-4000-8000-0000000e0777';
const APPLICANT = '00000000-0000-4000-8000-0000000a0777';
const COURSE = '00000000-0000-4000-8000-0000000c0001';
const NAME = 'Алия Студентова';
const COMPLETED_AT = Date.UTC(2026, 11, 16, 9, 35);
const ANSWERS = [
  { question: 'Какой у тебя опыт?', choices: ['Новичок'] },
  { question: 'Цель?', choices: [], text: 'Хочу освоить профессию' },
];

const course: CourseView = {
  uuid: COURSE,
  title: 'Тест. Курс',
  description: 'Курс',
  authorId: MENTOR,
  status: 'published',
  moduleIds: [],
  stages: [],
  createdAt: COMPLETED_AT,
  updatedAt: COMPLETED_AT,
  version: 1,
};

/** Мир: анкета есть, профиль подавшего и курс читаются. */
const kitOf = () => {
  const kit = new RuntimeKit(StreamsTestSet.codes());
  kit.ucs.answer(GetRequestQuestionnaireUcDef, () =>
    ok({
      userId: APPLICANT,
      questionnaire: {
        questionnaireId: '00000000-0000-4000-8000-000000000042',
        courseId: COURSE,
        completedAt: COMPLETED_AT,
        answers: ANSWERS,
      },
    }),
  );
  kit.ucs.answer(GetUsersByIdsUcDef, () =>
    usersFound(
      userOf({
        uuid: APPLICANT,
        name: NAME,
        createdAt: COMPLETED_AT,
      }),
    ),
  );
  kit.ucs.answer(GetCourseUcDef, () => ok(course));
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    RequestQuestionnaireScreenDef.at({ studentId: REQUEST }),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('анкета подавшего заявку — показ', () => {
  test('Э-1. анкета есть — shown: имя, курс, момент завершения, ответы как есть; чтения — по входу', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(screen.view().data).toEqual({
      state: 'shown',
      name: NAME,
      courseTitle: 'Тест. Курс',
      completedAt: COMPLETED_AT,
      answers: ANSWERS,
    });
    expect(callsOf(kit, 'getRequestQuestionnaire')).toEqual([
      { studentId: REQUEST },
    ]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [APPLICANT] }]);
    expect(callsOf(kit, 'getCourse')).toEqual([{ courseId: COURSE }]);
  });

  test('Э-2. отказ чтения курса — без названия', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetCourseUcDef,
      refuse(CourseErrors.NOT_FOUND.make({ courseId: COURSE })),
    );

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ state: 'shown', name: NAME });
    expect(screen.view().data).not.toHaveProperty('courseTitle');
  });

  test.each([
    { when: 'профиля нет', answer: usersFound() },
    {
      when: 'отказ чтения профилей',
      answer: refuse(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])('Э-2. $when — «Студент»', async ({ answer }) => {
    const kit = kitOf();
    kit.ucs.answer(GetUsersByIdsUcDef, answer);

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      state: 'shown',
      name: 'Студент',
    });
  });

  test('Э-4. человек стёр ответы — erased: имя, курс и день, ответов нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetRequestQuestionnaireUcDef, () =>
      ok({
        userId: APPLICANT,
        questionnaire: {
          questionnaireId: '00000000-0000-4000-8000-000000000042',
          ...{ courseId: COURSE, completedAt: COMPLETED_AT, answers: [] },
          erasedAt: COMPLETED_AT + 1,
        },
      }),
    );

    const screen = await open(kit);

    expect(screen.view().data).toEqual({
      ...{ state: 'erased', name: NAME, courseTitle: 'Тест. Курс' },
      erasedAt: COMPLETED_AT + 1,
    });
  });

  test('Э-3. анкеты нет — none с именем, курс не читается', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetRequestQuestionnaireUcDef, () =>
      ok({ userId: APPLICANT }),
    );

    const screen = await open(kit);

    expect(screen.view().data).toEqual({ state: 'none', name: NAME });
    expect(callsOf(kit, 'getCourse')).toEqual([]);
  });

  test('Э-3. отказ права — closed: ни имени, ни курса не читаем', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetRequestQuestionnaireUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({
          ...{ rule: 'canReadRequestQuestionnaire', denyMessage: 'Нельзя' },
        }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().data).toEqual({ state: 'closed' });
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
    expect(callsOf(kit, 'getCourse')).toEqual([]);
  });

  test('Э-3. прочий отказ — экран отказывает с кодом отказа', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetRequestQuestionnaireUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVER_INTERNAL' },
    });
  });
});
