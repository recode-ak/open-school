import { describe, expect, test } from 'bun:test';
import coursePools from './course.json';
import { findCoursePool } from './course-pool';

const courseIds = Object.keys(coursePools);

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

  test('число вопросов в приглашении — только у анкеты без ветвления, и верное', () => {
    for (const courseId of courseIds) {
      const { inviteText = '', questions = [] } =
        findCoursePool(courseId) ?? {};
      const promised = /\d+/.exec(inviteText)?.[0];
      const branches = questions.some(({ condition }) => condition);
      expect(promised).toBe(branches ? undefined : String(questions.length));
    }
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
