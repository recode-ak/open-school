import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { CourseAnswersDqs } from './course-answers.dqs';
import type { SpokenAnswer } from './course-answers.types';

// Сказанное о человеке в закрытых кругах → последняя законченная анкета курса.

const [COURSE, SECOND] = ['course', 'second'].map((id) => testUuid(id)) as [
  string,
  string,
];
const T0 = Date.UTC(2026, 11, 1, 10);

const spoken = (
  name: string,
  courseId = COURSE,
  over: Partial<SpokenAnswer> = {},
): SpokenAnswer => ({
  ...{ askedId: testUuid(name), self: true, said: [], finishedAt: T0 },
  occasion: { kind: 'course-wish', key: courseId, label: 'Анкета курса' },
  ...over,
});
const latest = (items: readonly SpokenAnswer[], ...courseIds: string[]) =>
  new CourseAnswersDqs(items).latest(courseIds);

describe('CourseAnswersDqs', () => {
  it('ответы подписями: выбор, уточнение, слова', () => {
    const at = { part: 'answers' };
    const said = [
      {
        ...{ ...at, question: 'how', text: 'Откуда узнал?' },
        options: [
          { code: 'site', label: 'Сайт' },
          { code: 'other', label: 'Другое', clarify: 'от друга' },
        ],
      },
      {
        ...{ ...at, question: 'exp', text: 'Опыт?' },
        options: [{ code: 'none', label: 'Нет' }],
      },
      { ...at, question: 'goal', text: 'Зачем?', words: 'Работа' },
    ];

    expect(latest([spoken('а', COURSE, { said })], COURSE)).toEqual({
      ...{ questionnaireId: testUuid('а'), courseId: COURSE, completedAt: T0 },
      answers: [
        {
          ...{ question: 'Откуда узнал?', text: 'от друга' },
          choices: ['Сайт', 'Другое'],
        },
        { question: 'Опыт?', choices: ['Нет'] },
        { question: 'Зачем?', choices: [], text: 'Работа' },
      ],
    });
  });

  it('из нескольких — первая в ответе polis, но только этих курсов', () => {
    const items = [
      spoken('новая', SECOND),
      spoken('прежняя'),
      spoken('давняя'),
    ];

    expect(latest(items, COURSE)?.questionnaireId).toBe(testUuid('прежняя'));
    expect(latest(items, COURSE, SECOND)?.courseId).toBe(SECOND);
    expect(latest(items)).toBeUndefined();
  });

  it('человек стёр ответы — анкета есть, ответов нет, день сказан', () => {
    const erased = spoken('а', COURSE, { erasedAt: T0 + 1 });

    expect(latest([erased, spoken('давняя')], COURSE)).toEqual({
      ...{ questionnaireId: testUuid('а'), courseId: COURSE, completedAt: T0 },
      ...{ answers: [], erasedAt: T0 + 1 },
    });
  });

  it('отзывы и слова другого — не анкета курса', () => {
    const items = [
      spoken('отзыв', COURSE, {
        occasion: { kind: 'study-ended', key: COURSE, label: 'Учёба' },
      }),
      spoken('чужая', COURSE, { self: undefined }),
    ];

    expect(latest(items, COURSE)).toBeUndefined();
  });
});
