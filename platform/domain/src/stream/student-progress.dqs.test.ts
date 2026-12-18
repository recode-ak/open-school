import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from './school-day';
import { StudentAr } from './student/student.ar';
import { closedSession, stored } from './student/student.fixture';
import type { StudentState, StudySession } from './student/student.state';
import { StudentProgressDqs } from './student-progress.dqs';

// Перенос расчётов `StreamDs` (stream-ds.test.ts): computeProgress,
// buildNavigationTree, buildLessonSteps, computeProjectLevelProgress,
// computeStreamProjectProgress, getStepLessonProgress, computeStepTimeBands,
// medianStepMinutes, computeStudentCard, stepPosition.
// Вход — студент (`StudentAr`) и снимок контента; даты — числа UTC.

const P1 = '55555555-5555-4555-8555-555555555555';
const P2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const L11 = '66666666-6666-4666-8666-666666666666';
const L12 = '99999999-9999-4999-8999-999999999999';
const L21 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const A = '77777777-7777-4777-8777-777777777777';
const B = '88888888-8888-4888-8888-888888888888';
const C = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const D = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const UNKNOWN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

// П1: У1.1 [A, B], У1.2 [C]; П2: У2.1 [D]
const snapshot = [
  {
    projectId: P1,
    projectTitle: 'П1',
    lessons: [
      { lessonId: L11, lessonTitle: 'У1.1', stepIds: [A, B] },
      { lessonId: L12, lessonTitle: 'У1.2', stepIds: [C] },
    ],
  },
  {
    projectId: P2,
    projectTitle: 'П2',
    lessons: [{ lessonId: L21, lessonTitle: 'У2.1', stepIds: [D] }],
  },
];

type Snapshot = typeof snapshot;

const MIN = 60_000;
const T = Date.UTC(2026, 7, 1, 10);
type Step = StudentState['steps'][number];
/** Шаг, выданный в `issuedAt` (по умолчанию `T`) и завершённый через `minutes`. */
const done = (stepId: string, minutes = 1, issuedAt = T): Step => ({
  stepId,
  status: 'completed',
  issuedAt,
  completedAt: issuedAt + minutes * MIN,
});
const open = (stepId: string): Step => ({
  stepId,
  status: 'issued',
  issuedAt: T,
});
const studentOf = (steps: Step[], extra: Partial<StudentState> = {}) =>
  StudentAr.restore(
    stored('active', {
      steps,
      currentStepId: steps.at(-1)?.stepId ?? A,
      ...extra,
    }),
  );

/** Занятие студента, закрытое им самим: от `from` до `to` минут после `T`. */
const lesson = (
  from: number,
  to: number,
  extra: Parameters<typeof closedSession>[3] = {},
) => closedSession(T + from * MIN, T + to * MIN, 'self', extra);
/** Занятие на сутки: накрывает любой шаг тестов, где время — не предмет проверки. */
const WHOLE = lesson(-10, 24 * 60);
/** Студент с занятиями `sessions`: время шага считается только в них. */
const timed = (steps: Step[], ...sessions: StudySession[]) =>
  studentOf(steps, { studySessions: sessions });

/** DQS над снимком (по умолчанию — полный `snapshot`) и студентом. */
const dqs = (student: StudentAr, snap: Snapshot = snapshot) =>
  new StudentProgressDqs(snap, student);
/** День школы карточки: зона UTC+5. */
const SCHOOL = new SchoolDay(LocalZone.of('Asia/Oral'));

describe('StudentProgressDqs.computeProgress', () => {
  it('3/4 — многопроектный', () => {
    expect(
      dqs(studentOf([done(A), done(B), done(C), open(D)])).computeProgress(),
    ).toEqual({ completed: 3, total: 4, percent: 75 });
  });

  it('частичный снимок: шаги чужих проектов не считаются', () => {
    const only = snapshot.slice(1);
    expect(dqs(studentOf([done(A), done(D)]), only).computeProgress()).toEqual({
      completed: 1,
      total: 1,
      percent: 100,
    });
  });

  it('пустой снимок — 0/0, 0%', () => {
    expect(dqs(studentOf([]), []).computeProgress()).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
    });
  });
});

describe('StudentProgressDqs.buildNavigationTree', () => {
  it('без активности все узлы locked', () => {
    const tree = dqs(studentOf([])).buildNavigationTree();
    expect(tree.projects.map((p) => p.status)).toEqual(['locked', 'locked']);
    expect(tree.projects[0]?.lessons[0]?.steps).toEqual([
      { stepId: A, status: 'locked', index: 1 },
      { stepId: B, status: 'locked', index: 2 },
    ]);
  });

  it('1/2 шагов: шаг completed, выданный current, урок и проект current', () => {
    const tree = dqs(studentOf([done(A), open(B)])).buildNavigationTree();
    const lesson = tree.projects[0]?.lessons[0];
    expect(lesson?.steps.map((s) => s.status)).toEqual([
      'completed',
      'current',
    ]);
    expect(lesson).toMatchObject({
      status: 'current',
      completedSteps: 1,
      totalSteps: 2,
    });
    expect(tree.projects[0]).toMatchObject({
      projectId: P1,
      title: 'П1',
      status: 'current',
      completedLessons: 1,
      totalLessons: 2,
    });
    expect(tree.projects[1]?.status).toBe('locked');

    const mixed = dqs(
      studentOf([done(A), open(B), done(C)]),
    ).buildNavigationTree();
    expect(mixed.projects[0]?.status).toBe('current');
  });

  it('всё пройдено — проекты completed', () => {
    const tree = dqs(
      studentOf([done(A), done(B), done(C), done(D)]),
    ).buildNavigationTree();
    expect(tree.projects.map((p) => p.status)).toEqual([
      'completed',
      'completed',
    ]);
  });
});

describe('StudentProgressDqs.buildLessonSteps', () => {
  it('шаги урока: completed + current, невыданный — locked, индексы 1-based, заголовки', () => {
    const view = dqs(studentOf([done(A), open(B)])).buildLessonSteps(L11);
    expect(view).toEqual({
      lessonTitle: 'У1.1',
      lessonIndex: 1,
      projectTitle: 'П1',
      projectIndex: 1,
      steps: [
        { stepId: A, status: 'completed', index: 1 },
        { stepId: B, status: 'current', index: 2 },
      ],
    });
    const locked = dqs(studentOf([done(A)])).buildLessonSteps(L11);
    expect(locked?.steps.map((s) => s.status)).toEqual(['completed', 'locked']);
  });

  it('урока нет — null', () => {
    expect(dqs(studentOf([])).buildLessonSteps(UNKNOWN)).toBeNull();
  });
});

describe('StudentProgressDqs.computeProjectLevelProgress', () => {
  it('0/2 — нет завершённых уроков', () => {
    expect(dqs(studentOf([done(A)])).computeProjectLevelProgress(0)).toEqual({
      completed: 0,
      total: 2,
      percent: 0,
    });
  });

  it('урок завершён, когда завершены все его шаги', () => {
    expect(
      dqs(studentOf([done(A), done(B)])).computeProjectLevelProgress(0),
    ).toEqual({ completed: 1, total: 2, percent: 50 });
  });

  it('индекса проекта нет — 0/0', () => {
    expect(dqs(studentOf([])).computeProjectLevelProgress(9)).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
    });
  });
});

describe('StudentProgressDqs.computeStreamProjectProgress', () => {
  it('0/2 (пока не пройдены все уроки проекта), 1/2, 2/2', () => {
    const f = (steps: Step[]) =>
      dqs(studentOf(steps)).computeStreamProjectProgress();
    expect(f([done(A), done(B)])).toEqual({
      completed: 0,
      total: 2,
      percent: 0,
    });
    expect(f([done(A), done(C)])).toEqual({
      completed: 0,
      total: 2,
      percent: 0,
    });
    expect(f([done(A), done(B), done(C)])).toEqual({
      completed: 1,
      total: 2,
      percent: 50,
    });
    expect(f([done(A), done(B), done(C), done(D)])).toEqual({
      completed: 2,
      total: 2,
      percent: 100,
    });
  });
});

describe('StudentProgressDqs.getStepLessonProgress', () => {
  it('считает завершённые шаги своего урока', () => {
    expect(dqs(studentOf([done(A), done(C)])).getStepLessonProgress(A)).toEqual(
      { completed: 1, total: 2, percent: 50 },
    );
  });

  it('урок ищется по шагу, а не по заголовку (одноимённые уроки)', () => {
    const twins = [
      {
        projectId: P1,
        projectTitle: 'П1',
        lessons: [{ lessonId: L11, lessonTitle: 'Урок', stepIds: [A] }],
      },
      {
        projectId: P2,
        projectTitle: 'П2',
        lessons: [{ lessonId: L21, lessonTitle: 'Урок', stepIds: [B, C] }],
      },
    ];
    expect(dqs(studentOf([done(B)]), twins).getStepLessonProgress(C)).toEqual({
      completed: 1,
      total: 2,
      percent: 50,
    });
  });

  it('неизвестный шаг — нулевой прогресс', () => {
    expect(dqs(studentOf([])).getStepLessonProgress(UNKNOWN)).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
    });
  });
});

describe('StudentProgressDqs.stepPosition', () => {
  it('индексы (1-based), заголовки и размер урока; неизвестный шаг — null', () => {
    expect(dqs(studentOf([])).stepPosition(C)).toEqual({
      projectIndex: 1,
      projectTitle: 'П1',
      lessonIndex: 2,
      lessonTitle: 'У1.2',
      stepIndex: 1,
      totalSteps: 1,
    });
    expect(dqs(studentOf([])).stepPosition(UNKNOWN)).toBeNull();
  });
});

/** Диапазоны времени на шаг с нулями: границы — минуты, верхняя не включительно. */
const NO_TIME = [
  { fromMinutes: 0, toMinutes: 1, count: 0 },
  { fromMinutes: 1, toMinutes: 5, count: 0 },
  { fromMinutes: 5, toMinutes: 15, count: 0 },
  { fromMinutes: 15, count: 0 },
];

/** Числа шагов по диапазонам — по порядку `NO_TIME`. */
const counts = (bands: readonly { count: number }[]) =>
  bands.map((band) => band.count);

/** Диапазоны и медиана по шагам, с занятиями `sessions`. */
const timing = (steps: Step[], ...sessions: StudySession[]) => {
  const progress = dqs(timed(steps, ...sessions));
  return {
    bands: progress.computeStepTimeBands(),
    median: progress.medianStepMinutes(),
  };
};

describe('StudentProgressDqs.currentStep — текущий шаг живой записи', () => {
  it('первый выданный и не завершённый шаг в порядке программы: адрес и урок', () => {
    expect(dqs(studentOf([done(A), done(B), open(C)])).currentStep()).toEqual({
      projectId: P1,
      lessonId: L12,
      stepId: C,
      lessonTitle: 'У1.2',
      lessonIndex: 2,
    });
  });

  it('программа пройдена, шагов нет, запись не живая — undefined', () => {
    expect(
      dqs(studentOf([done(A), done(B), done(C), done(D)])).currentStep(),
    ).toBeUndefined();
    expect(dqs(studentOf([])).currentStep()).toBeUndefined();
    expect(
      dqs(
        StudentAr.restore(stored('abandoned', { steps: [open(A)] })),
      ).currentStep(),
    ).toBeUndefined();
  });

  it('выданный шаг вне снимка — не текущий', () => {
    expect(dqs(studentOf([open(UNKNOWN)])).currentStep()).toBeUndefined();
  });
});

describe('StudentProgressDqs.computeStepTimeBands', () => {
  it('незавершённые шаги пропускаются: четыре диапазона с нулями', () => {
    expect(timing([open(A)], WHOLE).bands).toEqual(NO_TIME);
  });

  it('границы: <1 мин, 1–5, 5–15, ≥15 — нижняя включительно', () => {
    const at = (minutes: number) =>
      counts(timing([done(A, minutes)], WHOLE).bands);
    expect(at(0.5)).toEqual([1, 0, 0, 0]);
    expect(at(1)).toEqual([0, 1, 0, 0]);
    expect(at(5)).toEqual([0, 0, 1, 0]);
    expect(at(15)).toEqual([0, 0, 0, 1]);
  });

  it('шаг нулевой длины внутри занятия — в первом диапазоне, а не вне счёта', () => {
    expect(counts(timing([done(A, 0)], WHOLE).bands)).toEqual([1, 0, 0, 0]);
  });
});

describe('StudentProgressDqs.medianStepMinutes', () => {
  it('нет завершённых → null', () => {
    expect(timing([open(A)], WHOLE).median).toBeNull();
  });

  it('один шаг за 2 минуты → 2', () => {
    expect(timing([done(A, 2)], WHOLE).median).toBe(2);
  });
});

describe('StudentProgressDqs.computeStudentCard', () => {
  it('прогресс модуля и текущего проекта, урок, время, занятия, lag из аргумента', () => {
    const timeout = closedSession(T + 2000 * MIN, T + 2010 * MIN, 'timeout');
    const card = dqs(
      timed([done(A, 3), open(B)], WHOLE, timeout),
    ).computeStudentCard(T, SCHOOL, {
      lagLevel: 'lagging',
      lagReason: 'pace',
      hoursSinceLastActivity: 2,
      inactiveDays: 4,
      hasActivity: true,
    });
    expect(card.moduleProgress).toEqual({
      completed: 1,
      total: 4,
      percent: 25,
    });
    expect(card.currentProject).toEqual({
      title: 'П1',
      progress: { completed: 0, total: 2, percent: 0 },
    });
    expect(card.currentLesson).toEqual({ title: 'У1.1' });
    expect(card.medianTimeMinutes).toBe(3);
    expect(counts(card.stepTimeBands)).toEqual([0, 1, 0, 0]);
    expect(card.sessions).toEqual({ count: 2, closed: 2, unclosed: 1 });
    expect(card.lagLevel).toBe('lagging');
    expect(card.lagReason).toBe('pace');
    expect(card.hoursSinceLastActivity).toBe(2);
    expect(card.inactiveDays).toBe(4);
  });

  it('без lag-аргумента: on_track, 0 часов и 0 дней', () => {
    const card = dqs(studentOf([])).computeStudentCard(T, SCHOOL);
    expect(card.lagLevel).toBe('on_track');
    expect(card.hoursSinceLastActivity).toBe(0);
    expect(card.inactiveDays).toBe(0);
    expect(card.lagReason).toBeUndefined();
  });

  it('часы с последнего занятия — от at; шаг выдан, занятий не было — поля нет', () => {
    const at = T + 3 * 60 * MIN;
    expect(
      dqs(studentOf([open(A)])).computeStudentCard(at, SCHOOL)
        .hoursSinceLastStudy,
    ).toBeUndefined();
    expect(
      dqs(
        timed([open(A)], lesson(0, 30, { lastActionAt: T + 60 * MIN })),
      ).computeStudentCard(at, SCHOOL).hoursSinceLastStudy,
    ).toBe(2);
  });

  // Начало счёта дней без занятий (К-5а): рядом с «Последним занятием» строка
  // называет его, когда счёт идёт не от последнего занятия.
  it('счёт от последнего занятия: idleFrom — оно, idleFromStudy — false', () => {
    const card = dqs(studentOf([done(A)])).computeStudentCard(T, SCHOOL);
    expect(card.idleFrom).toBe(T + MIN);
    expect(card.idleFromStudy).toBe(false);
  });

  it('счёт от возврата в поток (activeSince позже занятия): idleFrom — он, idleFromStudy — true', () => {
    const since = T + 60 * MIN;
    const card = dqs(
      studentOf([done(A)], { activeSince: since }),
    ).computeStudentCard(since + 60 * MIN, SCHOOL);
    expect(card.idleFrom).toBe(since);
    expect(card.idleFromStudy).toBe(true);
  });

  it('пауза кончилась сроком в нынешнем простое — её последний день днём школы', () => {
    // по 3 августа включительно: конец — начало 4 августа в зоне UTC+5
    const until = Date.UTC(2026, 7, 3, 19);
    const card = dqs(
      studentOf([done(A)], {
        pauses: [{ takenAt: T + 60 * MIN, until, extensions: 0 }],
      }),
    ).computeStudentCard(until + 24 * 60 * MIN, SCHOOL);
    expect(card.pauseInIdleLastDay).toBe('2026-08-03');
  });

  it('паузы в нынешнем простое не было — последнего дня паузы нет', () => {
    const card = dqs(studentOf([done(A)])).computeStudentCard(T, SCHOOL);
    expect(card).not.toHaveProperty('pauseInIdleLastDay');
  });

  it('текущего шага нет в снимке — без проекта и урока', () => {
    const card = dqs(
      studentOf([], { currentStepId: UNKNOWN }),
    ).computeStudentCard(T, SCHOOL);
    expect(card.currentProject).toBeUndefined();
    expect(card.currentLesson).toBeUndefined();
    expect(card.medianTimeMinutes).toBeNull();
  });
});

describe('StudentProgressDqs: зачтённые синхронизацией шаги', () => {
  const credit = (stepId: string): Step => ({
    stepId,
    status: 'completed',
    issuedAt: T,
    completedAt: T,
    completionSource: 'content_sync',
  });

  it('помеченный шаг — не время: ни в диапазонах, ни в медиане; настоящий шаг считается', () => {
    const mixed = timing([credit(A), done(B, 5)], WHOLE);
    expect(counts(mixed.bands)).toEqual([0, 0, 1, 0]);
    expect(mixed.median).toBe(5);

    const onlyCredit = timing([credit(A)], WHOLE);
    expect(onlyCredit.bands).toEqual(NO_TIME);
    expect(onlyCredit.median).toBeNull();
  });

  it('computeProgress считает помеченный шаг завершённым', () => {
    expect(
      dqs(studentOf([credit(A), done(B), open(C)])).computeProgress(),
    ).toEqual({ completed: 2, total: 4, percent: 50 });
  });

  it('buildNavigationTree показывает помеченный шаг как completed', () => {
    const tree = dqs(studentOf([credit(A), open(B)])).buildNavigationTree();
    expect(tree.projects[0]?.lessons[0]?.steps).toEqual([
      { stepId: A, status: 'completed', index: 1 },
      { stepId: B, status: 'current', index: 2 },
    ]);
  });
});

describe('StudentProgressDqs.awaitsOutcome', () => {
  const ALL = [done(A), done(B), done(C), done(D)];

  it('учится и все шаги снимка пройдены — ждёт итога', () => {
    expect(dqs(studentOf(ALL)).awaitsOutcome()).toBe(true);
  });

  it('шаг выдан, но не пройден — не ждёт', () => {
    expect(
      dqs(studentOf([done(A), done(B), done(C), open(D)])).awaitsOutcome(),
    ).toBe(false);
  });

  it('пустой снимок — не ждёт, даже когда шаги студента пройдены', () => {
    expect(dqs(studentOf(ALL), []).awaitsOutcome()).toBe(false);
  });

  it('итог поставлен — не ждёт, хотя все шаги пройдены', () => {
    expect(dqs(studentOf(ALL, { status: 'advanced' })).awaitsOutcome()).toBe(
      false,
    );
  });
});

describe('StudentProgressDqs.standing — положение записи', () => {
  const ALL = [done(A), done(B), done(C), done(D)];
  const LAG = (lagLevel: 'critical' | 'lagging' | 'on_track') => ({
    lagLevel,
    hoursSinceLastActivity: 1,
    inactiveDays: 0,
    hasActivity: true,
  });

  it('уход — left при любом отставании и прогрессе', () => {
    const student = studentOf(ALL, { status: 'abandoned' });
    expect(dqs(student).standing(T, LAG('critical'))).toBe('left');
  });

  it('прошедший программу — awaiting_outcome, даже когда отставание critical', () => {
    expect(dqs(studentOf(ALL)).standing(T, LAG('critical'))).toBe(
      'awaiting_outcome',
    );
  });

  it.each([
    ['advanced', 'passed'],
    ['not_advanced', 'not_mastered'],
    ['unfinished', 'unfinished'],
  ] as const)(
    'итог %s — положение %s, а не awaiting_outcome',
    (status, standing) => {
      expect(dqs(studentOf(ALL, { status })).standing(T, LAG('critical'))).toBe(
        standing,
      );
    },
  );

  it.each(['critical', 'lagging', 'on_track'] as const)(
    'учится и программа не пройдена — по отставанию %s',
    (level) => {
      expect(dqs(studentOf([done(A)])).standing(T, LAG(level))).toBe(level);
    },
  );

  it('отставание не задано (не участник состава) — on_track', () => {
    expect(dqs(studentOf([done(A)])).standing(T)).toBe('on_track');
  });
});

describe('StudentProgressDqs.buildStepHistory', () => {
  const credit = (stepId: string, issuedAt: number): Step => ({
    stepId,
    status: 'completed',
    issuedAt,
    completedAt: issuedAt,
    completionSource: 'content_sync',
  });

  it('по возрастанию выдачи, а не в порядке записей', () => {
    const history = dqs(
      studentOf([
        done(B, 1, T + 60 * MIN),
        done(A),
        { ...open(C), issuedAt: T + 120 * MIN },
      ]),
    ).buildStepHistory();

    expect(history.map((entry) => entry.stepId)).toEqual([A, B, C]);
  });

  it('завершённый в занятии шаг: даты, время на шаг, не зачтён, позиция в программе', () => {
    const [entry] = dqs(timed([done(A, 5)], WHOLE)).buildStepHistory();

    expect(entry).toEqual({
      stepId: A,
      issuedAt: T,
      completedAt: T + 5 * MIN,
      studyMs: 5 * MIN,
      credited: false,
      position: {
        projectIndex: 1,
        projectTitle: 'П1',
        lessonIndex: 1,
        lessonTitle: 'У1.1',
        stepIndex: 1,
        totalSteps: 2,
      },
    });
  });

  it('выданный, но не завершённый шаг — без completedAt и studyMs', () => {
    const [entry] = dqs(timed([open(A)], WHOLE)).buildStepHistory();

    expect(entry).toMatchObject({ stepId: A, issuedAt: T, credited: false });
    expect(entry?.completedAt).toBeUndefined();
    expect(entry?.studyMs).toBeUndefined();
  });

  it('зачтённый синхронизацией шаг — credited, время не считается', () => {
    const [entry] = dqs(timed([credit(A, T)], WHOLE)).buildStepHistory();

    expect(entry).toMatchObject({ stepId: A, credited: true, completedAt: T });
    expect(entry?.studyMs).toBeUndefined();
  });

  it('шага нет в снимке — позиции нет; запись в истории остаётся', () => {
    const [entry] = dqs(studentOf([done(UNKNOWN)])).buildStepHistory();

    expect(entry?.stepId).toBe(UNKNOWN);
    expect(entry?.position).toBeUndefined();
  });
});

// Сумма времени и дни в обучении — для сводки человека и экрана прогресса.

describe('StudentProgressDqs.studyTime — сумма времени на шагах', () => {
  it('сумма времени по шагам, у которых оно есть', () => {
    const student = timed([done(A, 3), done(B, 5)], WHOLE);

    expect(dqs(student).studyTime()).toBe(8 * MIN);
  });

  it('шаг без времени (завершён вне занятий) в сумму не входит', () => {
    const outside = done(B, 5, T + 2 * 24 * 60 * MIN);
    const student = timed([done(A, 3), outside], WHOLE);

    expect(dqs(student).studyTime()).toBe(3 * MIN);
  });

  it('шаг нулевой длины внутри занятия — 0, а не «нет данных»', () => {
    expect(dqs(timed([done(A, 0)], WHOLE)).studyTime()).toBe(0);
  });

  it('ни у одного шага нет времени — undefined: нет занятий, шаги выданы или зачтены синхронизацией', () => {
    const synced: Step = {
      stepId: B,
      status: 'completed',
      issuedAt: T,
      completedAt: T,
      completionSource: 'content_sync',
    };

    expect(dqs(studentOf([done(A, 5)])).studyTime()).toBeUndefined();
    expect(dqs(timed([open(A)], WHOLE)).studyTime()).toBeUndefined();
    expect(dqs(timed([synced], WHOLE)).studyTime()).toBeUndefined();
    expect(dqs(timed([], WHOLE)).studyTime()).toBeUndefined();
  });
});

describe('StudentProgressDqs.daysInStudy — дни в обучении по дням школы', () => {
  const school = new SchoolDay(LocalZone.of('Asia/Oral'));
  const DAY = 24 * 60 * MIN;
  /** 2026-06-01 10:00 UTC = 15:00 по Уральску. */
  const ENROLLED = Date.UTC(2026, 5, 1, 10);
  const daysOf = (
    status: StudentState['status'],
    at: number,
    extra: Partial<StudentState> = {},
  ) =>
    dqs(
      StudentAr.restore(stored(status, { enrolledAt: ENROLLED, ...extra })),
    ).daysInStudy(school, at);

  it('в день записи — 1-й день', () => {
    expect(daysOf('active', ENROLLED)).toBe(1);
    expect(daysOf('active', ENROLLED + 3 * 60 * MIN)).toBe(1);
  });

  it('через двое суток — 3-й день', () => {
    expect(daysOf('active', ENROLLED + 2 * DAY)).toBe(3);
  });

  it('зачислен до старта потока (enrolled) тоже считается от дня записи', () => {
    expect(daysOf('enrolled', ENROLLED + DAY)).toBe(2);
  });

  it('не меньше 1: «сейчас» раньше записи (расхождение часов) — 1', () => {
    expect(daysOf('active', ENROLLED - 5 * DAY)).toBe(1);
  });

  it('у закрытой записи конец — endedAt, а не «сейчас»: ушедший', () => {
    const left = daysOf('abandoned', ENROLLED + 400 * DAY, {
      abandonDetails: { who: 'self', cause: 'voluntary' },
      updatedAt: ENROLLED + 2 * DAY,
    });

    expect(left).toBe(3);
  });

  it('ушедший попросился обратно — конец прежний, день ухода, а не день просьбы (К-19)', () => {
    const asked = daysOf('abandoned', ENROLLED + 400 * DAY, {
      abandonDetails: { who: 'platform', cause: 'inactivity' },
      updatedAt: ENROLLED + 30 * DAY,
      returnRequest: { at: ENROLLED + 30 * DAY, leftAt: ENROLLED + 2 * DAY },
    });

    expect(asked).toBe(3);
  });

  it('у живой записи конец — «сейчас», updatedAt не участвует', () => {
    expect(
      daysOf('active', ENROLLED + 6 * DAY, { updatedAt: ENROLLED + DAY }),
    ).toBe(7);
  });

  it.each(['requested', 'declined'] as const)(
    '%s — не участник, дней нет',
    (status) => {
      expect(daysOf(status, ENROLLED + 2 * DAY)).toBeUndefined();
    },
  );
});
