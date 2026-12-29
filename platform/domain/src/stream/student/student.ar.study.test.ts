import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { StudentAr, StudentView } from './student.ar';
import {
  DAY,
  issued,
  MENTOR,
  openSession,
  STEP_1,
  STEP_2,
  stored,
  T0,
  USER,
} from './student.fixture';
import type { StudyLinks } from './student.state';

const AT = T0 + 60_000;
const LATER = AT + DAY;
const LINKS: StudyLinks = {
  goals: [
    {
      goalId: testUuid(1),
      projects: [{ goalId: testUuid(2), projectId: testUuid(3) }],
    },
  ],
  lesson: { lessonId: testUuid(4), since: T0 },
};

const studying = (extra = {}) =>
  StudentAr.restore(
    stored('active', {
      steps: [issued(STEP_1, T0)],
      studySessions: [openSession(T0)],
      ...extra,
    }),
  );

describe('StudentAr: завершение шага начато', () => {
  it('начато — шаг прежний, известно какой и кем', () => {
    const ar = studying();

    expectOk(ar.beginStep(STEP_1, AT));

    expect(ar.begun()).toEqual({
      action: 'completeStep',
      stepId: STEP_1,
      by: USER,
      at: AT,
      calledAt: AT,
    });
    expect(ar.hasCompleted(STEP_1)).toBe(false);
  });

  it('уже начато другое — отказ', () => {
    const ar = studying();
    expectOk(ar.begin('drop', { by: USER }, AT));

    expectErr(ar.beginStep(STEP_1, AT), 'STUDENT_POLIS_PENDING');
  });

  it('завершается своим моментом: шаг пройден, «начато» снято', () => {
    const ar = studying();
    expectOk(ar.beginStep(STEP_1, AT));
    const begun = ar.begun();
    ar.noteCall(LATER);

    expectOk(ar.completeStep(STEP_1, STEP_2, AT));

    expect(ar.begun()).toBeUndefined();
    expect(ar.currentStepId()).toBe(STEP_2);
    expect(begun && ar.hasDone(begun)).toBe(true);
  });

  it('снятое не сделано', () => {
    const ar = studying();
    expectOk(ar.beginStep(STEP_1, AT));
    const begun = ar.begun();

    ar.cancelBegun(LATER);

    expect(begun && ar.hasDone(begun)).toBe(false);
  });

  it('другая перемена поверх — ошибка', () => {
    const ar = studying();
    expectOk(ar.beginStep(STEP_1, AT));

    expect(() => ar.completeStep(STEP_1, STEP_2, AT + 1)).toThrow(
      'уже начато completeStep',
    );
  });
});

describe('StudentAr: ссылки на цели и урок в polis', () => {
  it('нет в записи — целей нет', () => {
    expect(studying().study()).toEqual({ goals: [] });
  });

  it('записываются и читаются; урока нет — поля нет', () => {
    const ar = studying();

    ar.linkStudy(LINKS, AT);
    expect(ar.study()).toEqual(LINKS);

    ar.linkStudy({ goals: LINKS.goals }, LATER);
    expect(ar.snapshot()).not.toHaveProperty('lesson');
  });

  it('день выпуска прежней записи ссылки не сдвигают', () => {
    const ar = StudentAr.restore(
      stored('advanced', { updatedAt: T0, outcomeBy: MENTOR }),
    );

    ar.linkStudy(LINKS, LATER);

    expect(ar.graduatedAt()).toBe(T0);
  });

  it('наружу не выходят', () => {
    const { entries } = StudentView.pipe[0];

    expect(Object.keys(entries)).not.toContain('goals');
    expect(Object.keys(entries)).not.toContain('lesson');
    const view = studying(LINKS).view();
    expect(view).not.toHaveProperty('goals');
    expect(view).not.toHaveProperty('lesson');
  });
});
