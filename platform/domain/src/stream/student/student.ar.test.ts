import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import type { DomainError, Result } from 'dmg-core';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { SchoolDay } from '../school-day';
import { StudentAr } from './student.ar';
import { StudentEvents } from './student.events';
import {
  closedSession,
  completed,
  DAY,
  input,
  issued,
  MENTOR,
  MINUTE,
  MODULE,
  openSession,
  STEP_1,
  STEP_2,
  STEP_3,
  STREAM,
  STUDENT,
  stored,
  T0,
  T1,
  USER,
} from './student.fixture';
import type { StudentState, StudyPause, StudySession } from './student.state';
import type { InactivityFacts } from './student.types';

// Перенос `a-root.test.ts` (Student) на Ar по Def: бросавшие `throwBadRequest`
// ветки стали `Err` с кодом `STUDENT_*`, события — из `StudentEvents`,
// даты — числа UTC. Расчёты lag/median уехали в DQS (student-progress.dqs.test.ts).

const restore = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, extra));

/** День школы обхода (последний день паузы в `pauseEnded`). */
const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));

/** Простой идёт: поток идёт, программа не пройдена — пороги действуют; срок потока 30. */
const LEARNING: InactivityFacts = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
};

describe('StudentAr.create — вход в набор (entry enrollment)', () => {
  it('студент enrolled: шагов нет, currentStepId = первый шаг, enrolledAt = at, version 0', () => {
    const ar = expectOk(
      StudentAr.create({ ...input, entry: 'enrollment' }, T0),
    );
    expect(ar.snapshot()).toEqual({
      uuid: STUDENT,
      streamId: STREAM,
      userId: USER,
      enrolledAt: T0,
      status: 'enrolled',
      currentStepId: STEP_1,
      steps: [],
      stays: [{ from: T0, came: 'self' }],
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('единственное событие enrolled', () => {
    const ar = expectOk(
      StudentAr.create({ ...input, entry: 'enrollment' }, T0),
    );
    expect(ar.pullEvents()).toEqual([
      StudentEvents.enrolled.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
        moduleId: MODULE,
      }),
    ]);
  });
});

describe('StudentAr.create — заявка в идущий поток (entry request)', () => {
  it('запись requested: шагов нет, currentStepId = первый шаг, enrolledAt = момент подачи, version 0', () => {
    const ar = expectOk(StudentAr.create({ ...input, entry: 'request' }, T0));
    expect(ar.snapshot()).toEqual({
      uuid: STUDENT,
      streamId: STREAM,
      userId: USER,
      enrolledAt: T0,
      status: 'requested',
      currentStepId: STEP_1,
      steps: [],
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('единственное событие requested (не enrolled)', () => {
    const ar = expectOk(StudentAr.create({ ...input, entry: 'request' }, T0));
    expect(ar.pullEvents()).toEqual([
      StudentEvents.requested.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
      }),
    ]);
  });
});

describe('StudentAr.approve (одобрение заявки)', () => {
  it('requested → active: один выданный шаг — переданный первый (не записанный в заявку), activeSince = at, notices пусты', () => {
    const ar = restore('requested', { currentStepId: STEP_1 });
    expectOk(ar.approve(STEP_2, MODULE, T1));
    const snapshot = ar.snapshot();
    expect(snapshot.status).toBe('active');
    expect(snapshot.currentStepId).toBe(STEP_2);
    expect(snapshot.steps).toEqual([issued(STEP_2, T1)]);
    expect(snapshot.activeSince).toBe(T1);
    expect(snapshot.notices ?? []).toEqual([]);
    expect(snapshot.updatedAt).toBe(T1);
  });

  it('enrolledAt остаётся моментом подачи заявки', () => {
    const ar = restore('requested');
    expectOk(ar.approve(STEP_2, MODULE, T0 + 10 * DAY));
    expect(ar.snapshot().enrolledAt).toBe(T0);
  });

  it('событие requestApproved с moduleId; enrolled не публикуется', () => {
    const ar = restore('requested');
    expectOk(ar.approve(STEP_1, MODULE, T1));
    expect(ar.pullEvents()).toEqual([
      StudentEvents.requestApproved.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
        moduleId: MODULE,
      }),
    ]);
  });

  it('из active — STUDENT_REQUEST_NOT_PENDING, состояние и события не меняются', () => {
    const ar = restore('active');
    expectErr(ar.approve(STEP_2, MODULE, T1), 'STUDENT_REQUEST_NOT_PENDING');
    expect(ar.snapshot()).toEqual(stored('active'));
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.decline (отклонение заявки)', () => {
  const REASON = 'Нет мест в группе';

  it('requested → declined, шагов нет, activeSince не ставится', () => {
    const ar = restore('requested');
    expectOk(ar.decline(REASON, T1));
    const snapshot = ar.snapshot();
    expect(snapshot.status).toBe('declined');
    expect(snapshot.declineReason).toBe(REASON);
    expect(snapshot.steps).toEqual([]);
    expect(snapshot.activeSince).toBeUndefined();
    expect(snapshot.updatedAt).toBe(T1);
  });

  it('единственное событие requestDeclined — с причиной отказа', () => {
    const ar = restore('requested');
    expectOk(ar.decline(REASON, T1));
    expect(ar.pullEvents()).toEqual([
      StudentEvents.requestDeclined.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
        reason: REASON,
      }),
    ]);
  });

  it('из active — STUDENT_REQUEST_NOT_PENDING, состояние и события не меняются', () => {
    const ar = restore('active');
    expectErr(ar.decline(REASON, T1), 'STUDENT_REQUEST_NOT_PENDING');
    expect(ar.snapshot()).toEqual(stored('active'));
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.activate', () => {
  it('enrolled → active, notices сброшены, activeSince = at', () => {
    const ar = restore('enrolled', {
      notices: [{ kind: 'inactivity_warn_student', sentAt: T0 }],
    });
    expectOk(ar.activate(T1));
    expect(ar.snapshot().status).toBe('active');
    expect(ar.snapshot().notices ?? []).toEqual([]);
    expect(ar.snapshot().activeSince).toBe(T1);
    expect(ar.snapshot().updatedAt).toBe(T1);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('Д-10: зачисленный с давно выданным шагом после запуска — простой от запуска (0 дней)', () => {
    const LAUNCH = T0 + 20 * DAY;
    const ar = restore('enrolled', { steps: [issued(STEP_1, T0)] });
    expectOk(ar.activate(LAUNCH));
    expect(ar.inactiveDays(LAUNCH)).toBe(0);
    expect(ar.inactiveDays(LAUNCH + 5 * DAY)).toBe(5);
  });

  it('из active — STUDENT_NOT_ENROLLED, состояние не меняется', () => {
    const ar = restore('active');
    expectErr(ar.activate(T1), 'STUDENT_NOT_ENROLLED');
    expect(ar.snapshot()).toEqual(stored('active'));
  });
});

describe('StudentAr — тихий сброс цепочки простоя (Д-10)', () => {
  const chain = {
    notices: [
      { kind: 'inactivity_warn_student' as const, sentAt: T0 + 5 * DAY },
      { kind: 'inactivity_warn_mentor' as const, sentAt: T0 + 7 * DAY },
    ],
    mentorKeep: { at: T0 + 8 * DAY },
    lapseWarnings: { studentAt: T0 + 30 * DAY, mentorAt: T0 + 32 * DAY },
  };
  const AT = T0 + 40 * DAY;

  it.each<[string, StudentState['status'], (ar: StudentAr) => AnyResult]>([
    ['activate', 'enrolled', (ar) => ar.activate(AT)],
    ['approve', 'requested', (ar) => ar.approve(STEP_1, MODULE, AT)],
    ['reinstate', 'abandoned', (ar) => ar.reinstate(STEP_1, AT)],
  ])(
    '%s снимает отметки, «Напомнить позже» и предупреждения о записи без studyResumed',
    (_, status, call) => {
      const ar = restore(status, chain);

      expectOk(call(ar));

      expect(ar.snapshot().notices ?? []).toEqual([]);
      expect(ar.snapshot().mentorKeep).toBeUndefined();
      expect(ar.snapshot().lapseWarnings).toBeUndefined();
      expect(ar.pullEvents().map((e) => e.name)).not.toContain(
        StudentEvents.studyResumed.name,
      );
    },
  );
});

describe('StudentAr.drop', () => {
  it('из active → abandoned { self, voluntary }, событие abandoned', () => {
    const ar = restore('active');
    expectOk(ar.drop(T1));
    expect(ar.snapshot().status).toBe('abandoned');
    expect(ar.snapshot().abandonDetails).toEqual({
      who: 'self',
      cause: 'voluntary',
    });
    expect(ar.pullEvents()).toEqual([
      StudentEvents.abandoned.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
        who: 'self',
        cause: 'voluntary',
      }),
    ]);
  });

  it('из advanced — STUDENT_NOT_STUDYING, события нет', () => {
    const ar = restore('advanced');
    expectErr(ar.drop(T1), 'STUDENT_NOT_STUDYING');
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot().status).toBe('advanced');
  });
});

/** Три исхода модуля: ментор ставит любой из них, в том числе меняет прежний. */
const OUTCOMES = ['advanced', 'not_advanced', 'unfinished'] as const;
/**
 * Пары «прежний → новый»: каждое значение — и прежним, и новым ровно раз;
 * код только переносит оба в событие, константа в любом из них ловится.
 * Повтор того же исхода — отдельный тест.
 */
const OUTCOME_PAIRS = [
  ['advanced', 'not_advanced'],
  ['not_advanced', 'unfinished'],
  ['unfinished', 'advanced'],
] as const;

/** Событие смены итога `from` → `to` записи `STUDENT`. */
const changed = (
  from: (typeof OUTCOMES)[number],
  to: (typeof OUTCOMES)[number],
) =>
  StudentEvents.outcomeChanged.make({
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
    moduleId: MODULE,
    outcome: to,
    previousOutcome: from,
  });

describe('StudentAr.reinstate (возврат выбывшего)', () => {
  const AT = T0 + 20 * DAY;
  const left = (extra: Partial<StudentState> = {}) =>
    restore('abandoned', {
      abandonDetails: { who: 'mentor', cause: 'by_mentor' },
      currentStepId: STEP_2,
      steps: [completed(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
      notices: [{ kind: 'inactivity_warn_student', sentAt: T0 + 5 * DAY }],
      ...extra,
    });

  it('из abandoned → active: причина ухода снята, notices пусты, activeSince = at, шаги и текущий шаг прежние', () => {
    const ar = left();
    expectOk(ar.reinstate(STEP_2, AT));
    const snapshot = ar.snapshot();
    expect(snapshot.status).toBe('active');
    expect(snapshot.abandonDetails).toBeUndefined();
    expect(snapshot.notices).toEqual([]);
    expect(snapshot.activeSince).toBe(AT);
    expect(snapshot.currentStepId).toBe(STEP_2);
    expect(snapshot.steps).toEqual([
      completed(STEP_1, T0, T0 + DAY),
      issued(STEP_2, T0 + DAY),
    ]);
    expect(snapshot.updatedAt).toBe(AT);
  });

  it('единственное событие reinstated с идентификаторами записи', () => {
    const ar = left();
    expectOk(ar.reinstate(STEP_2, AT));
    expect(ar.pullEvents()).toEqual([
      StudentEvents.reinstated.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
      }),
    ]);
  });

  it('шага возобновления нет в steps — выдан в at и стал текущим; прежние записи на месте', () => {
    const ar = left({ currentStepId: STEP_1 });
    expectOk(ar.reinstate(STEP_3, AT));
    const snapshot = ar.snapshot();
    expect(snapshot.currentStepId).toBe(STEP_3);
    expect(snapshot.steps).toEqual([
      completed(STEP_1, T0, T0 + DAY),
      issued(STEP_2, T0 + DAY),
      issued(STEP_3, AT),
    ]);
  });

  it('открытое занятие (порча данных) закрыто record_closed в at, событие занятия не публикуется', () => {
    const ar = left({ studySessions: [openSession(T0)] });
    expectOk(ar.reinstate(STEP_2, T1));
    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: T0, endedAt: T1, closedBy: 'record_closed' },
    ]);
    expect(ar.pullEvents().map((e) => e.name)).toEqual([
      'stream.student.reinstated',
    ]);
  });

  it('из active — STUDENT_NOT_ABANDONED, состояние и события не меняются', () => {
    const ar = restore('active');
    expectErr(ar.reinstate(STEP_2, AT), 'STUDENT_NOT_ABANDONED');
    expect(ar.snapshot()).toEqual(stored('active'));
    expect(ar.pullEvents()).toEqual([]);
  });

  describe('idleSince', () => {
    it('шаг позднее activeSince — момент шага', () => {
      const ar = restore('active', {
        steps: [completed(STEP_1, T0, T0 + 8 * DAY)],
        activeSince: T0 + 2 * DAY,
      });
      expect(ar.idleSince()).toBe(T0 + 8 * DAY);
    });

    it('activeSince позднее шага — activeSince', () => {
      const ar = restore('active', {
        steps: [completed(STEP_1, T0, T0 + DAY)],
        activeSince: T0 + 9 * DAY,
      });
      expect(ar.idleSince()).toBe(T0 + 9 * DAY);
    });

    it('только activeSince — он; только шаг — шаг', () => {
      expect(restore('active', { activeSince: T0 + DAY }).idleSince()).toBe(
        T0 + DAY,
      );
      expect(
        restore('active', {
          steps: [issued(STEP_1, T0 + 3 * DAY)],
        }).idleSince(),
      ).toBe(T0 + 3 * DAY);
    });
  });

  describe('закрытое занятие не возобновляется', () => {
    const afterReturn = (activeSince: number) =>
      restore('active', {
        studySessions: [autoClosed()],
        activeSince,
      });

    it('занятие, закрытое по таймеру до activeSince, внутри окна 3 часов — STUDENT_NOTHING_TO_RETURN', () => {
      const ar = afterReturn(LAST + MINUTE);
      expectErr(ar.returnSession(CLOSE_AT), 'STUDENT_NOTHING_TO_RETURN');
    });

    it('занятие закончилось ровно в activeSince — тоже не возвращается', () => {
      const ar = afterReturn(LAST);
      expectErr(ar.returnSession(CLOSE_AT), 'STUDENT_NOTHING_TO_RETURN');
    });

    it('view: returnableUntil нет, итог last остаётся', () => {
      const session = afterReturn(LAST + MINUTE).viewAt(CLOSE_AT).session;
      expect('returnableUntil' in session).toBe(false);
      expect(session.last).toMatchObject({
        closedBy: 'timeout',
        endedAt: LAST,
      });
    });

    it('занятие, закрытое после activeSince, возвращается как раньше', () => {
      const ar = afterReturn(LAST - MINUTE);
      expectOk(ar.returnSession(CLOSE_AT));
      expect(ar.viewAt(CLOSE_AT).session.open).toBeDefined();
      expect(
        afterReturn(LAST - MINUTE).viewAt(CLOSE_AT).session.returnableUntil,
      ).toBe(RETURN_UNTIL);
    });
  });
});

describe('StudentAr.complete', () => {
  it.each([...OUTCOMES])(
    'из active с исходом %s — Ok, nextPreference undecided, первая постановка публикует completed',
    (outcome) => {
      const ar = restore('active');
      expectOk(ar.complete(outcome, MODULE, MENTOR, T1));
      expect(ar.snapshot().status).toBe(outcome);
      expect(ar.snapshot().completionDetails).toEqual({
        nextPreference: 'undecided',
      });
      expect(ar.pullEvents()).toEqual([
        StudentEvents.completed.make({
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          moduleId: MODULE,
          outcome,
        }),
      ]);
    },
  );

  it.each(OUTCOME_PAIRS)(
    'смена исхода %s → %s — Ok, статус новый, вместо completed — outcomeChanged с прежним исходом',
    (from, to) => {
      const ar = restore(from, { completedAt: T0 });
      expectOk(ar.complete(to, MODULE, MENTOR, T1));
      expect(ar.snapshot().status).toBe(to);
      expect(ar.pullEvents()).toEqual([changed(from, to)]);
    },
  );

  it.each([
    ['advanced', 'wants_next', 'not_advanced'],
    ['advanced', 'wants_repeat', 'unfinished'],
  ] as const)(
    'смена исхода %s при выборе %s → %s: выбор сброшен — outcomeChanged, затем nextPreferenceChosen(undecided)',
    (from, preference, to) => {
      const ar = restore(from, {
        completedAt: T0,
        completionDetails: { nextPreference: preference },
      });
      expectOk(ar.complete(to, MODULE, MENTOR, T1));
      expect(ar.snapshot().completionDetails).toEqual({
        nextPreference: 'undecided',
      });
      expect(ar.pullEvents()).toEqual([
        changed(from, to),
        StudentEvents.nextPreferenceChosen.make({
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          moduleId: MODULE,
          preference: 'undecided',
        }),
      ]);
    },
  );

  it('повтор того же исхода — Ok, выбор «что дальше» и completedAt не тронуты, событий нет', () => {
    const ar = restore('not_advanced', {
      completedAt: T0,
      completionDetails: { nextPreference: 'wants_repeat' },
    });
    expectOk(ar.complete('not_advanced', MODULE, MENTOR, T1));
    expect(ar.snapshot().completionDetails).toEqual({
      nextPreference: 'wants_repeat',
    });
    expect(ar.snapshot().completedAt).toBe(T0);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('смена исхода при невыбранном «что дальше» — только outcomeChanged, без события выбора', () => {
    const ar = restore('advanced', {
      completedAt: T0,
      completionDetails: { nextPreference: 'undecided' },
    });
    expectOk(ar.complete('unfinished', MODULE, MENTOR, T1));
    expect(ar.pullEvents()).toEqual([changed('advanced', 'unfinished')]);
  });

  it('из abandoned — STUDENT_NOT_COMPLETABLE, событий нет, статус прежний', () => {
    const ar = restore('abandoned');
    expectErr(
      ar.complete('unfinished', MODULE, MENTOR, T1),
      'STUDENT_NOT_COMPLETABLE',
    );
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot().status).toBe('abandoned');
  });
});

describe('StudentAr.moduleSign', () => {
  // Таблица знаков по всем исходам — в `outcomeSigns` (вопросы), общий `OUTCOME_SIGNS`.
  it('исход not_advanced — знак not_mastered', () => {
    expect(restore('not_advanced').moduleSign()).toBe('not_mastered');
  });

  it('без исхода модуля (active) — знака нет', () => {
    expect(restore('active').moduleSign()).toBeUndefined();
  });
});

describe('StudentAr.complete — момент завершения', () => {
  it('ставит completedAt = at на верхнем уровне записи, completionDetails его не содержит', () => {
    const ar = restore('active');

    expectOk(ar.complete('advanced', MODULE, MENTOR, T1));

    expect(ar.snapshot().completedAt).toBe(T1);
    expect(ar.snapshot().completionDetails).toEqual({
      nextPreference: 'undecided',
    });
  });

  it('смена исхода переставляет completedAt на момент новой оценки', () => {
    const ar = restore('advanced', { completedAt: T0 });

    expectOk(ar.complete('not_advanced', MODULE, MENTOR, T1));

    expect(ar.snapshot().completedAt).toBe(T1);
  });

  it('первая постановка: конец учёбы — её момент, отдельно он не записан', () => {
    const ar = restore('active');

    expectOk(ar.complete('advanced', MODULE, MENTOR, T1));

    expect(ar.snapshot().firstOutcomeAt).toBeUndefined();
    expect(ar.hasEndedSince(T1 - 1)).toBe(true);
    expect(ar.hasEndedSince(T1)).toBe(false);
  });

  it('исход сменили дважды: конец учёбы — первая постановка', () => {
    const ar = restore('unfinished', { completedAt: T0 });

    expectOk(ar.complete('not_advanced', MODULE, MENTOR, T1));
    expectOk(ar.complete('advanced', MODULE, MENTOR, T1 + 1));

    expect(ar.snapshot().firstOutcomeAt).toBe(T0);
    expect(ar.graduatedAt()).toBe(T1 + 1);
    expect(ar.firstGraduatedAt()).toBe(T0);
    expect(ar.hasEndedSince(T0 - 1)).toBe(true);
    expect(ar.hasEndedSince(T0)).toBe(false);
  });

  it('сменили исход прежней записи без completedAt: конец учёбы — прежний updatedAt', () => {
    const ar = restore('unfinished', { updatedAt: T0 });

    expectOk(ar.complete('advanced', MODULE, MENTOR, T1));

    expect(ar.snapshot().firstOutcomeAt).toBe(T0);
  });

  it('выбор «что дальше» не трогает completedAt и решение организатора', () => {
    const ar = restore('advanced', {
      completedAt: T0,
      completionDetails: { nextPreference: 'undecided' },
      alumniReview: { decision: 'kept', at: T0 + 5 },
    });

    expectOk(ar.choosePreference('wants_repeat', MODULE, T1));

    expect(ar.snapshot().completedAt).toBe(T0);
    expect(ar.snapshot().alumniReview).toEqual({
      decision: 'kept',
      at: T0 + 5,
    });
  });
});

describe('StudentAr.issueStep', () => {
  it('добавляет issued-запись и переставляет currentStepId', () => {
    const ar = restore('active', { steps: [completed(STEP_1, T0, T0)] });
    expectOk(ar.issueStep(STEP_2, T1));
    expect(ar.snapshot().steps).toEqual([
      completed(STEP_1, T0, T0),
      issued(STEP_2, T1),
    ]);
    expect(ar.snapshot().currentStepId).toBe(STEP_2);
  });

  it('шаг уже выдан — STUDENT_STEP_ALREADY_ISSUED, шагов не прибавилось', () => {
    const ar = restore('active', { steps: [issued(STEP_1, T0)] });
    expectErr(ar.issueStep(STEP_1, T1), 'STUDENT_STEP_ALREADY_ISSUED');
    expect(ar.snapshot().steps).toHaveLength(1);
  });
});

describe('StudentAr.completeStep', () => {
  /** Запись в живом занятии, начатом в `T0` (`T1` — внутри таймера). */
  const inSession = (
    status: StudentState['status'],
    extra: Partial<StudentState> = {},
  ) => restore(status, { studySessions: [openSession(T0)], ...extra });

  it('шаг не выдан — STUDENT_STEP_NOT_ISSUED', () => {
    const ar = inSession('active');
    expectErr(ar.completeStep(STEP_1, STEP_2, T1), 'STUDENT_STEP_NOT_ISSUED');
    expect(ar.snapshot().steps).toEqual([]);
  });

  it('завершает шаг и выдаёт следующий → completed, события нет', () => {
    const ar = inSession('active', { steps: [issued(STEP_1, T0)] });
    expect(expectOk(ar.completeStep(STEP_1, STEP_2, T1))).toBe('completed');
    expect(ar.snapshot().steps).toEqual([
      completed(STEP_1, T0, T1),
      issued(STEP_2, T1),
    ]);
    expect(ar.snapshot().currentStepId).toBe(STEP_2);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('повтор завершённого шага в занятии → already_completed, состояние не меняется, события нет', () => {
    const steps = [completed(STEP_1, T0, T0), issued(STEP_2, T0)];
    const ar = inSession('active', { steps, currentStepId: STEP_2 });
    expect(expectOk(ar.completeStep(STEP_1, STEP_2, T1))).toBe(
      'already_completed',
    );
    expect(ar.snapshot().steps).toEqual(steps);
    expect(ar.snapshot().currentStepId).toBe(STEP_2);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('повтор последнего шага → STUDENT_SESSION_REQUIRED (занятие закрыто концом программы), второго programFinished нет', () => {
    const ar = inSession('active', { steps: [issued(STEP_1, T0)] });
    expectOk(ar.completeStep(STEP_1, undefined, T1));
    ar.pullEvents();

    expectErr(
      ar.completeStep(STEP_1, undefined, T1 + 1),
      'STUDENT_SESSION_REQUIRED',
    );
    expect(ar.pullEvents()).toEqual([]);
  });

  it('следующий шаг уже выдан и не завершён — дубль не создаётся, он становится текущим', () => {
    const ar = inSession('active', {
      steps: [issued(STEP_1, T0), issued(STEP_2, T0)],
      currentStepId: STEP_1,
    });
    expect(expectOk(ar.completeStep(STEP_1, STEP_2, T1))).toBe('completed');
    expect(ar.snapshot().steps.map((s) => s.stepId)).toEqual([STEP_1, STEP_2]);
    expect(ar.snapshot().currentStepId).toBe(STEP_2);
  });

  it('следующий шаг уже завершён — дубль не создаётся, текущий шаг не меняется', () => {
    const ar = inSession('active', {
      steps: [issued(STEP_1, T0), completed(STEP_2, T0, T0)],
      currentStepId: STEP_1,
    });
    expect(expectOk(ar.completeStep(STEP_1, STEP_2, T1))).toBe('completed');
    expect(ar.snapshot().steps.map((s) => s.stepId)).toEqual([STEP_1, STEP_2]);
    expect(ar.snapshot().currentStepId).toBe(STEP_1);
  });

  it('enrolled — запись живая: первый шаг можно завершить', () => {
    const ar = inSession('enrolled', { steps: [issued(STEP_1, T0)] });
    expect(expectOk(ar.completeStep(STEP_1, STEP_2, T1))).toBe('completed');
  });

  it('запись abandoned не живая — STUDENT_STUDY_CLOSED, состояние и события не меняются', () => {
    const ar = restore('abandoned', { steps: [issued(STEP_1, T0)] });
    expectErr(ar.completeStep(STEP_1, STEP_2, T1), 'STUDENT_STUDY_CLOSED');
    expect(ar.snapshot()).toEqual(
      stored('abandoned', { steps: [issued(STEP_1, T0)] }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });

  it('живость проверяется раньше повтора: завершённый шаг неживой записи — STUDENT_STUDY_CLOSED, не already_completed', () => {
    const ar = restore('advanced', { steps: [completed(STEP_1, T0, T0)] });
    expectErr(ar.completeStep(STEP_1, STEP_2, T1), 'STUDENT_STUDY_CLOSED');
  });

  it('шаг выдан, но текущий другой — STUDENT_STEP_NOT_CURRENT, состояние и события не меняются', () => {
    const steps = [issued(STEP_1, T0), issued(STEP_2, T0)];
    const ar = inSession('active', { steps, currentStepId: STEP_2 });

    expectErr(ar.completeStep(STEP_1, STEP_3, T1), 'STUDENT_STEP_NOT_CURRENT');

    expect(ar.snapshot()).toEqual(
      stored('active', {
        steps,
        currentStepId: STEP_2,
        studySessions: [openSession(T0)],
      }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.completeStep — занятие', () => {
  const stateWith = (extra: Partial<StudentState>) =>
    stored('active', { steps: [issued(STEP_1, T0)], ...extra });

  it.each([
    ['занятий нет', []],
    ['последнее занятие закрыто', [closedSession(T0, T0 + 5 * MINUTE, 'self')]],
    ['занятие открыто, но таймер истёк (Job ещё не закрыл)', [openSession(T0)]],
  ] as const)(
    '%s — STUDENT_SESSION_REQUIRED, запись и события не меняются',
    (_, studySessions) => {
      const ar = StudentAr.restore(
        stateWith({ studySessions: [...studySessions] }),
      );
      const at = T0 + 60 * MINUTE;
      expectErr(
        ar.completeStep(STEP_1, STEP_2, at),
        'STUDENT_SESSION_REQUIRED',
      );
      expect(ar.snapshot()).toEqual(
        stateWith({ studySessions: [...studySessions] }),
      );
      expect(ar.pullEvents()).toEqual([]);
    },
  );

  it('занятие проверяется раньше «шаг не выдан»', () => {
    const ar = restore('active');
    expectErr(ar.completeStep(STEP_1, STEP_2, T1), 'STUDENT_SESSION_REQUIRED');
  });

  it('в занятии: lastActionAt = at, remindersSent = 0, занятие остаётся открытым', () => {
    const ar = StudentAr.restore(
      stateWith({
        studySessions: [
          openSession(T0, { lastActionAt: T0 + 10 * MINUTE, remindersSent: 1 }),
        ],
      }),
    );
    const at = T0 + 50 * MINUTE;

    expectOk(ar.completeStep(STEP_1, STEP_2, at));

    expect(ar.snapshot().studySessions).toEqual([
      openSession(T0, { lastActionAt: at, remindersSent: 0 }),
    ]);
  });

  it('последний шаг → finished: новых записей нет, занятие закрыто program_end в at, programFinished и sessionClosed — по одному', () => {
    const ar = StudentAr.restore(
      stateWith({
        steps: [completed(STEP_1, T0, T0 + 5 * MINUTE), issued(STEP_2, T0)],
        currentStepId: STEP_2,
        studySessions: [openSession(T0, { lastActionAt: T0 + 5 * MINUTE })],
      }),
    );
    const at = T0 + 25 * MINUTE;

    expect(expectOk(ar.completeStep(STEP_2, undefined, at))).toBe('finished');

    expect(ar.snapshot().steps).toEqual([
      completed(STEP_1, T0, T0 + 5 * MINUTE),
      completed(STEP_2, T0, at),
    ]);
    expect(ar.snapshot().currentStepId).toBe(STEP_2);
    expect(ar.snapshot().studySessions).toMatchObject([
      { startedAt: T0, endedAt: at, closedBy: 'program_end' },
    ]);
    const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
    expect(
      ar
        .pullEvents()
        .map((e) => [e.name, e.payload] as const)
        .sort(([a], [b]) => a.localeCompare(b)),
    ).toEqual([
      ['stream.student.programFinished', ids],
      [
        'stream.student.sessionClosed',
        {
          ...ids,
          closedBy: 'program_end',
          startedAt: T0,
          endedAt: at,
          durationMinutes: 25,
          steps: 2,
        },
      ],
    ]);
  });
});

/** Исход модуля × ответы вопросов: исход, знак, `isPassed`. */
const OUTCOME_TABLE = [
  ['advanced', 'passed', true],
  ['not_advanced', 'not_mastered', false],
  ['unfinished', 'unfinished', false],
] as const;

describe('StudentAr — вопросы', () => {
  it.each([
    ['enrolled', 'in_progress', true, true, false, false],
    ['active', 'in_progress', true, false, false, false],
    ['abandoned', 'abandoned', false, false, true, false],
  ] as const)(
    '%s: категория %s, inProgress %s, enrolled %s, terminal %s, passed %s',
    (status, category, inProgress, enrolled, terminal, passed) => {
      const ar = restore(status);
      expect(ar.outcomeCategory()).toBe(category);
      expect(ar.isInProgress()).toBe(inProgress);
      expect(ar.isEnrolled()).toBe(enrolled);
      expect(ar.isTerminal()).toBe(terminal);
      expect(ar.isPassed()).toBe(passed);
      expect(ar.isGraduate()).toBe(false);
    },
  );

  it.each([
    ['requested', 'requested', false],
    ['declined', 'declined', true],
  ] as const)(
    '%s: категория %s, не живая, не зачислена, terminal %j, не пройден, не участник, не выпускник, знаков нет',
    (status, category, terminal) => {
      const ar = restore(status);
      expect(ar.outcomeCategory()).toBe(category);
      expect(ar.isInProgress()).toBe(false);
      expect(ar.isEnrolled()).toBe(false);
      expect(ar.isTerminal()).toBe(terminal);
      expect(ar.isPassed()).toBe(false);
      expect(ar.isMember()).toBe(false);
      expect(ar.isGraduate()).toBe(false);
      expect(ar.holdsAlumniBasis()).toBe(false);
      expect(ar.neverStarted()).toBe(false);
      expect(ar.outcomeSigns()).toEqual([]);
    },
  );

  it.each([
    ['active', true],
    ['enrolled', false],
    ['abandoned', false],
    ['requested', false],
    ['declined', false],
    ['advanced', false],
  ] as const)('isLearning: %s — учится %j', (status, learning) => {
    expect(restore(status).isLearning()).toBe(learning);
  });

  // Остальные статусы — не заявка по `outcomeCategory`, таблица выше.
  it('isRequested: ждёт решения только заявка, не отклонённая', () => {
    expect(restore('requested').isRequested()).toBe(true);
    expect(restore('declined').isRequested()).toBe(false);
  });

  // Перечень участников — `MEMBER_STATUSES`; не-участники — в таблице выше.
  it('isMember: ушедший — участник потока', () => {
    expect(restore('abandoned').isMember()).toBe(true);
  });

  it('isMember: выпускник (исход модуля) — участник потока', () => {
    expect(restore('advanced').isMember()).toBe(true);
  });

  it.each(OUTCOME_TABLE)(
    'исход %s: завершён, терминален, выпускник с основанием, знак %s, passed %j',
    (status, sign, passed) => {
      const ar = restore(status);
      expect(ar.outcomeCategory()).toBe('completed');
      expect(ar.isInProgress()).toBe(false);
      expect(ar.isEnrolled()).toBe(false);
      expect(ar.isTerminal()).toBe(true);
      expect(ar.isPassed()).toBe(passed);
      expect(ar.isGraduate()).toBe(true);
      expect(ar.holdsAlumniBasis()).toBe(true);
      expect(ar.outcomeSigns()).toEqual([sign]);
    },
  );

  it('neverStarted: только выбывший без завершённого шага', () => {
    expect(restore('abandoned').neverStarted()).toBe(true);
    expect(
      restore('abandoned', { steps: [issued(STEP_1, T0)] }).neverStarted(),
    ).toBe(true);
    expect(
      restore('abandoned', {
        steps: [completed(STEP_1, T0, T0)],
      }).neverStarted(),
    ).toBe(false);
    expect(restore('active').neverStarted()).toBe(false);
    expect(restore('advanced').neverStarted()).toBe(false);
  });

  it('outcomeSigns: у учащегося признаков нет (признаки завершения — в таблице исходов)', () => {
    expect(restore('active').outcomeSigns()).toEqual([]);
  });

  // Д-13 (Ф5): запись платформы и прежняя запись ментора — «перестал учиться».
  it.each([
    ['platform', 'inactivity', 'stopped_studying'],
    ['mentor', 'inactivity', 'stopped_studying'],
    ['mentor', 'by_mentor', 'stopped_studying'],
    ['self', 'voluntary', 'left_voluntarily'],
  ] as const)('outcomeSigns: уход %s/%s — %s', (who, cause, sign) => {
    const ar = restore('abandoned', {
      abandonDetails: { who, cause },
      steps: [completed(STEP_1, T0, T0)],
    });

    expect(ar.outcomeSigns()).toEqual([sign]);
  });

  it.each([
    ['self', 'voluntary', 'left_voluntarily'],
    ['platform', 'inactivity', 'stopped_studying'],
  ] as const)(
    'outcomeSigns: не начинал + %s/%s — «не начал» сочетается с причиной',
    (who, cause, sign) => {
      const ar = restore('abandoned', { abandonDetails: { who, cause } });

      expect(ar.outcomeSigns()).toEqual(['never_started', sign]);
    },
  );

  it('outcomeSigns: legacy-запись abandoned без abandonDetails — без признака причины', () => {
    expect(restore('abandoned').outcomeSigns()).toEqual(['never_started']);
    expect(
      restore('abandoned', {
        steps: [completed(STEP_1, T0, T0)],
      }).outcomeSigns(),
    ).toEqual([]);
  });
});

describe('StudentAr — основания группы', () => {
  it.each([
    ['advanced', 'wants_next', true],
    ['advanced', 'wants_repeat', true],
    ['advanced', 'undecided', false],
  ] as const)(
    'wantsToContinue: %s, выбор %s',
    (status, nextPreference, expected) => {
      const ar = restore(status, { completionDetails: { nextPreference } });
      expect(ar.wantsToContinue()).toBe(expected);
    },
  );

  it('wantsToContinue: advanced без completionDetails (legacy) → false', () => {
    expect(restore('advanced').wantsToContinue()).toBe(false);
  });

  it('wantsToContinue: abandoned не завершена — false, даже с выбором в данных', () => {
    const ar = restore('abandoned', {
      completionDetails: { nextPreference: 'wants_next' },
    });
    expect(ar.wantsToContinue()).toBe(false);
  });
});

describe('StudentAr — основания выпускника и решение организатора', () => {
  type Decision = 'kept' | 'removed';
  const reviewed = (decision: Decision, at = T1) => ({
    alumniReview: { decision, at },
  });

  it.each([
    ['advanced', 'нет', true],
    ['advanced', 'removed', false],
    ['active', 'нет', false],
  ] as const)(
    'holdsAlumniBasis: %s, решение «%s» → %j',
    (status, decision, expected) => {
      const extra = decision === 'нет' ? {} : reviewed(decision);

      expect(restore(status, extra).holdsAlumniBasis()).toBe(expected);
    },
  );

  it.each([
    ['advanced', 'wants_next', 'removed', false],
    ['advanced', 'wants_next', 'kept', true],
  ] as const)(
    'wantsToContinue: %s, выбор %s, решение %s → %j',
    (status, nextPreference, decision, expected) => {
      const ar = restore(status, {
        completionDetails: { nextPreference },
        ...reviewed(decision),
      });

      expect(ar.wantsToContinue()).toBe(expected);
    },
  );

  it('isGraduate решение организатора не меняет: убранная запись всё равно завершена', () => {
    expect(restore('advanced', reviewed('removed')).isGraduate()).toBe(true);
  });

  it('graduatedAt: завершённая запись — completedAt', () => {
    expect(restore('not_advanced', { completedAt: T0 + 7 }).graduatedAt()).toBe(
      T0 + 7,
    );
  });

  it('graduatedAt: у старой записи без completedAt — updatedAt', () => {
    expect(restore('advanced', { updatedAt: T0 + 9 }).graduatedAt()).toBe(
      T0 + 9,
    );
  });

  it('graduatedAt: незавершённая запись — undefined, даже с completedAt в данных', () => {
    expect(
      restore('active', { completedAt: T0 }).graduatedAt(),
    ).toBeUndefined();
  });

  it.each([
    [
      'choosePreference',
      (ar: StudentAr) => ar.choosePreference('wants_repeat', MODULE, T1),
    ],
    ['keepInGroup', (ar: StudentAr) => ar.keepInGroup(T1)],
    ['removeFromGroup', (ar: StudentAr) => ar.removeFromGroup(T1)],
    ['noteLeftGroup', (ar: StudentAr) => ar.noteLeftGroup(T1)],
  ] as const)(
    'старая запись: %s не сдвигает graduatedAt — момент выпуска закрепляется в completedAt',
    (_, write) => {
      const ar = restore('advanced', { updatedAt: T0 + 9 });

      write(ar);

      expect(ar.graduatedAt()).toBe(T0 + 9);
      expect(ar.snapshot().completedAt).toBe(T0 + 9);
      expect(ar.snapshot().updatedAt).toBe(T1);
    },
  );

  it('reviewAnchor: без решения — момент выпуска', () => {
    expect(restore('advanced', { completedAt: T0 }).reviewAnchor()).toBe(T0);
  });

  it('reviewAnchor: «оставить» после выпуска двигает точку отсчёта на момент решения', () => {
    const ar = restore('advanced', {
      completedAt: T0,
      ...reviewed('kept', T0 + 100),
    });

    expect(ar.reviewAnchor()).toBe(T0 + 100);
  });

  it('reviewAnchor: решение раньше нового завершения не отодвигает назад — берётся позднее', () => {
    const ar = restore('advanced', {
      completedAt: T0 + 500,
      ...reviewed('kept', T0 + 100),
    });

    expect(ar.reviewAnchor()).toBe(T0 + 500);
  });

  it('reviewAnchor: убранная запись основания не держит — undefined', () => {
    expect(
      restore('advanced', {
        completedAt: T0,
        ...reviewed('removed'),
      }).reviewAnchor(),
    ).toBeUndefined();
  });
});

describe('StudentAr.keepInGroup — «оставить» выпускника', () => {
  it('с основанием: kept, решение пишется с моментом at, событий нет', () => {
    const ar = restore('advanced', { completedAt: T0 });

    expect(expectOk(ar.keepInGroup(T1))).toBe('kept');

    expect(ar.snapshot().alumniReview).toEqual({ decision: 'kept', at: T1 });
    expect(ar.snapshot().version).toBe(1);
    expect(ar.snapshot().updatedAt).toBe(T1);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('повторное «оставить» ставит новый момент: срок считается от последнего решения', () => {
    const ar = restore('advanced', {
      alumniReview: { decision: 'kept', at: T0 + 5 },
    });

    expect(expectOk(ar.keepInGroup(T1))).toBe('kept');

    expect(ar.snapshot().alumniReview).toEqual({ decision: 'kept', at: T1 });
  });

  it('убрана — окончательно: unchanged, запись, версия и события не меняются', () => {
    const ar = restore('advanced', {
      alumniReview: { decision: 'removed', at: T0 + 5 },
    });
    const before = ar.snapshot();

    expect(expectOk(ar.keepInGroup(T1))).toBe('unchanged');

    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.removeFromGroup — «убрать» выпускника', () => {
  it('с основанием: removed, решение пишется, событие alumniRemoved с полями записи', () => {
    const ar = restore('advanced', { completedAt: T0 });

    expect(expectOk(ar.removeFromGroup(T1))).toBe('removed');

    expect(ar.snapshot().alumniReview).toEqual({
      decision: 'removed',
      at: T1,
    });
    expect(ar.snapshot().version).toBe(1);
    expect(ar.snapshot().updatedAt).toBe(T1);
    expect(ar.pullEvents()).toEqual([
      StudentEvents.alumniRemoved.make({
        studentId: STUDENT,
        userId: USER,
        streamId: STREAM,
      }),
    ]);
  });

  it('после «оставить» убрать можно: решение заменяется', () => {
    const ar = restore('advanced', {
      alumniReview: { decision: 'kept', at: T0 + 5 },
    });

    expect(expectOk(ar.removeFromGroup(T1))).toBe('removed');

    expect(ar.snapshot().alumniReview).toEqual({ decision: 'removed', at: T1 });
  });

  it('повтор «убрать» — unchanged: решение, версия и события не меняются', () => {
    const ar = restore('advanced');
    expectOk(ar.removeFromGroup(T1));
    ar.pullEvents();
    const before = ar.snapshot();

    expect(expectOk(ar.removeFromGroup(T1 + 1000))).toBe('unchanged');

    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.choosePreference — «что дальше?» выпускника', () => {
  type Preference = 'wants_next' | 'wants_repeat' | 'undecided';

  /** Завершённая запись с выбором `preference` (так её оставляет `complete`: `undecided`). */
  const graduate = (
    status: 'advanced' | 'not_advanced' | 'unfinished',
    preference: Preference = 'undecided',
  ) => restore(status, { completionDetails: { nextPreference: preference } });

  it('из abandoned — STUDENT_NOT_COMPLETED, состояние и события не меняются', () => {
    const ar = restore('abandoned');

    expectErr(
      ar.choosePreference('wants_repeat', MODULE, T1),
      'STUDENT_NOT_COMPLETED',
    );

    expect(ar.snapshot()).toEqual(stored('abandoned'));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('у незавершённой записи «дальше» — тоже STUDENT_NOT_COMPLETED: статус проверяется раньше исхода выбора', () => {
    const ar = restore('active');

    expectErr(
      ar.choosePreference('wants_next', MODULE, T1),
      'STUDENT_NOT_COMPLETED',
    );
  });

  it('not_advanced + wants_next — STUDENT_NEXT_NOT_ALLOWED, запрет закреплён: ячейка не записывается и не даёт «хочет продолжить»', () => {
    const ar = graduate('not_advanced');

    expectErr(
      ar.choosePreference('wants_next', MODULE, T1),
      'STUDENT_NEXT_NOT_ALLOWED',
    );

    expect(ar.snapshot()).toEqual(
      stored('not_advanced', {
        completionDetails: { nextPreference: 'undecided' },
      }),
    );
    expect(ar.wantsToContinue()).toBe(false);
    expect(ar.pullEvents()).toEqual([]);
  });

  it.each(['not_advanced', 'unfinished'] as const)(
    '%s: «не решил» разрешён (как и «повторить») — unchanged, без ошибки; запрещено только «дальше»',
    (status) => {
      const ar = graduate(status);

      expect(expectOk(ar.choosePreference('undecided', MODULE, T1))).toBe(
        'unchanged',
      );
    },
  );

  // Новое значение переносится в запись и событие без ветвления: по строке на
  // каждое из трёх, иначе константа вместо `preference` не замечена.
  it.each([
    ['advanced', 'undecided', 'wants_next'],
    ['advanced', 'wants_next', 'wants_repeat'],
    ['advanced', 'wants_next', 'undecided'],
  ] as const)(
    '%s: выбор %s → %j — changed, версия растёт, событие nextPreferenceChosen',
    (status, from, to) => {
      const ar = graduate(status, from);

      expect(expectOk(ar.choosePreference(to, MODULE, T1))).toBe('changed');

      expect(ar.snapshot()).toMatchObject({
        status,
        completionDetails: { nextPreference: to },
        updatedAt: T1,
        version: 1,
      });
      expect(ar.pullEvents()).toEqual([
        StudentEvents.nextPreferenceChosen.make({
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          moduleId: MODULE,
          preference: to,
        }),
      ]);
    },
  );

  it('то же значение — unchanged: без события, записи и роста версии', () => {
    const ar = graduate('advanced', 'wants_next');

    expect(expectOk(ar.choosePreference('wants_next', MODULE, T1))).toBe(
      'unchanged',
    );

    expect(ar.snapshot()).toEqual(
      stored('advanced', {
        completionDetails: { nextPreference: 'wants_next' },
      }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });

  it('advanced без completionDetails (legacy): «повторить» — changed, выбор записан', () => {
    const ar = restore('advanced');

    expect(expectOk(ar.choosePreference('wants_repeat', MODULE, T1))).toBe(
      'changed',
    );

    expect(ar.snapshot().completionDetails).toEqual({
      nextPreference: 'wants_repeat',
    });
  });
});

describe('StudentAr.view', () => {
  it('state без notices плюс ответы вопросов: outcome, inProgress, enrolled, neverStarted, passed', () => {
    const ar = restore('abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
      notices: [{ kind: 'inactivity_warn_student', sentAt: T0 }],
    });
    const view = ar.view();
    expect('notices' in view).toBe(false);
    expect(view).toMatchObject({
      uuid: STUDENT,
      userId: USER,
      streamId: STREAM,
      status: 'abandoned',
      abandonDetails: { who: 'self', cause: 'voluntary' },
      outcome: {
        category: 'abandoned',
        signs: ['never_started', 'left_voluntarily'],
      },
      inProgress: false,
      enrolled: false,
      neverStarted: true,
      passed: false,
    });

    expect(restore('enrolled').view()).toMatchObject({
      inProgress: true,
      enrolled: true,
      passed: false,
      outcome: { category: 'in_progress', signs: [] },
    });
    expect(restore('advanced').view()).toMatchObject({ passed: true });
  });

  it('учащийся с цепочкой простоя и без неё: учится, не зачислен; отметки, решение «Напомнить позже» и предупреждения о записи наружу не отдаются', () => {
    const view = restore('active', {
      notices: [{ kind: 'inactivity_warn_mentor', sentAt: T0 }],
      mentorKeep: { at: T0 + 1, until: T0 + 7 * DAY },
      lapseWarnings: { studentAt: T0 + 2, mentorAt: T0 + 3 },
    }).view();

    expect(view).toMatchObject({ inProgress: true, enrolled: false });
    expect('notices' in view).toBe(false);
    expect('mentorKeep' in view).toBe(false);
    expect('lapseWarnings' in view).toBe(false);
    expect(restore('active').view()).toMatchObject({
      inProgress: true,
      enrolled: false,
    });
  });

  it('решение организатора наружу не отдаётся (как notices), момент завершения — отдаётся', () => {
    const view = restore('advanced', {
      completedAt: T0 + 3,
      alumniReview: { decision: 'removed', at: T0 + 4 },
    }).view();

    expect('alumniReview' in view).toBe(false);
    expect(view.completedAt).toBe(T0 + 3);
  });
});

// ── Простой: обход, задачи простоя, «Напомнить позже» (Т3 Ф4, бриф § 5.2) ──

describe('StudentAr — простой: обход', () => {
  const at = (days: number, extraMs = 0) => T0 + days * DAY + extraMs;
  const pull = (ar: StudentAr) =>
    ar.pullEvents().map((e): [string, unknown] => [e.name, e.payload]);
  const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };

  it('Д-2: первый обход на 5-й день (порог пройден) — отметка студента и inactivityWarning; 6-й — ничего; 7-й — отметка ментора и inactivityReported; 9-й, 11-й — ничего', () => {
    const ar = restore('active');

    expectOk(ar.noticeInactivity(at(5), LEARNING, ORAL));
    expect(pull(ar)).toEqual([
      [StudentEvents.inactivityWarning.name, { ...ids, days: 5 }],
    ]);
    expect(ar.snapshot().notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(5) },
    ]);

    expect(ar.needsInactivityNotice(at(6), LEARNING)).toBe(false);
    expectOk(ar.noticeInactivity(at(6), LEARNING, ORAL));
    expect(pull(ar)).toEqual([]);

    expectOk(ar.noticeInactivity(at(7), LEARNING, ORAL));
    expect(pull(ar)).toEqual([
      [
        StudentEvents.inactivityReported.name,
        { ...ids, days: 7, quiet: false },
      ],
    ]);
    expect(ar.snapshot().notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(5) },
      { kind: 'inactivity_warn_mentor', sentAt: at(7) },
    ]);

    for (const day of [9, 11]) {
      expect(ar.needsInactivityNotice(at(day), LEARNING)).toBe(false);
      expectOk(ar.noticeInactivity(at(day), LEARNING, ORAL));
      expect(pull(ar)).toEqual([]);
    }
  });

  it('обход пропустил дни с 3-го по 6-й — на 7-й обе отметки и оба события', () => {
    const ar = restore('active');
    expectOk(ar.noticeInactivity(at(7), LEARNING, ORAL));
    expect(pull(ar).map(([name]) => name)).toEqual([
      StudentEvents.inactivityWarning.name,
      StudentEvents.inactivityReported.name,
    ]);
  });

  it('порог 3 дня: в 2 дня 23 ч сообщать нечего, в 3 дня — пора', () => {
    const ar = restore('active');
    expect(ar.needsInactivityNotice(at(3) - 3_600_000, LEARNING)).toBe(false);
    expect(ar.needsInactivityNotice(at(3), LEARNING)).toBe(true);
  });

  it('sentAt округляется вниз до минуты (legacy slice(0,16))', () => {
    const ar = restore('active');
    expectOk(ar.noticeInactivity(at(5, 37_000), LEARNING, ORAL));
    expect(ar.snapshot().notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(5) },
    ]);
  });

  it('дни считаются от последней активности по шагам, а не от enrolledAt', () => {
    const ar = restore('active', {
      steps: [completed(STEP_1, at(1), at(3))],
    });
    expect(ar.needsInactivityNotice(at(5), LEARNING)).toBe(false); // 2 дня от шага
    expect(ar.needsInactivityNotice(at(6), LEARNING)).toBe(true); // 3 дня
    expectOk(ar.noticeInactivity(at(6), LEARNING, ORAL));
    expect(pull(ar)).toEqual([
      [StudentEvents.inactivityWarning.name, { ...ids, days: 3 }],
    ]);
  });

  it('последняя активность: completedAt важнее issuedAt, берётся максимум', () => {
    const ar = restore('active', {
      steps: [issued(STEP_2, at(4)), completed(STEP_1, at(0), at(2))],
    });
    expect(ar.needsInactivityNotice(at(6), LEARNING)).toBe(false); // 2 дня от выдачи
    expect(ar.needsInactivityNotice(at(7), LEARNING)).toBe(true);
  });

  const studentMark = {
    kind: 'inactivity_warn_student' as const,
    sentAt: at(5),
  };
  const earlier = [
    studentMark,
    { kind: 'inactivity_warn_mentor' as const, sentAt: at(7) },
  ];
  it.each<[string, StudentState['status'], InactivityFacts]>([
    ['зачисленный (с прежними отметками)', 'enrolled', LEARNING],
    ['поток не идёт', 'active', { ...LEARNING, streamRunning: false }],
    ['ждёт итога', 'active', { ...LEARNING, awaitsOutcome: true }],
    ['ушёл', 'abandoned', LEARNING],
    ['заявка', 'requested', LEARNING],
  ])(
    'Д-3: простой не идёт — %s: сообщать нечего, без событий и изменений',
    (_, status, facts) => {
      const notices = status === 'active' ? [studentMark] : earlier;
      const ar = restore(status, { notices });

      expect(ar.needsInactivityNotice(at(30), facts)).toBe(false);
      expectOk(ar.noticeInactivity(at(30), facts, ORAL));

      expect(pull(ar)).toEqual([]);
      expect(ar.snapshot()).toEqual(stored(status, { notices }));
    },
  );
});

describe('StudentAr — простой: ждут ли задачи (stalledCase, idleCase)', () => {
  const student = {
    kind: 'inactivity_warn_student' as const,
    sentAt: T0 + 5 * DAY,
  };
  const mentor = {
    kind: 'inactivity_warn_mentor' as const,
    sentAt: T0 + 7 * DAY,
  };

  it('Д-4: отметок нет — не ждёт ни одна (сверка в день порога раньше обхода задачу не заведёт)', () => {
    const ar = restore('active');
    expect(ar.stalledCase(LEARNING)).toBe(false);
    expect(ar.idleCase(LEARNING)).toBe(false);
  });

  it('Д-4: отметка студента — ждёт «Учёба стоит»; отметка ментора — ждёт и «не занимается»', () => {
    const stalled = restore('active', { notices: [student] });
    expect(stalled.stalledCase(LEARNING)).toBe(true);
    expect(stalled.idleCase(LEARNING)).toBe(false);

    const idle = restore('active', { notices: [student, mentor] });
    expect(idle.stalledCase(LEARNING)).toBe(true);
    expect(idle.idleCase(LEARNING)).toBe(true);
  });

  it.each<[string, StudentState['status'], InactivityFacts]>([
    ['поток не идёт', 'active', { ...LEARNING, streamRunning: false }],
    ['ждёт итога', 'active', { ...LEARNING, awaitsOutcome: true }],
    ['зачисленный', 'enrolled', LEARNING],
    ['ушёл', 'abandoned', LEARNING],
    // красный: мутация `(status === 'active' || status === '<статус строки>')` в `StudentIdleChain.studyGoes` (`student-idle-chain.ts:369`)
    ['итог advanced', 'advanced', LEARNING],
    ['итог not_advanced', 'not_advanced', LEARNING],
    ['итог unfinished', 'unfinished', LEARNING],
    ['заявка', 'requested', LEARNING],
    ['заявка отклонена', 'declined', LEARNING],
  ])('Д-4: с отметками, но %s — не ждёт ни одна', (_, status, facts) => {
    const ar = restore(status, { notices: [student, mentor] });
    expect(ar.stalledCase(facts)).toBe(false);
    expect(ar.idleCase(facts)).toBe(false);
  });

  it('состояние простоя: дни, задачи, отметки и решение «Напомнить позже»', () => {
    const mentorKeep = { at: T0 + 8 * DAY, until: T0 + 15 * DAY };
    const ar = restore('active', { notices: [student, mentor], mentorKeep });

    expect(ar.idleState(T0 + 9 * DAY, LEARNING)).toEqual({
      days: 9,
      stalled: true,
      idle: false,
      studentNoticedAt: student.sentAt,
      mentorNoticedAt: mentor.sentAt,
      keep: mentorKeep,
    });
    expect(restore('active').idleState(T0 + DAY, LEARNING)).toEqual({
      days: 1,
      stalled: false,
      idle: false,
      // обход 7-го дня от зачисления: 7 полных суток — 8.06 10:00 UTC, обход —
      // 9.06 04:00 UTC (09:00 школы)
      mentorLearnsAt: Date.UTC(2026, 5, 9, 4),
    });
  });
});

describe('StudentAr.keep — «Напомнить позже»', () => {
  const at = (days: number, extraMs = 0) => T0 + days * DAY + extraMs;
  const student = { kind: 'inactivity_warn_student' as const, sentAt: at(5) };
  const mentor = { kind: 'inactivity_warn_mentor' as const, sentAt: at(7) };
  const notices = [student, mentor];
  const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
  const KEPT_AT = at(8);
  const UNTIL = at(15);

  it('Д-5: со сроком 7 дней — until = начало дня школы через 7 дней, mentorKeep {at, until}, mentorKept {until}, отметки не тронуты; задача ментора больше не ждёт', () => {
    const ar = restore('active', { notices });
    // KEPT_AT — 9 июня 15:00 школы (UTC+5): срок — 16 июня 00:00 школы
    const until = Date.UTC(2026, 5, 15, 19);

    expect(expectOk(ar.keep(7, LEARNING, ORAL, KEPT_AT))).toEqual({ until });

    expect(ar.snapshot().mentorKeep).toEqual({ at: KEPT_AT, until });
    expect(ar.snapshot().notices).toEqual(notices);
    expect(ar.pullEvents()).toEqual([
      StudentEvents.mentorKept.make({ ...ids, until }),
    ]);
    expect(ar.idleCase(LEARNING)).toBe(false);
    expect(ar.stalledCase(LEARNING)).toBe(true);
  });

  it('Д-5: без срока — mentorKeep {at}, событие без until', () => {
    const ar = restore('active', { notices });

    expect(expectOk(ar.keep(undefined, LEARNING, ORAL, KEPT_AT))).toEqual({});

    expect(ar.snapshot().mentorKeep).toEqual({ at: KEPT_AT });
    expect(ar.pullEvents()).toEqual([StudentEvents.mentorKept.make(ids)]);
    expect(ar.idleCase(LEARNING)).toBe(false);
  });

  type KeepRefusal =
    | 'STUDENT_NOT_STUDYING'
    | 'STUDENT_AWAITS_OUTCOME'
    | 'STUDENT_IDLE_RESUMED'
    | 'STUDENT_ALREADY_KEPT';
  type KeepCase = [
    string,
    StudentState['status'],
    Partial<StudentState>,
    InactivityFacts,
    KeepRefusal,
  ];
  it.each<KeepCase>([
    ['ушёл', 'abandoned', { notices }, LEARNING, 'STUDENT_NOT_STUDYING'],
    ['зачислен', 'enrolled', { notices }, LEARNING, 'STUDENT_NOT_STUDYING'],
    // красный: мутация `status !== 'active' && status !== '<статус строки>'` в `MentorKeepRule.keepRefusal` (`mentor-keep-rule.ts:63`)
    ...(['advanced', 'not_advanced', 'unfinished'] as const).map(
      (status): KeepCase => [
        `итог ${status}, отметки остались`,
        status,
        { notices },
        LEARNING,
        'STUDENT_NOT_STUDYING',
      ],
    ),
    ...(['requested', 'declined'] as const).map(
      (status): KeepCase => [
        `заявка ${status}`,
        status,
        {},
        LEARNING,
        'STUDENT_NOT_STUDYING',
      ],
    ),
    [
      'поток не идёт',
      'active',
      { notices },
      { ...LEARNING, streamRunning: false },
      'STUDENT_NOT_STUDYING',
    ],
    [
      'ждёт итога',
      'active',
      { notices },
      { ...LEARNING, awaitsOutcome: true },
      'STUDENT_AWAITS_OUTCOME',
    ],
    [
      'отметки ментора нет',
      'active',
      { notices: [student] },
      LEARNING,
      'STUDENT_IDLE_RESUMED',
    ],
    [
      'напоминание уже выбрано до срока',
      'active',
      { notices, mentorKeep: { at: KEPT_AT, until: UNTIL } },
      LEARNING,
      'STUDENT_ALREADY_KEPT',
    ],
    [
      'напоминание уже выбрано без срока',
      'active',
      { notices, mentorKeep: { at: KEPT_AT } },
      LEARNING,
      'STUDENT_ALREADY_KEPT',
    ],
  ])(
    'Д-6: %s — отказ без изменений и событий',
    (_, status, extra, facts, code) => {
      const ar = restore(status, extra);

      expectErr(ar.keep(7, facts, ORAL, at(9)), code);

      expect(ar.snapshot()).toEqual(stored(status, extra));
      expect(ar.pullEvents()).toEqual([]);
    },
  );

  // ── Сроки «Напомнить позже» в чтении (Ф6, К3): одно правило с `keep` ──

  /** Сроки «Через неделю» и «Через две недели» в 9 июня 15:00 школы (UTC+5). */
  const WEEK = Date.UTC(2026, 5, 15, 19); // 16 июня 00:00 школы
  const TWO_WEEKS = Date.UTC(2026, 5, 22, 19); // 23 июня 00:00 школы

  it('Д-16: задача ждёт — keepEnds: начало дня школы через 7 и 14 дней', () => {
    const ar = restore('active', { notices });

    expect(ar.keepEnds(KEPT_AT, LEARNING, ORAL)).toEqual({
      week: WEEK,
      twoWeeks: TWO_WEEKS,
    });
  });

  it('Д-16: keep на 7 и 14 дней — until совпадает с keepEnds.week и twoWeeks', () => {
    const ends = restore('active', { notices }).keepEnds(
      KEPT_AT,
      LEARNING,
      ORAL,
    );

    const week = restore('active', { notices });
    const twoWeeks = restore('active', { notices });
    expect(expectOk(week.keep(7, LEARNING, ORAL, KEPT_AT)).until).toBe(
      ends?.week,
    );
    expect(expectOk(twoWeeks.keep(14, LEARNING, ORAL, KEPT_AT)).until).toBe(
      ends?.twoWeeks,
    );
  });

  /** Пауза идёт с 8-го дня по 14 июня (конец — 15 июня 00:00 школы). */
  const pausing = {
    takenAt: at(8),
    until: ORAL.startOfDayAfter(at(8), 7),
    extensions: 0,
  };
  it.each<
    [
      string,
      StudentState['status'],
      Partial<StudentState>,
      InactivityFacts,
      KeepRefusal | 'STUDENT_ON_PAUSE' | undefined,
    ]
  >([
    ['задача ждёт', 'active', { notices }, LEARNING, undefined],
    ['ушёл', 'abandoned', { notices }, LEARNING, 'STUDENT_NOT_STUDYING'],
    [
      'поток не идёт',
      'active',
      { notices },
      { ...LEARNING, streamRunning: false },
      'STUDENT_NOT_STUDYING',
    ],
    [
      'ждёт итога',
      'active',
      { notices },
      { ...LEARNING, awaitsOutcome: true },
      'STUDENT_AWAITS_OUTCOME',
    ],
    [
      'на паузе',
      'active',
      { notices, pauses: [pausing] },
      LEARNING,
      'STUDENT_ON_PAUSE',
    ],
    [
      'ментору не сообщено',
      'active',
      { notices: [student] },
      LEARNING,
      'STUDENT_IDLE_RESUMED',
    ],
    [
      'решение действует',
      'active',
      { notices, mentorKeep: { at: KEPT_AT, until: UNTIL } },
      LEARNING,
      'STUDENT_ALREADY_KEPT',
    ],
  ])(
    'Д-16: %s — keepEnds есть, только когда keep проходит (одно условие)',
    (_, status, extra, facts, code) => {
      const at9 = at(9);
      // учится с `T0` — у записи есть начало простоя, как у живой
      const record = () => restore(status, { activeSince: T0, ...extra });
      const ends = record().keepEnds(at9, facts, ORAL);
      const kept = record().keep(7, facts, ORAL, at9);

      if (code === undefined) {
        expect(expectOk(kept).until).toBe(ends?.week);
        // экрану срока нужна дата записи: задача ждёт — прогноз есть
        expect(record().lapseOutlook(at9, facts)).toBeDefined();
      } else {
        expectErr(kept, code);
        expect(ends).toBeUndefined();
      }
    },
  );

  it('Д-7: напомнить до T — обход в T − 1 мин молчит; сверка до обхода в T задачу ментора не видит; обход в T — новая отметка и inactivityReported', () => {
    const ar = restore('active', {
      notices,
      mentorKeep: { at: KEPT_AT, until: UNTIL },
    });

    expect(ar.needsInactivityNotice(UNTIL - MINUTE, LEARNING)).toBe(false);
    expectOk(ar.noticeInactivity(UNTIL - MINUTE, LEARNING, ORAL));
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.idleCase(LEARNING)).toBe(false);
    expect(ar.stalledCase(LEARNING)).toBe(true);

    expectOk(ar.noticeInactivity(UNTIL + 30_000, LEARNING, ORAL));

    expect(ar.pullEvents()).toEqual([
      StudentEvents.inactivityReported.make({
        ...ids,
        days: 15,
        quiet: false,
      }),
    ]);
    expect(ar.snapshot().notices).toEqual([
      student,
      { kind: 'inactivity_warn_mentor', sentAt: UNTIL },
    ]);
    expect(ar.idleCase(LEARNING)).toBe(true);
    expect(ar.stalledCase(LEARNING)).toBe(true);

    expect(ar.needsInactivityNotice(UNTIL + 2 * DAY, LEARNING)).toBe(false);
  });

  it('Д-7, границы: обход ровно в until сообщает снова', () => {
    const ar = restore('active', {
      notices,
      mentorKeep: { at: KEPT_AT, until: UNTIL },
    });

    expect(ar.needsInactivityNotice(UNTIL, LEARNING)).toBe(true);
  });

  it('Д-7, границы: «Напомнить позже» в ту же минуту, что отметка ментора, — задача не ждёт; срок вышел — обход сообщает снова', () => {
    const MARK = at(7);
    const ar = restore('active', {
      notices: [student, { kind: 'inactivity_warn_mentor', sentAt: MARK }],
    });
    const { until } = expectOk(ar.keep(7, LEARNING, ORAL, MARK));
    if (until === undefined) throw new Error('нет срока');

    expect(ar.idleCase(LEARNING)).toBe(false);
    expect(ar.needsInactivityNotice(until, LEARNING)).toBe(true);
  });

  it('Д-8: без срока — обход через 30 дней молчит; действие студента сбрасывает цепочку (studyResumed); новый простой — снова отметка ментора', () => {
    const ar = restore('active', { notices, mentorKeep: { at: KEPT_AT } });

    expect(ar.needsInactivityNotice(at(38), LEARNING)).toBe(false);
    expectOk(ar.noticeInactivity(at(38), LEARNING, ORAL));
    expect(ar.pullEvents()).toEqual([]);

    expectOk(ar.startSession(at(38)));
    expect(ar.pullEvents()).toEqual([StudentEvents.studyResumed.make(ids)]);
    expect(ar.snapshot().mentorKeep).toBeUndefined();

    expectOk(ar.noticeInactivity(at(45), LEARNING, ORAL));
    expect(ar.pullEvents().map((e) => e.name)).toEqual([
      StudentEvents.inactivityWarning.name,
      StudentEvents.inactivityReported.name,
    ]);
  });
});

const SYNC_AT = T1 + 60_000;
const credited = (stepId: string, issuedAt: number, at: number) => ({
  ...completed(stepId, issuedAt, at),
  completionSource: 'content_sync' as const,
});

describe('StudentAr.creditStep (F-80: зачёт шага при синхронизации контента)', () => {
  it('записи нет — добавляет completed с пометкой content_sync', () => {
    const ar = restore('active', { steps: [issued(STEP_1, T0)] });
    expect(expectOk(ar.creditStep(STEP_2, SYNC_AT))).toBe('credited');
    expect(ar.snapshot().steps).toEqual([
      issued(STEP_1, T0),
      credited(STEP_2, SYNC_AT, SYNC_AT),
    ]);
    expect(ar.snapshot()).toMatchObject({ version: 1, updatedAt: SYNC_AT });
  });

  it('запись issued — становится completed с пометкой, issuedAt не трогается', () => {
    const ar = restore('active', { steps: [issued(STEP_2, T0)] });
    expect(expectOk(ar.creditStep(STEP_2, SYNC_AT))).toBe('credited');
    expect(ar.snapshot().steps).toEqual([credited(STEP_2, T0, SYNC_AT)]);
  });

  it('запись completed — already_credited, version и updatedAt не растут', () => {
    const ar = restore('active', { steps: [completed(STEP_2, T0, T0)] });
    expect(expectOk(ar.creditStep(STEP_2, SYNC_AT))).toBe('already_credited');
    expect(ar.snapshot()).toEqual(
      stored('active', { steps: [completed(STEP_2, T0, T0)] }),
    );
  });

  it('currentStepId и notices не меняются, событий нет', () => {
    const notices = [{ kind: 'inactivity_warn_student' as const, sentAt: T0 }];
    const ar = restore('active', {
      currentStepId: STEP_1,
      steps: [issued(STEP_1, T0)],
      notices,
    });
    expectOk(ar.creditStep(STEP_2, SYNC_AT));
    expect(ar.snapshot().currentStepId).toBe(STEP_1);
    expect(ar.snapshot().notices).toEqual(notices);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr — помеченные записи не считаются активностью (S2, T7)', () => {
  it('lastActivityAt игнорирует запись с completionSource', () => {
    const ar = restore('active', {
      steps: [completed(STEP_1, T0, T0), credited(STEP_2, SYNC_AT, SYNC_AT)],
    });
    expect(ar.lastActivityAt()).toBe(T0);
  });

  it('neverStarted: выбывший с единственным помеченным завершением — true', () => {
    const ar = restore('abandoned', {
      steps: [credited(STEP_2, SYNC_AT, SYNC_AT)],
    });
    expect(ar.neverStarted()).toBe(true);
  });
});

describe('StudentAr.noteLeftGroup', () => {
  it('из enrolled: событие leftGroup с полями записи, статус не меняется', () => {
    const ar = restore('enrolled');

    expectOk(ar.noteLeftGroup(T1));

    expect(ar.snapshot().status).toBe('enrolled');
    expect(ar.pullEvents()).toEqual([
      StudentEvents.leftGroup.make({
        streamId: STREAM,
        studentId: STUDENT,
        userId: USER,
      }),
    ]);
  });
});

// ── Занятие: запись «начал заниматься» (study-time, Ф1) ──
// Время подставное — аргумент `at`; пороги таймера: 60 / 45 / 55 минут, окно возврата 3 часа.

/** Момент через `n` минут после `T0`. */
const min = (n: number) => T0 + n * MINUTE;
const sessionsOf = (ar: StudentAr) => ar.snapshot().studySessions ?? [];
/** Ответ метода Ar в таблице: `Ok` своего вида и свой набор отказов. */
type AnyResult = Result<unknown, DomainError>;
/** Коды отказов четырёх методов занятия. */
type SessionErrorCode =
  | 'STUDENT_STUDY_CLOSED'
  | 'STUDENT_SESSION_NOT_OPEN'
  | 'STUDENT_NOTHING_TO_RETURN'
  | 'STUDENT_RETURN_EXPIRED'
  | 'STUDENT_STREAM_NOT_STARTED'
  | 'STUDENT_SESSION_SUPERSEDED';
/** Ответ метода Ar в таблице закрытой записи: `Ok` своего вида, отказы — коды выше. */
type ClosedResult = Result<
  unknown,
  { [K in SessionErrorCode]: DomainError<K, 'conflict'> }[SessionErrorCode]
>;
const eventsOf = (ar: StudentAr) =>
  ar.pullEvents().map((e) => [e.name, e.payload] as const);
const IDS = { studentId: STUDENT, userId: USER, streamId: STREAM };
/** Последнее действие занятия и производные моменты автозакрытия. */
const LAST = min(10);
const CLOSE_AT = LAST + 60 * MINUTE;
const RETURN_UNTIL = CLOSE_AT + 180 * MINUTE;
const autoClosed = (extra: Partial<StudySession> = {}) =>
  closedSession(T0, LAST, 'timeout', { lastActionAt: LAST, ...extra });

describe('StudentAr.startSession', () => {
  it('зачислен, поток не начался → STREAM_NOT_STARTED, занятия нет', () => {
    const ar = restore('enrolled');
    expectErr(ar.startSession(T1), 'STUDENT_STREAM_NOT_STARTED');
    expect(sessionsOf(ar)).toEqual([]);
  });

  it('учится → новое занятие (reused: false): открыто в at, таймер 60 минут, события нет', () => {
    const ar = restore('active');
    expect(expectOk(ar.startSession(T1))).toEqual({
      startedAt: T1,
      reused: false,
    });

    const list = sessionsOf(ar);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      startedAt: T1,
      lastActionAt: T1,
      idleMinutes: 60,
    });
    expect(list[0]?.endedAt).toBeUndefined();
    expect(list[0]?.closedBy).toBeUndefined();
    expect(ar.pullEvents()).toEqual([]);
  });

  it('при открытом занятии → reused: то же занятие, таймер и отметки напоминаний сброшены', () => {
    const ar = restore('active', {
      studySessions: [
        openSession(T0, { lastActionAt: min(10), remindersSent: 1 }),
      ],
    });

    expect(expectOk(ar.startSession(min(30)))).toEqual({
      startedAt: T0,
      reused: true,
    });

    const list = sessionsOf(ar);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ startedAt: T0, lastActionAt: min(30) });
    expect(list[0]?.remindersSent ?? 0).toBe(0);
  });

  it('при открытом с истёкшим таймером: старое закрыто timeout (endedAt = lastActionAt) без события, новое открыто', () => {
    const ar = restore('active', {
      studySessions: [openSession(T0, { lastActionAt: min(10) })],
    });

    expect(expectOk(ar.startSession(min(70)))).toEqual({
      startedAt: min(70),
      reused: false,
    });

    const [old, fresh] = sessionsOf(ar);
    expect(sessionsOf(ar)).toHaveLength(2);
    expect(old).toMatchObject({
      startedAt: T0,
      endedAt: min(10),
      closedBy: 'timeout',
    });
    expect(fresh).toMatchObject({ startedAt: min(70), lastActionAt: min(70) });
    expect(fresh?.endedAt).toBeUndefined();
    expect(ar.pullEvents()).toEqual([]);
  });

  it('граница таймера: за миллисекунду до истечения занятие живое → reused', () => {
    const ar = restore('active', { studySessions: [openSession(T0)] });
    expect(expectOk(ar.startSession(min(60) - 1))).toEqual({
      startedAt: T0,
      reused: true,
    });
    expect(sessionsOf(ar)).toHaveLength(1);
  });
});

describe('StudentAr — занятие в закрытой записи', () => {
  // Живость — одна проверка `isInProgress()` на все закрытые статусы:
  // достаточно одного. Занятие подобрано так, чтобы без отказа был бы Ok.
  const cases: [string, StudySession[], (ar: StudentAr) => ClosedResult][] = [
    ['startSession', [], (ar) => ar.startSession(T1)],
    ['continueSession', [openSession(T0)], (ar) => ar.continueSession(T1)],
    ['endSession', [openSession(T0)], (ar) => ar.endSession(T1)],
    ['returnSession', [autoClosed()], (ar) => ar.returnSession(CLOSE_AT)],
  ];

  it.each(cases)(
    '%s — STUDENT_STUDY_CLOSED, запись и события не меняются',
    (_, studySessions, call) => {
      const ar = restore('abandoned', { studySessions: [...studySessions] });

      expectErr(call(ar), 'STUDENT_STUDY_CLOSED');

      expect(ar.snapshot()).toEqual(
        stored('abandoned', { studySessions: [...studySessions] }),
      );
      expect(ar.pullEvents()).toEqual([]);
    },
  );

  describe('открытое занятие у закрытой записи (порча данных)', () => {
    const corrupt = () =>
      restore('abandoned', { studySessions: [openSession(T0)] });

    it('tickSession после истечения таймера ничего не меняет и событий не публикует', () => {
      const ar = corrupt();

      expect(ar.needsSessionTick(min(60))).toBe(false);
      expectOk(ar.tickSession(min(60)));

      expect(ar.snapshot()).toEqual(
        stored('abandoned', { studySessions: [openSession(T0)] }),
      );
      expect(ar.pullEvents()).toEqual([]);
    });

    it('view().session — без open и returnableUntil', () => {
      const view = corrupt().view().session;

      expect('open' in view).toBe(false);
      expect('returnableUntil' in view).toBe(false);
    });
  });
});

describe('StudentAr.endSession', () => {
  it('закрывает занятие самим студентом: итог со шагами внутри занятия, событие sessionClosed', () => {
    const [s1, s2, s3] = [testUuid(1), testUuid(2), testUuid(3)];
    const ar = restore('active', {
      steps: [
        completed(s1, T0, min(1)), // до начала занятия — не в итоге
        completed(s2, T0, min(5)),
        completed(s3, T0, min(20)),
        credited(STEP_3, min(10), min(10)), // зачтён синхронизацией — не в итоге
      ],
      studySessions: [openSession(min(2), { lastActionAt: min(20) })],
    });
    const at = min(37) + 30_000;

    const summary = expectOk(ar.endSession(at));

    expect(summary).toEqual({
      startedAt: min(2),
      endedAt: at,
      durationMinutes: 35,
      steps: 2,
    });
    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: min(2), endedAt: at, closedBy: 'self' },
    ]);
    expect(eventsOf(ar)).toEqual([
      [
        'stream.student.sessionClosed',
        {
          ...IDS,
          closedBy: 'self',
          startedAt: min(2),
          endedAt: at,
          durationMinutes: 35,
          steps: 2,
        },
      ],
    ]);
  });

  // Все исходы `live()` — в таблице `completeStep — занятие`; здесь проводка.
  it('занятие открыто, но таймер истёк — STUDENT_SESSION_NOT_OPEN, запись и события не меняются', () => {
    const ar = restore('active', { studySessions: [openSession(T0)] });

    expectErr(ar.endSession(min(60)), 'STUDENT_SESSION_NOT_OPEN');

    expect(ar.snapshot()).toEqual(
      stored('active', { studySessions: [openSession(T0)] }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });
});

// Автосмена занятия: начало или возврат занятия в другом потоке человека
// закрывает это (SessionSwitchDcs). Закрытие — как «Закончить»: closedBy self.
describe('StudentAr.endSessionOnSwitch', () => {
  it('живое занятие закрыто самим студентом в at: sessionClosed, ответ — итог как у endSession', () => {
    const at = min(37) + 30_000;
    const expected = {
      startedAt: min(2),
      endedAt: at,
      durationMinutes: 35,
      steps: 0,
    };
    const ar = restore('active', {
      studySessions: [openSession(min(2), { lastActionAt: min(20) })],
    });

    const summary = expectOk(ar.endSessionOnSwitch(at));

    expect(summary).toEqual(expected);
    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: min(2), endedAt: at, closedBy: 'self' },
    ]);
    expect(eventsOf(ar)).toEqual([
      [
        'stream.student.sessionClosed',
        { ...IDS, closedBy: 'self', ...expected },
      ],
    ]);
  });

  it('открытое с истёкшим таймером закрыто по таймеру (endedAt = lastActionAt), без события, ответ undefined', () => {
    const ar = restore('active', {
      studySessions: [openSession(T0, { lastActionAt: min(10) })],
    });

    expect(expectOk(ar.endSessionOnSwitch(min(70)))).toBeUndefined();

    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: T0, endedAt: min(10), closedBy: 'timeout' },
    ]);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('открытого занятия нет — запись не меняется, undefined', () => {
    const ar = restore('active', {
      studySessions: [closedSession(T0, min(5), 'self')],
    });

    expect(expectOk(ar.endSessionOnSwitch(min(30)))).toBeUndefined();

    expect(ar.snapshot()).toEqual(
      stored('active', { studySessions: [closedSession(T0, min(5), 'self')] }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });

  it('запись закрыта (abandoned) — без изменений, undefined', () => {
    const sessions = [openSession(T0)];
    const ar = restore('abandoned', { studySessions: [...sessions] });

    expect(expectOk(ar.endSessionOnSwitch(min(5)))).toBeUndefined();

    expect(ar.snapshot()).toEqual(
      stored('abandoned', { studySessions: [...sessions] }),
    );
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.tickSession', () => {
  it('таймер 60 минут: тишина на 39-й, напоминания на 40-й и 50-й, закрытие timeout на 60-й', () => {
    const ar = restore('active', {
      steps: [completed(STEP_1, T0, LAST)],
      studySessions: [openSession(T0, { lastActionAt: LAST })],
    });
    /** Прогон в момент «idle минут после последнего действия»: нужен ли тик и что опубликовано. */
    const tick = (idle: number) => {
      const at = LAST + idle * MINUTE;
      const needed = ar.needsSessionTick(at);
      expectOk(ar.tickSession(at));
      return [needed, eventsOf(ar)] as const;
    };
    const reminder = (minutesLeft: number) =>
      ['stream.student.sessionReminder', { ...IDS, minutesLeft }] as const;

    expect(tick(39)).toEqual([false, []]);
    expect(tick(40)).toEqual([true, [reminder(20)]]);
    expect(sessionsOf(ar)[0]?.remindersSent).toBe(1);
    expect(tick(41)).toEqual([false, []]);
    expect(tick(50)).toEqual([true, [reminder(10)]]);
    expect(sessionsOf(ar)[0]?.remindersSent).toBe(2);
    expect(tick(60)).toEqual([
      true,
      [
        [
          'stream.student.sessionTimedOut',
          {
            ...IDS,
            startedAt: T0,
            endedAt: LAST,
            durationMinutes: 10,
            steps: 1,
            idleMinutes: 60,
            returnableUntil: RETURN_UNTIL,
            returnWindowMinutes: 180,
          },
        ],
      ],
    ]);
    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: T0, endedAt: LAST, closedBy: 'timeout' },
    ]);
    expect(ar.needsSessionTick(LAST + 120 * MINUTE)).toBe(false);
  });

  it.each([
    // [минут без действий, напоминаний уже отправлено, минут до конца в событии, отправлено после]
    [55, 0, 10, 2],
    [58, 2, undefined, 2],
  ] as const)(
    'без действий %i мин, отправлено %i: событие {minutesLeft: %s}, отметка → %i (не больше одного события за прогон)',
    (idle, sentBefore, minutesLeft, sentAfter) => {
      const ar = restore('active', {
        studySessions: [openSession(T0, { remindersSent: sentBefore })],
      });

      expectOk(ar.tickSession(T0 + idle * MINUTE));

      expect(eventsOf(ar)).toEqual(
        minutesLeft === undefined
          ? []
          : [['stream.student.sessionReminder', { ...IDS, minutesLeft }]],
      );
      expect(sessionsOf(ar)[0]?.remindersSent ?? 0).toBe(sentAfter);
      expect(sessionsOf(ar)[0]?.endedAt).toBeUndefined();
    },
  );

  it('пороги считаются от снимка idleMinutes занятия: 30 минут → напоминания на 10-й и 20-й, закрытие на 30-й', () => {
    const ar = restore('active', {
      studySessions: [openSession(T0, { idleMinutes: 30 })],
    });
    const names = (idle: number) => {
      expectOk(ar.tickSession(T0 + idle * MINUTE));
      return eventsOf(ar).map(([name, payload]) => [
        name,
        (payload as { minutesLeft?: number }).minutesLeft,
      ]);
    };

    expect(names(9)).toEqual([]);
    expect(names(10)).toEqual([['stream.student.sessionReminder', 20]]);
    expect(names(20)).toEqual([['stream.student.sessionReminder', 10]]);
    expect(names(30)).toEqual([['stream.student.sessionTimedOut', undefined]]);
  });

  it('занятие закрыто — тика не нужно, запись не меняется', () => {
    const studySessions = [closedSession(T0, min(5), 'self')];
    const ar = restore('active', { studySessions });

    expect(ar.needsSessionTick(min(500))).toBe(false);
    expectOk(ar.tickSession(min(500)));

    expect(ar.snapshot()).toEqual(stored('active', { studySessions }));
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.continueSession', () => {
  it('сбрасывает lastActionAt и remindersSent; занятие остаётся открытым, события нет', () => {
    const ar = restore('active', {
      studySessions: [
        openSession(T0, { lastActionAt: min(10), remindersSent: 2 }),
      ],
    });

    expectOk(ar.continueSession(min(58)));

    expect(sessionsOf(ar)).toEqual([
      openSession(T0, { lastActionAt: min(58), remindersSent: 0 }),
    ]);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('занятий нет — STUDENT_SESSION_NOT_OPEN, запись не меняется', () => {
    const ar = restore('active');

    expectErr(ar.continueSession(min(60)), 'STUDENT_SESSION_NOT_OPEN');

    expect(ar.snapshot()).toEqual(stored('active'));
  });
});

describe('StudentAr.returnSession', () => {
  const withAutoClosed = () =>
    restore('active', { studySessions: [autoClosed({ remindersSent: 2 })] });

  it('сразу после автозакрытия: то же занятие снова открыто, returned, таймер заново, события нет', () => {
    const ar = withAutoClosed();

    expectOk(ar.returnSession(CLOSE_AT));

    const list = sessionsOf(ar);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      startedAt: T0,
      lastActionAt: CLOSE_AT,
      returned: true,
    });
    expect(list[0]?.endedAt).toBeUndefined();
    expect(list[0]?.closedBy).toBeUndefined();
    expect(list[0]?.remindersSent ?? 0).toBe(0);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('окно возврата — 3 часа от автозакрытия: на границе ок, на миллисекунду позже — STUDENT_RETURN_EXPIRED', () => {
    expectOk(withAutoClosed().returnSession(RETURN_UNTIL));

    const late = withAutoClosed();
    expectErr(late.returnSession(RETURN_UNTIL + 1), 'STUDENT_RETURN_EXPIRED');
    expect(late.snapshot()).toEqual(
      stored('active', { studySessions: [autoClosed({ remindersSent: 2 })] }),
    );
  });

  it('занятие закрыто не таймером (record_closed) — STUDENT_NOTHING_TO_RETURN', () => {
    const ar = restore('active', {
      studySessions: [closedSession(T0, min(5), 'record_closed')],
    });
    expectErr(ar.returnSession(min(6)), 'STUDENT_NOTHING_TO_RETURN');
  });

  it.each(['program_end', 'reconstructed'] as const)(
    'занятие закрыто не таймером (%s) — STUDENT_NOTHING_TO_RETURN',
    (closedBy) => {
      const ar = restore('active', {
        studySessions: [closedSession(T0, min(5), closedBy)],
      });
      expectErr(ar.returnSession(min(6)), 'STUDENT_NOTHING_TO_RETURN');
    },
  );

  it('занятий нет — STUDENT_NOTHING_TO_RETURN', () => {
    expectErr(restore('active').returnSession(T1), 'STUDENT_NOTHING_TO_RETURN');
  });

  it('значимо только последнее занятие: прежнее автозакрытое, а последнее закрыто вручную — нечего возвращать', () => {
    const ar = restore('active', {
      studySessions: [autoClosed(), closedSession(min(300), min(310), 'self')],
    });
    expectErr(ar.returnSession(min(311)), 'STUDENT_NOTHING_TO_RETURN');
  });

  it('есть новое открытое занятие — STUDENT_SESSION_SUPERSEDED, запись не меняется', () => {
    const studySessions = [autoClosed(), openSession(CLOSE_AT + MINUTE)];
    const ar = restore('active', { studySessions });

    expectErr(
      ar.returnSession(CLOSE_AT + 2 * MINUTE),
      'STUDENT_SESSION_SUPERSEDED',
    );

    expect(ar.snapshot()).toEqual(stored('active', { studySessions }));
  });

  it('возвращённое и снова закрытое по таймеру — снова возвращаемо, returned остаётся true', () => {
    const ar = withAutoClosed();
    expectOk(ar.returnSession(CLOSE_AT));
    const closedAgain = CLOSE_AT + 60 * MINUTE;

    expectOk(ar.tickSession(closedAgain));
    expect(sessionsOf(ar)).toMatchObject([
      { endedAt: CLOSE_AT, closedBy: 'timeout', returned: true },
    ]);

    expectOk(ar.returnSession(closedAgain + 180 * MINUTE));
    expect(sessionsOf(ar)[0]).toMatchObject({ returned: true });
    expect(sessionsOf(ar)[0]?.endedAt).toBeUndefined();
  });

  it('повторное «Вернуть» после возврата — Ok без изменений: запись, версия и события те же', () => {
    const ar = withAutoClosed();
    expectOk(ar.returnSession(CLOSE_AT));
    const before = ar.snapshot();

    expect(expectOk(ar.returnSession(CLOSE_AT + MINUTE))).toEqual({
      idleMinutes: 60,
    });

    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });

  describe('открытое с истёкшим таймером (Job ещё не закрыл) — как закрытое по таймеру в lastActionAt', () => {
    const expiredOpen = () =>
      restore('active', {
        studySessions: [
          openSession(T0, { lastActionAt: LAST, remindersSent: 2 }),
        ],
      });

    it('в окне — то же занятие возвращено: returned, таймер заново, напоминания сброшены, события нет', () => {
      const ar = expiredOpen();

      expect(expectOk(ar.returnSession(CLOSE_AT + MINUTE))).toEqual({
        idleMinutes: 60,
      });

      expect(sessionsOf(ar)).toEqual([
        openSession(T0, {
          lastActionAt: CLOSE_AT + MINUTE,
          returned: true,
          remindersSent: 0,
        }),
      ]);
      expect(ar.pullEvents()).toEqual([]);
    });

    it('окно — 3 часа от lastActionAt + таймер: на границе ок, на миллисекунду позже — STUDENT_RETURN_EXPIRED, запись не меняется', () => {
      expectOk(expiredOpen().returnSession(RETURN_UNTIL));

      const late = expiredOpen();
      expectErr(late.returnSession(RETURN_UNTIL + 1), 'STUDENT_RETURN_EXPIRED');
      expect(late.snapshot()).toEqual(
        stored('active', {
          studySessions: [
            openSession(T0, { lastActionAt: LAST, remindersSent: 2 }),
          ],
        }),
      );
    });
  });
});

describe('StudentAr — исход записи закрывает открытое занятие', () => {
  const open = () => [openSession(T0)];
  const cases = [
    [
      'drop из enrolled',
      'enrolled',
      (ar: StudentAr) => ar.drop(T1),
      'abandoned',
    ],
    [
      'complete(advanced)',
      'active',
      (ar: StudentAr) => ar.complete('advanced', MODULE, MENTOR, T1),
      'completed',
    ],
  ] as const;

  it.each(cases)(
    '%s: занятие закрыто record_closed в at, событие занятия не публикуется',
    (_, status, call, eventName) => {
      const ar = restore(status, { studySessions: open() });

      expectOk(call(ar));

      expect(sessionsOf(ar)).toMatchObject([
        { startedAt: T0, endedAt: T1, closedBy: 'record_closed' },
      ]);
      expect(ar.pullEvents().map((e) => e.name)).toEqual([
        `stream.student.${eventName}`,
      ]);
    },
  );

  it('открытое с истёкшим таймером закрывается по таймеру в lastActionAt, а не record_closed', () => {
    const ar = restore('active', {
      studySessions: [openSession(T0, { lastActionAt: LAST })],
    });

    expectOk(ar.drop(CLOSE_AT + MINUTE));

    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: T0, endedAt: LAST, closedBy: 'timeout' },
    ]);
    expect(ar.pullEvents().map((e) => e.name)).toEqual([
      'stream.student.abandoned',
    ]);
  });

  it('закрытые занятия не трогает', () => {
    const studySessions = [closedSession(T0, min(5), 'self')];
    const ar = restore('active', { studySessions });

    expectOk(ar.drop(T1));

    expect(sessionsOf(ar)).toEqual(studySessions);
  });
});

describe('StudentAr.view — блок session', () => {
  const sessionOf = (
    studySessions: StudySession[],
    status: StudentState['status'] = 'active',
    extra: Partial<StudentState> = {},
  ) => restore(status, { studySessions, ...extra }).view().session;

  it('старая запись без studySessions читается: session = {}, занятия нет, тик не нужен', () => {
    const ar = restore('active');

    expect(ar.view().session).toEqual({});
    expect(ar.hasOpenSession()).toBe(false);
    expect(ar.needsSessionTick(min(1000))).toBe(false);
  });

  it('сырых studySessions наружу нет, вместо них — session', () => {
    const view = restore('active', { studySessions: [openSession(T0)] }).view();

    expect('studySessions' in view).toBe(false);
    expect(view.session).toBeDefined();
  });

  it('открытое занятие: open со стартом, последним действием и таймером; last и returnableUntil нет', () => {
    expect(
      sessionOf([openSession(T0, { lastActionAt: min(7), remindersSent: 1 })]),
    ).toEqual({
      open: { startedAt: T0, lastActionAt: min(7), idleMinutes: 60 },
    });
  });

  it('автозакрытое занятие: last с итогом и returnableUntil = автозакрытие + 3 часа', () => {
    expect(sessionOf([autoClosed({})])).toEqual({
      last: {
        startedAt: T0,
        endedAt: LAST,
        closedBy: 'timeout',
        returned: false,
        durationMinutes: 10,
        steps: 0,
        idleMinutes: 60,
      },
      returnableUntil: RETURN_UNTIL,
    });
  });

  it('возвращённое и снова автозакрытое: returned = true в last', () => {
    expect(sessionOf([autoClosed({ returned: true })])?.last?.returned).toBe(
      true,
    );
  });

  it('занятие закрыто вручную: только last, returnableUntil нет', () => {
    const view = sessionOf([closedSession(T0, min(30), 'self')]);

    expect(view).toEqual({
      last: {
        startedAt: T0,
        endedAt: min(30),
        closedBy: 'self',
        returned: false,
        durationMinutes: 30,
        steps: 0,
        idleMinutes: 60,
      },
    });
    expect('returnableUntil' in (view ?? {})).toBe(false);
  });

  it('новое занятие открыто, прежнее закрыто по таймеру: есть open и last, returnableUntil нет', () => {
    const view = sessionOf([autoClosed(), openSession(min(500))]);

    expect(view?.open?.startedAt).toBe(min(500));
    expect(view?.last?.closedBy).toBe('timeout');
    expect('returnableUntil' in (view ?? {})).toBe(false);
  });

  it('закрытая запись: только last — возврата нет, даже если последнее занятие закрыто таймером', () => {
    const view = sessionOf([autoClosed()], 'abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
    });

    expect(view?.last?.closedBy).toBe('timeout');
    expect('open' in (view ?? {})).toBe(false);
    expect('returnableUntil' in (view ?? {})).toBe(false);
  });

  it('число шагов занятия — свои шаги внутри отрезка, зачтённые синхронизацией не в счёт', () => {
    const view = restore('active', {
      steps: [
        completed(STEP_1, T0, min(3)),
        completed(STEP_2, T0, min(8)),
        credited(STEP_3, min(5), min(5)),
      ],
      studySessions: [closedSession(T0, min(30), 'self')],
    }).view();

    expect(view.session.last?.steps).toBe(2);
  });
});

describe('StudentAr.viewAt — окно возврата на момент «сейчас»', () => {
  const closedAr = (...studySessions: StudySession[]) =>
    restore('active', { studySessions });

  it('граница срока включительно: в момент returnableUntil окно ещё открыто', () => {
    expect(
      closedAr(autoClosed()).viewAt(RETURN_UNTIL).session.returnableUntil,
    ).toBe(RETURN_UNTIL);
  });

  it('срок истёк (на миллисекунду позже): returnableUntil нет, итог last остаётся', () => {
    const session = closedAr(autoClosed()).viewAt(RETURN_UNTIL + 1).session;

    expect('returnableUntil' in session).toBe(false);
    expect(session.last).toMatchObject({
      closedBy: 'timeout',
      endedAt: LAST,
      durationMinutes: 10,
    });
  });
});

describe('StudentAr.inactiveDays — отсчёт от «активен с»', () => {
  it('без шагов и activeSince — от зачисления (прежнее поведение)', () => {
    expect(restore('active').inactiveDays(T0 + 4 * DAY)).toBe(4);
  });

  it('activeSince без шагов — отсчёт от activeSince, а не от enrolledAt', () => {
    const ar = restore('active', { activeSince: T0 + 10 * DAY });
    expect(ar.inactiveDays(T0 + 13 * DAY)).toBe(3);
  });
});

describe('StudentAr — занятие и бездействие', () => {
  it('lastActivityAt — максимум по шагам и lastActionAt занятий, в том числе закрытых', () => {
    const ar = restore('active', {
      steps: [completed(STEP_1, T0, T0 + DAY)],
      studySessions: [
        closedSession(T0, T0 + 2 * DAY, 'self', { lastActionAt: T0 + 2 * DAY }),
      ],
    });
    expect(ar.lastActivityAt()).toBe(T0 + 2 * DAY);
  });

  it('шаги новее занятия — активность по шагу', () => {
    const ar = restore('active', {
      steps: [completed(STEP_1, T0, T0 + 3 * DAY)],
      studySessions: [openSession(T0, { lastActionAt: T0 + DAY })],
    });
    expect(ar.lastActivityAt()).toBe(T0 + 3 * DAY);
  });

  it('есть только занятие — его lastActionAt; нет ни шагов, ни занятий — undefined', () => {
    expect(
      restore('active', {
        studySessions: [openSession(T0, { lastActionAt: min(5) })],
      }).lastActivityAt(),
    ).toBe(min(5));
    expect(restore('active').lastActivityAt()).toBeUndefined();
  });

  it('lastActionAt сдвигает inactiveDays и снимает нужду в уведомлении о бездействии', () => {
    const steps = [completed(STEP_1, T0, T0)];
    const now = T0 + 6 * DAY;
    const quiet = restore('active', { steps });
    const busy = restore('active', {
      steps,
      studySessions: [openSession(T0, { lastActionAt: T0 + 4 * DAY })],
    });

    expect(quiet.inactiveDays(now)).toBe(6);
    expect(quiet.needsInactivityNotice(now, LEARNING)).toBe(true);
    expect(busy.inactiveDays(now)).toBe(2);
    expect(busy.needsInactivityNotice(now, LEARNING)).toBe(false);
  });

  const notices = [{ kind: 'inactivity_warn_student' as const, sentAt: T0 }];
  const cases: [string, Partial<StudentState>, (ar: StudentAr) => AnyResult][] =
    [
      ['startSession', { studySessions: [] }, (ar) => ar.startSession(T1)],
      [
        'continueSession',
        { studySessions: [openSession(T0)] },
        (ar) => ar.continueSession(T1),
      ],
      [
        'returnSession',
        { studySessions: [autoClosed()] },
        (ar) => ar.returnSession(CLOSE_AT),
      ],
      [
        'completeStep',
        { studySessions: [openSession(T0)], steps: [issued(STEP_1, T0)] },
        (ar) => ar.completeStep(STEP_1, STEP_2, T1),
      ],
    ];
  const resumed = StudentEvents.studyResumed.make({
    studentId: STUDENT,
    userId: USER,
    streamId: STREAM,
  });
  const names = (ar: StudentAr) => ar.pullEvents().map((e) => e.name);

  it.each(cases)(
    'Д-9: %s при отметке студента — notices пусты, studyResumed',
    (_, extra, call) => {
      const ar = restore('active', { ...extra, notices });

      expectOk(call(ar));

      expect(ar.snapshot().notices ?? []).toEqual([]);
      expect(ar.pullEvents()).toContainEqual(resumed);
    },
  );

  it.each(cases)(
    'Д-8 (Ф5): %s при предупреждении о записи — поле снято, studyResumed',
    (_, extra, call) => {
      const ar = restore('active', {
        ...extra,
        lapseWarnings: { studentAt: T0 },
      });

      expectOk(call(ar));

      expect(ar.snapshot().lapseWarnings).toBeUndefined();
      expect(ar.pullEvents()).toContainEqual(resumed);
    },
  );

  it.each(cases)(
    'Д-9: %s при «Напомнить позже» без отметок — решение снято, studyResumed',
    (_, extra, call) => {
      const ar = restore('active', { ...extra, mentorKeep: { at: T0 } });

      expectOk(call(ar));

      expect(ar.snapshot().mentorKeep).toBeUndefined();
      expect(ar.pullEvents()).toContainEqual(resumed);
    },
  );

  it.each(cases)(
    'Д-9: %s при пустой цепочке — без studyResumed',
    (_, extra, call) => {
      const ar = restore('active', extra);

      expectOk(call(ar));

      expect(names(ar)).not.toContain(StudentEvents.studyResumed.name);
    },
  );

  it('Д-9: completeStep уже завершённого шага — без изменений и событий', () => {
    const extra = {
      studySessions: [openSession(T0)],
      steps: [completed(STEP_1, T0, T0)],
      notices,
      mentorKeep: { at: T0 },
    };
    const ar = restore('active', extra);

    expect(expectOk(ar.completeStep(STEP_1, STEP_2, T1))).toBe(
      'already_completed',
    );

    expect(ar.snapshot()).toEqual(stored('active', extra));
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.creditStep — занятие', () => {
  it('открытое занятие и lastActivityAt не меняет', () => {
    const studySessions = [openSession(T0, { remindersSent: 1 })];
    const ar = restore('active', {
      steps: [completed(STEP_1, T0, T0)],
      studySessions,
    });
    const before = ar.lastActivityAt();

    expectOk(ar.creditStep(STEP_2, SYNC_AT));

    expect(sessionsOf(ar)).toEqual(studySessions);
    expect(ar.lastActivityAt()).toBe(before);
  });
});

// ── Время шага и число занятий ──
// Время шага по сценариям считает потребитель — `StudentProgressDqs`
// (student-progress.dqs.test.ts); здесь — границы и отказы самого вопроса.

/** Отметки шагов — через сутки после зачисления (`T0`), `enrolledAt` не мешает. */
const B = T0 + DAY;
const mins = (n: number) => n * MINUTE;
/** Зачтённый синхронизацией шаг `n`: выдача и зачёт — в момент `at`. */
const credit = (n: number, at: number) => credited(testUuid(n), at, at);

describe('StudentAr.studyTimeOf', () => {
  const STEP = testUuid(1);
  const stepWith = (issuedAt: number, at: number) =>
    completed(STEP, issuedAt, at);
  const timeOf = (
    steps: StudentState['steps'],
    ...studySessions: StudySession[]
  ) => restore('active', { steps, studySessions }).studyTimeOf(STEP);

  it('шаг внутри занятия — completedAt − issuedAt в миллисекундах', () => {
    const lesson = closedSession(B - mins(1), B + mins(30), 'self');
    expect(timeOf([stepWith(B, B + mins(7))], lesson)).toBe(mins(7));
  });

  it('границы занятия включительно: completedAt на начале — 0, на конце — время, за концом — undefined', () => {
    const lesson = closedSession(B, B + mins(10), 'self');
    expect(timeOf([stepWith(B - mins(5), B)], lesson)).toBe(0);
    expect(timeOf([stepWith(B, B + mins(10))], lesson)).toBe(mins(10));
    expect(timeOf([stepWith(B, B + mins(10) + 1)], lesson)).toBeUndefined();
  });

  it('шаг выдан до начала занятия — считается только часть внутри занятия', () => {
    // Шаг B…B+10, занятие с B+6: внутри 4 минуты
    const lesson = closedSession(B + mins(6), B + mins(30), 'self');
    expect(timeOf([stepWith(B, B + mins(10))], lesson)).toBe(mins(4));
  });

  it('шаг через два занятия — сумма частей, перерыв между ними не в счёте', () => {
    // Шаг B…B+12ч: 30 минут вечером и 60 утром; перерыв 630 минут не входит
    const evening = closedSession(B, B + mins(30), 'self');
    const morning = closedSession(
      B + 11 * 60 * mins(1),
      B + 12 * 60 * mins(1) + mins(5),
      'self',
    );
    expect(timeOf([stepWith(B, B + 12 * 60 * mins(1))], evening, morning)).toBe(
      mins(90),
    );
  });

  it('открытое занятие кончается на lastActionAt: шаг после него не учитывается', () => {
    const live = openSession(B, { lastActionAt: B + mins(20) });
    expect(timeOf([stepWith(B, B + mins(20))], live)).toBe(mins(20));
    expect(
      timeOf([stepWith(B + mins(20), B + mins(25))], live),
    ).toBeUndefined();
  });

  it('шаг завершён раньше выдачи — undefined, а не ноль', () => {
    const lesson = closedSession(B, B + mins(30), 'self');
    expect(timeOf([stepWith(B + mins(5), B)], lesson)).toBeUndefined();
  });

  it('шага нет в записи или он только выдан — undefined', () => {
    const lesson = closedSession(B - mins(1), B + mins(30), 'self');
    expect(timeOf([], lesson)).toBeUndefined();
    expect(timeOf([issued(STEP, B)], lesson)).toBeUndefined();
  });

  it('зачтённый синхронизацией шаг внутри занятия — undefined', () => {
    const lesson = closedSession(B - mins(1), B + mins(30), 'self');
    expect(timeOf([credit(1, B)], lesson)).toBeUndefined();
  });
});

describe('StudentAr.isPausedWithin', () => {
  const paused = (from: number, to: number, extra: Partial<StudyPause> = {}) =>
    restore('active', {
      pauses: [{ takenAt: B, until: B + 3 * DAY, extensions: 0, ...extra }],
    }).isPausedWithin(from, to);

  it('пауза задела отрезок — и когда уже закрыта; встык — нет', () => {
    const ended = { at: B + 3 * DAY, by: 'term' } as const;

    expect(paused(B + 2 * DAY, B + 9 * DAY)).toBe(true);
    expect(paused(B + 2 * DAY, B + 9 * DAY, { ended })).toBe(true);
    expect(paused(B + 3 * DAY, B + 9 * DAY)).toBe(false);
    expect(paused(B - DAY, B)).toBe(false);
  });

  it('взятая снова после занятия — с первого взятия, а не с повторного', () => {
    expect(paused(B, B + DAY, { resumedAt: B + 2 * DAY })).toBe(true);
  });

  it('пауз не было — нет', () => {
    expect(restore('active', {}).isPausedWithin(B, B + DAY)).toBe(false);
  });
});

describe('StudentAr.studyTimeWithin', () => {
  const within = (from: number, to: number, ...studySessions: StudySession[]) =>
    restore('active', { studySessions }).studyTimeWithin(from, to);

  it('части занятий внутри отрезка складываются; конец отрезка вне занятий счёту не мешает', () => {
    // Занятия B…B+30 и B+60…B+90, отрезок B+10…B+100: 20 + 30 минут
    const first = closedSession(B, B + mins(30), 'self');
    const second = closedSession(B + mins(60), B + mins(90), 'timeout');

    expect(within(B + mins(10), B + mins(100), first, second)).toBe(mins(50));
  });

  it('занятие через границу делится между соседними отрезками без потерь', () => {
    const late = closedSession(B - mins(15), B + mins(25), 'self');

    expect(within(B - DAY, B, late)).toBe(mins(15));
    expect(within(B, B + DAY, late)).toBe(mins(25));
  });

  it('открытое занятие — до последнего действия; вне отрезка и без занятий — 0', () => {
    const live = openSession(B, { lastActionAt: B + mins(20) });

    expect(within(B, B + DAY, live)).toBe(mins(20));
    expect(within(B + mins(20), B + DAY, live)).toBe(0);
    expect(within(B, B + DAY)).toBe(0);
  });
});

describe('StudentAr.sessionStats', () => {
  const stats = (...studySessions: StudySession[]) =>
    restore('active', { studySessions }).sessionStats();
  const closed = (
    closedBy: NonNullable<StudySession['closedBy']>,
    extra: Partial<StudySession> = {},
  ) => closedSession(B, B + mins(10), closedBy, extra);

  it.each([
    ['timeout', 1],
    ['self', 0],
    ['record_closed', 0],
    ['program_end', 0],
  ] as const)('закрыто «%s» — незакрытых %i из 1', (closedBy, unclosed) => {
    expect(stats(closed(closedBy))).toEqual({
      count: 1,
      closed: 1,
      unclosed,
    });
  });

  it('возвращённое и закрытое вручную — незакрытое: пропустило оба напоминания', () => {
    expect(stats(closed('self', { returned: true }))).toEqual({
      count: 1,
      closed: 1,
      unclosed: 1,
    });
  });

  it('восстановленные — ни в незакрытых, ни в базе, но в числе занятий', () => {
    expect(stats(closed('reconstructed'), closed('self'))).toEqual({
      count: 2,
      closed: 1,
      unclosed: 0,
    });
    expect(
      stats(
        closed('reconstructed'),
        closed('reconstructed'),
        closed('timeout'),
      ),
    ).toEqual({ count: 3, closed: 1, unclosed: 1 });
    expect(stats(closed('reconstructed'))).toEqual({
      count: 1,
      closed: 0,
      unclosed: 0,
    });
  });

  it('идущее открытое — вне базы, но в числе занятий; возвращённое открытое — тоже', () => {
    expect(stats(openSession(B))).toEqual({ count: 1, closed: 0, unclosed: 0 });
    expect(stats(closed('timeout'), openSession(B + mins(20)))).toEqual({
      count: 2,
      closed: 1,
      unclosed: 1,
    });
    expect(stats(openSession(B, { returned: true }))).toEqual({
      count: 1,
      closed: 0,
      unclosed: 0,
    });
  });

  it('числа, а не доля: 1 из 3 и 2 из 3', () => {
    expect(stats(closed('timeout'), closed('self'), closed('self'))).toEqual({
      count: 3,
      closed: 3,
      unclosed: 1,
    });
    expect(stats(closed('timeout'), closed('timeout'), closed('self'))).toEqual(
      { count: 3, closed: 3, unclosed: 2 },
    );
  });
});

// ── Сводка человека: моменты учёбы, конец участия, исход «как есть» ──
// Подсчёт дней и недель по моментам — `StudyCalendar`, сборка строк — `UserStudyDqs`;
// здесь — три вопроса записи. Моменты в тестах не совпадают друг с другом: порядок
// и дубли `studyMoments` не предмет проверки.

describe('StudentAr.studyMoments — моменты учёбы', () => {
  const sorted = (moments: readonly number[]) =>
    [...moments].sort((a, b) => a - b);
  const momentsOf = (extra: Partial<StudentState>) =>
    sorted(restore('active', extra).studyMoments());

  it('завершённые шаги студента — момент на каждый completedAt', () => {
    expect(
      momentsOf({
        steps: [
          completed(STEP_1, B, B + mins(5)),
          completed(STEP_2, B, B + mins(9)),
        ],
      }),
    ).toEqual([B + mins(5), B + mins(9)]);
  });

  it('зачёт синхронизацией — не занятие: остаётся только работа студента', () => {
    expect(
      momentsOf({
        steps: [
          credited(STEP_1, B, B + mins(2)),
          completed(STEP_2, B, B + mins(9)),
        ],
      }),
    ).toEqual([B + mins(9)]);
  });

  it('выданный незавершённый шаг — не занятие («призрак» без работы)', () => {
    expect(momentsOf({ steps: [issued(STEP_1, B)] })).toEqual([]);
  });

  it('занятие даёт startedAt и lastActionAt', () => {
    expect(
      momentsOf({
        studySessions: [
          closedSession(B, B + mins(30), 'self', {
            lastActionAt: B + mins(25),
          }),
        ],
      }),
    ).toEqual([B, B + mins(25)]);
  });

  it('открытое занятие тоже даёт моменты', () => {
    expect(
      momentsOf({
        studySessions: [openSession(B, { lastActionAt: B + mins(12) })],
      }),
    ).toEqual([B, B + mins(12)]);
  });

  it('восстановленное занятие: только lastActionAt — начало оценено, а не измерено', () => {
    expect(
      momentsOf({
        studySessions: [
          closedSession(B, B + mins(10), 'reconstructed', {
            lastActionAt: B + mins(10),
          }),
        ],
      }),
    ).toEqual([B + mins(10)]);
  });

  it('шаги и несколько занятий складываются в одно множество моментов', () => {
    expect(
      momentsOf({
        steps: [completed(STEP_1, B, B + mins(5))],
        studySessions: [
          closedSession(B, B + mins(30), 'self', {
            lastActionAt: B + mins(20),
          }),
          closedSession(B + DAY, B + DAY + mins(40), 'self', {
            lastActionAt: B + DAY + mins(35),
          }),
        ],
      }),
    ).toEqual([B, B + mins(5), B + mins(20), B + DAY, B + DAY + mins(35)]);
  });

  it('нет шагов и занятий — пусто', () => {
    expect(restore('active').studyMoments()).toEqual([]);
  });

  it('lastActivityAt правилом не затронут: выдача шага остаётся активностью', () => {
    const ar = restore('active', { steps: [issued(STEP_1, B)] });

    expect(ar.lastActivityAt()).toBe(B);
    expect(ar.studyMoments()).toEqual([]);
  });

  it('lastStudyAt — последний из моментов учёбы; выдача шага занятием не считается', () => {
    expect(
      restore('active', { steps: [issued(STEP_1, B)] }).lastStudyAt(),
    ).toBeUndefined();
    expect(
      restore('active', {
        steps: [completed(STEP_1, B, B + mins(5)), issued(STEP_2, B + DAY)],
        studySessions: [
          closedSession(B, B + mins(30), 'self', {
            lastActionAt: B + mins(20),
          }),
        ],
      }).lastStudyAt(),
    ).toBe(B + mins(20));
  });
});

describe('StudentAr.endedAt — конец участия', () => {
  const UPDATED = T0 + 3 * DAY;
  const COMPLETED = T0 + 2 * DAY;

  it('завершённая запись — момент выпуска (graduatedAt): completedAt, а не updatedAt', () => {
    const ar = restore('advanced', {
      completedAt: COMPLETED,
      updatedAt: UPDATED,
    });

    expect(ar.endedAt()).toBe(COMPLETED);
  });

  it('ушедший — updatedAt (дата ухода не хранится, приблизительная)', () => {
    const ar = restore('abandoned', {
      abandonDetails: { who: 'self', cause: 'voluntary' },
      updatedAt: UPDATED,
    });

    expect(ar.endedAt()).toBe(UPDATED);
  });

  it.each(['enrolled', 'active', 'requested', 'declined'] as const)(
    '%s — конца нет',
    (status) => {
      expect(restore(status, { updatedAt: UPDATED }).endedAt()).toBeUndefined();
    },
  );
});

// Т3 Ф6 Д-1: момент «программа пройдена» — поздняя отметка шага записи;
// зачтённый синхронизацией шаг — тоже (он и сделал программу пройденной).
describe('StudentAr.programDoneAt — момент «программа пройдена»', () => {
  it('поздний completedAt шагов, а не последний по порядку', () => {
    const ar = restore('active', {
      steps: [
        completed(STEP_1, T0, T0 + 10),
        completed(STEP_2, T0, T0 + 30),
        completed(STEP_3, T0, T0 + 20),
      ],
    });

    expect(ar.programDoneAt()).toBe(T0 + 30);
  });

  it('зачтённый синхронизацией шаг с поздней отметкой — его момент', () => {
    const ar = restore('active', {
      steps: [completed(STEP_1, T0, T0 + 10), credited(STEP_2, T0, T0 + 50)],
    });

    expect(ar.programDoneAt()).toBe(T0 + 50);
  });

  it('шагов с отметкой нет — undefined', () => {
    expect(
      restore('active', { steps: [issued(STEP_1, T0)] }).programDoneAt(),
    ).toBeUndefined();
    expect(restore('enrolled').programDoneAt()).toBeUndefined();
  });
});

// Ф5: срок без занятий — цепочка «предупреждение студенту → через 2 дня ментору
// → ещё через 2 запись «перестал учиться»». Отсчёт — `idleSince()`, шаги — от
// фактических предупреждений; правило одно — у Ar, обход только спрашивает.
describe('StudentAr — срок без занятий: цепочка и запись', () => {
  const at = (days: number, extraMs = 0) => T0 + days * DAY + extraMs;
  const HOUR = 60 * MINUTE;
  const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
  /** Отметки студента и ментора уже стоят: обход говорит только о сроке. */
  const notices = [
    { kind: 'inactivity_warn_student' as const, sentAt: at(5) },
    { kind: 'inactivity_warn_mentor' as const, sentAt: at(7) },
  ];
  /** Учится с `T0`, шагов и занятий нет: `idleSince()` = `T0`. */
  const idle = (extra: Partial<StudentState> = {}) =>
    restore('active', { activeSince: T0, notices, ...extra });
  const term = (idleTermDays: number): InactivityFacts => ({
    ...LEARNING,
    idleTermDays,
  });
  const pull = (ar: StudentAr) =>
    ar.pullEvents().map((e): [string, unknown] => [e.name, e.payload]);
  const sweep = (ar: StudentAr, when: number, facts = LEARNING) => {
    expectOk(ar.noticeInactivity(when, facts, ORAL));
    return pull(ar);
  };

  it('Д-4: 29 — ничего; 30 — студенту; 31 — ничего; 32 — ментору; 33 — рано; 34 — запись платформы', () => {
    const ar = idle();

    expect(ar.needsInactivityNotice(at(29), LEARNING)).toBe(false);
    expect(sweep(ar, at(29))).toEqual([]);
    expect(sweep(ar, at(30))).toEqual([
      [StudentEvents.lapseWarning.name, { ...ids, days: 30 }],
    ]);
    expect(ar.snapshot().lapseWarnings).toEqual({ studentAt: at(30) });
    expect(ar.needsInactivityNotice(at(31), LEARNING)).toBe(false);
    expect(sweep(ar, at(31))).toEqual([]);
    expect(sweep(ar, at(32))).toEqual([
      [StudentEvents.lapseReported.name, { ...ids, days: 32 }],
    ]);
    expect(ar.snapshot().lapseWarnings).toEqual({
      studentAt: at(30),
      mentorAt: at(32),
    });
    expect(ar.lapseDue(at(33), LEARNING)).toBe(false);
    expect(ar.lapseDue(at(34), LEARNING)).toBe(true);

    expectOk(ar.recordLapse(at(34), LEARNING));

    expect(ar.snapshot().status).toBe('abandoned');
    expect(ar.snapshot().abandonDetails).toEqual({
      who: 'platform',
      cause: 'inactivity',
    });
    expect(pull(ar)).toEqual([
      [
        StudentEvents.abandoned.name,
        { ...ids, who: 'platform', cause: 'inactivity' },
      ],
    ]);
  });

  it('Д-4: запись закрывает открытое занятие (таймер давно истёк — по таймеру)', () => {
    const ar = restore('active', {
      notices,
      studySessions: [openSession(T0)],
      lapseWarnings: { studentAt: at(30), mentorAt: at(32) },
    });

    expectOk(ar.recordLapse(at(34), LEARNING));

    expect(sessionsOf(ar)).toMatchObject([
      { startedAt: T0, closedBy: 'timeout' },
    ]);
  });

  it('Д-5: срок уменьшили на 40-м дне до 10 — предупреждение сразу, ментор не раньше +2 д, запись не раньше +4 д', () => {
    const ar = idle();
    const facts = term(10);

    expect(sweep(ar, at(40), facts)).toEqual([
      [StudentEvents.lapseWarning.name, { ...ids, days: 40 }],
    ]);
    expect(sweep(ar, at(41, 23 * HOUR), facts)).toEqual([]);
    expect(sweep(ar, at(42), facts)).toEqual([
      [StudentEvents.lapseReported.name, { ...ids, days: 42 }],
    ]);
    expect(ar.lapseDue(at(43, 23 * HOUR), facts)).toBe(false);
    expect(ar.lapseDue(at(44), facts)).toBe(true);
  });

  it('Д-6: срок увеличили до 40 на 33-м дне — обход снимает предупреждения тихо, записи нет; на 40-м — новое предупреждение', () => {
    const ar = idle({ lapseWarnings: { studentAt: at(30), mentorAt: at(32) } });
    const facts = term(40);

    expect(ar.needsInactivityNotice(at(33), facts)).toBe(true);
    expect(sweep(ar, at(33), facts)).toEqual([]);
    expect(ar.snapshot().lapseWarnings).toBeUndefined();
    expect(ar.lapseDue(at(33), facts)).toBe(false);
    expectErr(ar.recordLapse(at(33), facts), 'STUDENT_LAPSE_NOT_DUE');
    expect(sweep(ar, at(40), facts)).toEqual([
      [StudentEvents.lapseWarning.name, { ...ids, days: 40 }],
    ]);
  });

  it('Д-6: предупреждения действительны, пока простой не меньше срока — граница на сроке', () => {
    const warned = { lapseWarnings: { studentAt: at(30), mentorAt: at(32) } };

    expect(idle(warned).lapseDue(at(34), term(34))).toBe(true);
    expect(idle(warned).lapseDue(at(34), term(35))).toBe(false);
  });

  it('Д-7: срок увеличили до 33 на 33-м дне — цепочка идёт, запись на 34-м', () => {
    const ar = idle({ lapseWarnings: { studentAt: at(30), mentorAt: at(32) } });
    const facts = term(33);

    expect(ar.needsInactivityNotice(at(33), facts)).toBe(false);
    expect(ar.lapseDue(at(34), facts)).toBe(true);
  });

  it('Д-9: «Напомнить позже» со сроком и без — поле не трогает, цепочка 30/32/34 как без решения', () => {
    for (const days of [32, undefined]) {
      const ar = idle();
      expectOk(ar.keep(days, LEARNING, ORAL, at(8)));
      pull(ar);

      expect(sweep(ar, at(30)).map(([name]) => name)).toEqual([
        StudentEvents.lapseWarning.name,
      ]);
      expect(sweep(ar, at(32)).map(([name]) => name)).toEqual([
        StudentEvents.lapseReported.name,
      ]);
      expect(ar.lapseDue(at(34), LEARNING)).toBe(true);
    }
  });

  it('Д-9: keep предупреждения о записи не снимает', () => {
    const lapseWarnings = { studentAt: at(30) };
    const ar = idle({ lapseWarnings });

    expectOk(ar.keep(undefined, LEARNING, ORAL, at(31)));

    expect(ar.snapshot().lapseWarnings).toEqual(lapseWarnings);
  });

  const warned = { lapseWarnings: { studentAt: at(30), mentorAt: at(32) } };
  it.each<[string, StudentState['status'], InactivityFacts]>([
    ['ждёт итога', 'active', { ...LEARNING, awaitsOutcome: true }],
    ['поток не идёт', 'active', { ...LEARNING, streamRunning: false }],
    ['зачисленный', 'enrolled', LEARNING],
    ['ушёл', 'abandoned', LEARNING],
  ])(
    'Д-10: простой не идёт — %s: ни предупреждений, ни записи (LAPSE_NOT_DUE), без изменений',
    (_, status, facts) => {
      const plain = restore(status, { activeSince: T0, notices });
      expect(plain.needsInactivityNotice(at(40), facts)).toBe(false);
      expectOk(plain.noticeInactivity(at(40), facts, ORAL));
      expect(pull(plain)).toEqual([]);
      expect(plain.lapseOutlook(at(40), facts)).toBeUndefined();

      const ar = restore(status, { activeSince: T0, notices, ...warned });
      expect(ar.lapseDue(at(40), facts)).toBe(false);
      expectErr(ar.recordLapse(at(40), facts), 'STUDENT_LAPSE_NOT_DUE');
      expect(ar.snapshot()).toEqual(
        stored(status, { activeSince: T0, notices, ...warned }),
      );
      expect(pull(ar)).toEqual([]);
    },
  );

  it('Д-11: нет момента начала (прежняя запись без шагов, занятий и activeSince) — отметки студента и ментора есть, цепочки нет', () => {
    const ar = restore('active');

    expect(sweep(ar, at(40)).map(([name]) => name)).toEqual([
      StudentEvents.inactivityWarning.name,
      StudentEvents.inactivityReported.name,
    ]);
    expect(ar.snapshot().lapseWarnings).toBeUndefined();
    expect(ar.lapseOutlook(at(40), LEARNING)).toBeUndefined();
    expect(ar.idleState(at(40), LEARNING).lapse).toBeUndefined();
  });

  it.each([
    ['без предупреждения ментору', { studentAt: at(30) }, at(40)],
    [
      'через 1 д 23 ч после предупреждения ментору',
      { studentAt: at(30), mentorAt: at(32) },
      at(33, 23 * HOUR),
    ],
  ])(
    'Д-12: %s — STUDENT_LAPSE_NOT_DUE, запись не меняется, событий нет',
    (_, lapseWarnings, when) => {
      const ar = idle({ lapseWarnings });

      expectErr(ar.recordLapse(when, LEARNING), 'STUDENT_LAPSE_NOT_DUE');

      expect(ar.snapshot()).toEqual(
        stored('active', { activeSince: T0, notices, lapseWarnings }),
      );
      expect(ar.pullEvents()).toEqual([]);
    },
  );

  // красный: мутация `quiet: due.lapse === 'mentor' || due.lapse === '<шаг строки>'` в `StudentAr.noticeInactivity` (`student.ar.ts:1296`)
  it.each<[string, Partial<StudentState>, number, InactivityFacts, string[]]>([
    [
      'предупреждение студенту о записи',
      {},
      30,
      LEARNING,
      [StudentEvents.lapseWarning.name],
    ],
    [
      'тихий сброс предупреждений (срок увеличили)',
      { lapseWarnings: { studentAt: at(30), mentorAt: at(32) } },
      33,
      term(40),
      [],
    ],
  ])(
    'ментору снова в срок «Напомнить позже» в один обход с шагом «%s» — задача ментору не тихое: ментора о записи этот обход не предупреждал',
    (_, extra, day, facts, after) => {
      const ar = idle({
        mentorKeep: { at: at(day - 2), until: at(day) },
        ...extra,
      });

      const events = sweep(ar, at(day), facts);

      expect(events[0]).toEqual([
        StudentEvents.inactivityReported.name,
        { ...ids, days: day, quiet: false },
      ]);
      expect(events.slice(1).map(([name]) => name)).toEqual(after);
    },
  );

  it('Д-4: предупреждение — до минуты, как отметки', () => {
    const ar = idle();

    sweep(ar, at(30, 37_000));

    expect(ar.snapshot().lapseWarnings).toEqual({ studentAt: at(30) });
  });
});

// Ф5, Д-14: прогноз дат для карточки ментора — моменты обхода (04:00 UTC), а
// не «день, когда простой дошёл до срока».
describe('StudentAr.lapseOutlook — прогноз предупреждения и записи', () => {
  const DEC_5 = Date.UTC(2026, 11, 5);
  const H = 60 * MINUTE;
  const since = (ms: number) =>
    restore('active', { activeSince: ms, enrolledAt: ms, createdAt: ms });
  const NOW = DEC_5 + 12 * H;

  it('idleSince 5 дек. 01:00 — до часа обхода, срок 30 — предупреждение 4 янв. 04:00, запись 8 янв. 04:00', () => {
    expect(since(DEC_5 + H).lapseOutlook(NOW, LEARNING)).toEqual({
      warnAt: Date.UTC(2027, 0, 4, 4),
      warned: false,
      mentorAt: Date.UTC(2027, 0, 6, 4),
      recordAt: Date.UTC(2027, 0, 8, 4),
    });
  });

  it('idleSince 5 дек. 05:00 — после часа обхода: предупреждение 5 янв. 04:00', () => {
    expect(since(DEC_5 + 5 * H).lapseOutlook(NOW, LEARNING)?.warnAt).toBe(
      Date.UTC(2027, 0, 5, 4),
    );
  });

  it('idleSince ровно в 04:00 — обход того же часа через срок', () => {
    expect(since(DEC_5 + 4 * H).lapseOutlook(NOW, LEARNING)?.warnAt).toBe(
      Date.UTC(2027, 0, 4, 4),
    );
  });

  it('после предупреждения — дата предупреждения, warned; ментору — ближайший обход через 2 д, запись — от предупреждения +4 д по обходу', () => {
    const studentAt = Date.UTC(2027, 0, 4, 4, 5);
    const ar = StudentAr.restore(
      stored('active', {
        activeSince: DEC_5 + H,
        lapseWarnings: { studentAt },
      }),
    );

    expect(ar.lapseOutlook(Date.UTC(2027, 0, 5), LEARNING)).toEqual({
      warnAt: studentAt,
      warned: true,
      mentorAt: Date.UTC(2027, 0, 7, 4),
      recordAt: Date.UTC(2027, 0, 9, 4),
    });
  });

  it('после предупреждения ментору — сообщение ментору = его отметка, запись = ближайший обход через 2 д после него', () => {
    const ar = StudentAr.restore(
      stored('active', {
        activeSince: DEC_5 + H,
        lapseWarnings: {
          studentAt: Date.UTC(2027, 0, 4, 4),
          mentorAt: Date.UTC(2027, 0, 7, 4),
        },
      }),
    );

    expect(ar.lapseOutlook(Date.UTC(2027, 0, 8), LEARNING)).toMatchObject({
      mentorAt: Date.UTC(2027, 0, 7, 4),
      recordAt: Date.UTC(2027, 0, 9, 4),
    });
  });

  it('день 40 при сроке 10 без предупреждения — предупреждение на ближайшем обходе после «сейчас»', () => {
    const now = DEC_5 + 40 * DAY + 2 * H;

    expect(
      since(DEC_5 + H).lapseOutlook(now, {
        ...LEARNING,
        idleTermDays: 10,
      }),
    ).toEqual({
      warnAt: Date.UTC(2027, 0, 14, 4),
      warned: false,
      mentorAt: Date.UTC(2027, 0, 16, 4),
      recordAt: Date.UTC(2027, 0, 18, 4),
    });
  });

  it('предупреждение недействительно (срок увеличили) — прогноз по новому сроку, warned: false', () => {
    const ar = StudentAr.restore(
      stored('active', {
        activeSince: DEC_5 + H,
        lapseWarnings: { studentAt: Date.UTC(2027, 0, 4, 4) },
      }),
    );

    expect(
      ar.lapseOutlook(Date.UTC(2027, 0, 5), { ...LEARNING, idleTermDays: 40 }),
    ).toEqual({
      warnAt: Date.UTC(2027, 0, 14, 4),
      warned: false,
      mentorAt: Date.UTC(2027, 0, 16, 4),
      recordAt: Date.UTC(2027, 0, 18, 4),
    });
  });

  it('прогноз — часть idleState', () => {
    const ar = since(DEC_5 + 10 * H);

    expect(ar.idleState(NOW, LEARNING).lapse).toEqual(
      ar.lapseOutlook(NOW, LEARNING),
    );
  });
});

// Ревью Ф2, V3 (принято координатором): обход в 09:00 школы, а не в полночь.
// Порог, пересечённый ночью (00:00–09:00 школы), обход того же утра уже
// видит: задача «Учёба стоит» и «📅» — на день раньше, чем при обходе в
// полночь (ближе к настоящим суткам простоя). Днём — дни прежние.
describe('StudentAr — ночная активность и обход в 09:00 (V3)', () => {
  const NIGHT = Date.UTC(2026, 11, 10, 0); // 10 дек. 05:00 по школе
  const sweepOn = (day: number) => Date.UTC(2026, 11, day, 4);
  const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
  const night = () =>
    restore('active', {
      activeSince: NIGHT,
      enrolledAt: NIGHT,
      createdAt: NIGHT,
    });
  const swept = (ar: StudentAr, at: number) => {
    if (!ar.needsInactivityNotice(at, LEARNING)) return [];
    expectOk(ar.noticeInactivity(at, LEARNING, ORAL));
    return ar.pullEvents().map((e): [string, unknown] => [e.name, e.payload]);
  };

  it('«Учёба стоит» — 13 дек. 09:00 (при обходе в полночь было бы 14 дек.)', () => {
    const ar = night();

    expect(swept(ar, sweepOn(12))).toEqual([]);
    expect(swept(ar, sweepOn(13))).toEqual([
      [StudentEvents.inactivityWarning.name, { ...ids, days: 3 }],
    ]);
  });

  it('«📅» — предупреждение 9 янв. 09:00 школы (при обходе в полночь — 10 янв.)', () => {
    expect(night().lapseOutlook(sweepOn(13), LEARNING)?.warnAt).toBe(
      Date.UTC(2027, 0, 9, 4),
    );
  });
});
