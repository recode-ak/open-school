import { describe, expect, test } from 'bun:test';
import coursePools from './course.json';
import { COURSE_QUESTIONNAIRE_READERS, findCoursePool } from './course-pool';

const pooledCourseIds = Object.keys(coursePools);

describe('findCoursePool', () => {
  test('вариант «Другое» (answerCode: other) каждого пула требует уточнения: withText === true', () => {
    const others = pooledCourseIds.flatMap((courseId) =>
      (findCoursePool(courseId)?.questions ?? []).flatMap((question) =>
        question.type === 'choice'
          ? question.answers.filter((option) => option.answerCode === 'other')
          : [],
      ),
    );

    expect(others.length).toBeGreaterThan(0);
    for (const option of others) expect(option.withText).toBe(true);
  });

  // Механизм пометки без разметки (D-OS-16); снять, когда первый вопрос пометят.
  test('ни один вопрос в course.json не помечен sensitive', () => {
    const questions = Object.values(coursePools).flatMap(
      (pool) => pool.questions,
    );

    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      expect(question).not.toHaveProperty('sensitive');
    }
  });

  // Строка о читателе ответов на входе анкеты курса (Ж-6 брифа Т3 Ф3).
  test('пул каждого курса несёт whyText о читателе ответов; повторный вызов — тот же объект', () => {
    expect(pooledCourseIds.length).toBeGreaterThan(0);
    for (const courseId of pooledCourseIds) {
      expect(findCoursePool(courseId)?.whyText).toBe(
        COURSE_QUESTIONNAIRE_READERS,
      );
      expect(findCoursePool(courseId)).toBe(findCoursePool(courseId));
    }
    expect(COURSE_QUESTIONNAIRE_READERS).toBe(
      'Ответы увидят организаторы школы и ментор потока, когда будет решать твою заявку.',
    );
  });
});
