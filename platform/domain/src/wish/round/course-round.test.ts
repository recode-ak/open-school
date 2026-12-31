import { describe, expect, it } from 'bun:test';
import { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import coursePools from '../wish/pools/course.json';
import { findCoursePool } from '../wish/pools/course-pool';
import { CourseRound } from './course-round';
import type { CourseQuestion } from './course-round.types';

// Круг анкеты желающего — вход `openRound`. Каждый случай проходит схему
// договора: негодный вход polis отверг бы целиком.

const [ROUND, ASKED, POLIS] = [testUuid(1), testUuid(2), testUuid(3)];
const [PERSON, COURSE] = [testUuid(4), testUuid(5)];

const inputOf = (questions: readonly CourseQuestion[]) => {
  const input = new CourseRound({
    ...{ roundId: ROUND, askedId: ASKED, polisId: POLIS },
    ...{ personId: PERSON, courseId: COURSE, questions },
  }).input();
  expect(v.safeParse(OpenRoundUcDef.input, input).issues).toBeUndefined();
  return input;
};
const askedIn = (questions: readonly CourseQuestion[]) =>
  inputOf(questions).sheets[0]?.parts[0]?.questions;

const option = (answerCode: string, withText?: boolean) => ({
  ...{ answer: `Вариант ${answerCode}`, answerCode },
  ...(withText !== undefined && { withText }),
});
const TEXT: CourseQuestion = {
  question: 'Чего ждёшь?',
  questionCode: 'goal',
  type: 'text',
};
const PACE: CourseQuestion = {
  ...{ question: 'Темп?', questionCode: 'pace', type: 'choice' },
  ...{ multiple: false, answers: [option('base'), option('fast')] },
};

describe('CourseRound', () => {
  it('круг: спрошен один желающий, повод — курс, срока нет, ответы персональные', () => {
    const { sheets, ...rest } = inputOf([TEXT]);

    expect(rest).toEqual({
      ...{ roundId: ROUND, polisId: POLIS },
      occasion: { kind: 'course-wish', key: COURSE, label: 'Анкета курса' },
      ...{ refs: { courseId: COURSE }, personal: true },
      asked: [
        {
          ...{ askedId: ASKED, personId: PERSON, sheet: 'course' },
          task: {
            ...{ kind: 'wish.questionnaire', text: 'Завершить анкету' },
            refs: { roundId: ROUND, askedId: ASKED, courseId: COURSE },
          },
        },
      ],
    });
    expect(sheets).toEqual([
      {
        code: 'course',
        parts: [
          {
            ...{ code: 'answers', about: 'self' },
            questions: [
              {
                ...{ code: 'goal', text: 'Чего ждёшь?', required: true },
                kind: 'words',
              },
            ],
          },
        ],
      },
    ]);
  });

  it('выбор: из одного — без max, из нескольких — max по числу вариантов', () => {
    const many: CourseQuestion = {
      ...{ question: 'Откуда?', questionCode: 'from', type: 'choice' },
      ...{ multiple: true, answers: [option('friends'), option('other')] },
    };

    const [one, several] = askedIn([PACE, many]) ?? [];

    expect(one).toMatchObject({ kind: 'choice', required: true });
    expect(one).not.toHaveProperty('max');
    expect(several?.max).toBe(2);
  });

  it('уточнение просят только у варианта с `withText: true`', () => {
    const asks: CourseQuestion = {
      ...{ question: 'Откуда?', questionCode: 'from', type: 'choice' },
      multiple: false,
      answers: [
        option('friends'),
        option('site', false),
        option('other', true),
      ],
    };

    expect(askedIn([asks])?.[0]?.options).toEqual([
      { code: 'friends', label: 'Вариант friends' },
      { code: 'site', label: 'Вариант site' },
      { code: 'other', label: 'Вариант other', clarify: true },
    ]);
  });

  it('условие показа смотрит на вопрос выше', () => {
    const condition = { questionCode: 'pace', answerCodes: ['base'] };

    expect(askedIn([PACE, { ...TEXT, condition }])?.[1]?.showIf).toEqual([
      { question: 'pace', options: ['base'] },
    ]);
  });

  it('анкету каждого курса polis примет: порядок и коды — из пула', () => {
    const courses = Object.keys(coursePools);

    expect(courses.length).toBeGreaterThan(0);
    for (const courseId of courses) {
      const { questions = [] } = findCoursePool(courseId) ?? {};
      expect(askedIn(questions)?.map(({ code }) => code)).toEqual(
        questions.map(({ questionCode }) => questionCode),
      );
    }
  });
});
