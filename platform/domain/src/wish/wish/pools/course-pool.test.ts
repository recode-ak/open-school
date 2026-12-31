import { describe, expect, test } from 'bun:test';
import coursePools from './course.json';
import { findCoursePool } from './course-pool';
import type { CourseQuestionPool } from './course-question-pool';

const courseIds = Object.keys(coursePools);

type Questions = CourseQuestionPool['questions'];

/** Что спросят на каждом пути: развилка — вопрос, от ответа на который зависит показ. */
const pathsOf = (
  [question, ...rest]: Questions,
  chosen: Readonly<Record<string, string>> = {},
): Questions[] => {
  if (!question) return [[]];
  const { questionCode, condition } = question;
  const isShown =
    !condition ||
    condition.answerCodes.includes(chosen[condition.questionCode] ?? '');
  if (!isShown) return pathsOf(rest, chosen);
  const isFork = rest.some(
    (next) => next.condition?.questionCode === questionCode,
  );
  const answers =
    isFork && question.type === 'choice'
      ? question.answers.map(({ answerCode }) => answerCode)
      : [''];
  return answers.flatMap((code) =>
    pathsOf(rest, { ...chosen, [questionCode]: code }).map((path) => [
      question,
      ...path,
    ]),
  );
};

/** Ответ на него пишут сообщением: словами или уточнением к варианту. */
const isTyped = (question: Questions[number]) =>
  question.type === 'text' || question.answers.some(({ withText }) => withText);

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

  // Сменился пул — сверь слова: «до десяти» верно, пока путь не длиннее десяти
  test('приглашение называет столько вопросов, сколько спросят на любом пути', () => {
    const told = courseIds.map((courseId) => {
      const { inviteText, questions = [] } = findCoursePool(courseId) ?? {};
      const lengths = [
        ...new Set(pathsOf(questions).map(({ length }) => length)),
      ];
      return [inviteText, lengths.sort((a, b) => a - b)];
    });

    expect(told).toEqual([
      ['В анкете до десяти вопросов.', [8, 9]],
      ['В анкете 3 вопроса.', [3]],
    ]);
  });

  // Иначе второе сообщение подряд станет ответом на следующий вопрос
  test('после слов или уточнения не идёт вопрос словами — ни на одном пути', () => {
    const traps = courseIds.flatMap((courseId) =>
      pathsOf(findCoursePool(courseId)?.questions ?? []).flatMap((path) =>
        path.filter((question, at) => {
          const before = path[at - 1];
          return question.type === 'text' && before && isTyped(before);
        }),
      ),
    );

    expect(traps).toEqual([]);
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
