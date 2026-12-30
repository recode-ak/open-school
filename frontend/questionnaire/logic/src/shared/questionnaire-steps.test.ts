import { describe, expect, test } from 'bun:test';
import { QuestionnaireSteps } from './questionnaire-steps';
import type { AnswerCourse } from './questionnaire-steps.types';

// Место человека в анкете: какой вопрос показать и что до и после него.

type State = AnswerCourse['steps'][number]['state'];

const stepsOf = (...states: State[]) =>
  new QuestionnaireSteps({
    steps: states.map((state, index) => ({
      ...{ part: 'answers', question: `q${index + 1}`, state },
    })),
  });

describe('QuestionnaireSteps', () => {
  test('адреса нет — первый вопрос без ответа', () => {
    expect(stepsOf('answered', 'empty', 'empty').current()?.code).toBe('q2');
    expect(stepsOf('answered', 'partial').current()?.code).toBe('q2');
  });

  test('вопрос адреса — он, даже отвеченный', () => {
    expect(stepsOf('answered', 'empty').current('q1')?.code).toBe('q1');
  });

  test('вопроса адреса больше не спрашивают — первый без ответа', () => {
    expect(stepsOf('answered', 'empty').current('q9')?.code).toBe('q2');
  });

  test('отвечены все — показывать нечего; пропущенный ответа не ждёт', () => {
    expect(stepsOf('answered', 'skipped').current()).toBeUndefined();
  });

  test('соседи вопроса; у крайних и у снятого — нет', () => {
    const steps = stepsOf('answered', 'answered', 'empty');

    expect([steps.before('q2'), steps.after('q2')]).toEqual(['q1', 'q3']);
    expect(steps.before('q1')).toBeUndefined();
    expect(steps.after('q3')).toBeUndefined();
    expect([steps.before('q9'), steps.after('q9')]).toEqual([
      undefined,
      undefined,
    ]);
  });

  test('шаги других частей — не вопросы анкеты', () => {
    const steps = new QuestionnaireSteps({
      steps: [
        { part: 'people', state: 'empty' },
        { part: 'answers', question: 'q1', state: 'empty' },
      ],
    });

    expect(steps.all.map(({ code }) => code)).toEqual(['q1']);
  });
});
