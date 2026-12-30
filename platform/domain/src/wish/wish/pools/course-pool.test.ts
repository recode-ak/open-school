import { describe, expect, test } from 'bun:test';
import coursePools from './course.json';
import { findCoursePool } from './course-pool';

const courseIds = Object.keys(coursePools);

describe('findCoursePool', () => {
  test('курс с вопросами — пул со словами до и после анкеты; без вопросов — нет', () => {
    expect(courseIds.length).toBeGreaterThan(0);
    for (const courseId of courseIds) {
      expect(findCoursePool(courseId)).toMatchObject({
        inviteText: expect.any(String),
        completionText: expect.any(String),
      });
    }
    expect(findCoursePool('нет такого курса')).toBeUndefined();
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
