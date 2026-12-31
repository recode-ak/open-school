import { describe, expect, test } from 'bun:test';
import coursePools from './course.json';
import { findCoursePool } from './course-pool';
import type { CourseQuestionPool } from './course-question-pool';

const courseIds = Object.keys(coursePools);

type Questions = CourseQuestionPool['questions'];

/** Сколько вопросов спросят на каждом пути: развилка — вопрос, от ответа на который зависит показ. */
const pathLengths = (
  [question, ...rest]: Questions,
  chosen: Readonly<Record<string, string>> = {},
): number[] => {
  if (!question) return [0];
  const { questionCode, condition } = question;
  const isShown =
    !condition ||
    condition.answerCodes.includes(chosen[condition.questionCode] ?? '');
  if (!isShown) return pathLengths(rest, chosen);
  const isFork = rest.some(
    (next) => next.condition?.questionCode === questionCode,
  );
  const answers =
    isFork && question.type === 'choice'
      ? question.answers.map(({ answerCode }) => answerCode)
      : [''];
  return answers.flatMap((code) =>
    pathLengths(rest, { ...chosen, [questionCode]: code }).map((n) => n + 1),
  );
};

describe('findCoursePool', () => {
  test('курс с вопросами — пул со словами до и после анкеты; без вопросов — нет', () => {
    expect(courseIds.length).toBeGreaterThan(0);
    for (const courseId of courseIds) {
      const pool = findCoursePool(courseId);
      expect(pool?.inviteText).toBeString();
      expect(pool?.completionText).toBeString();
    }
    expect(findCoursePool('нет такого курса')).toBeUndefined();
  });

  // Сменился пул — сверь слова: «около десяти» верно, пока пути 9–10 вопросов
  test('приглашение называет столько вопросов, сколько спросят на любом пути', () => {
    const told = courseIds.map((courseId) => {
      const { inviteText, questions = [] } = findCoursePool(courseId) ?? {};
      const lengths = [...new Set(pathLengths(questions))];
      return [inviteText, lengths.sort((a, b) => a - b)];
    });

    expect(told).toEqual([
      ['В анкете около десяти вопросов.', [9, 10]],
      ['В анкете 3 вопроса.', [3]],
    ]);
  });

  test('к «Другое» просят уточнение в каждом пуле', () => {
    const others = courseIds.flatMap((courseId) =>
      (findCoursePool(courseId)?.questions ?? []).flatMap((question) =>
        question.type === 'choice'
          ? question.answers.filter(({ answerCode }) => answerCode === 'other')
          : [],
      ),
    );

    expect(others.length).toBeGreaterThan(0);
    for (const option of others) expect(option.withText).toBe(true);
  });
});
