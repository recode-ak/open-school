import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import * as v from 'valibot';
import { SchoolDay } from '../school-day';
import { StudentAr, StudentArDef } from './student.ar';
import { DAY, STEP_1, STREAM, STUDENT, USER } from './student.fixture';
import { StudentState } from './student.state';

const T = Date.UTC(2026, 5, 1, 10);

const record = {
  uuid: STUDENT,
  streamId: STREAM,
  userId: USER,
  enrolledAt: T,
  status: 'active',
  currentStepId: STEP_1,
  steps: [
    {
      stepId: STEP_1,
      status: 'completed',
      issuedAt: T,
      completedAt: T + 30 * 60_000,
    },
  ],
  createdAt: T,
};

const parse = (value: unknown) => v.safeParse(StudentArDef.state, value);

type Row = { title: string; patch: Record<string, unknown> };

describe('StudentState — решение организатора и момент завершения', () => {
  it.each(['kept', 'removed'] as const)(
    'решение %s и completedAt читаются и сохраняются при разборе',
    (decision) => {
      const result = parse({
        ...record,
        status: 'advanced',
        completedAt: T + 1,
        alumniReview: { decision, at: T + 2 },
      });

      expect(result.success).toBe(true);
      expect(result.output).toMatchObject({
        completedAt: T + 1,
        alumniReview: { decision, at: T + 2 },
      });
    },
  );
});

describe('StudentState — занятия (D-36)', () => {
  const open = { startedAt: T, lastActionAt: T, idleMinutes: 60 };
  const withSessions = (...studySessions: unknown[]) =>
    parse({ ...record, studySessions });

  it('открытое и закрытое занятия читаются и сохраняются при разборе', () => {
    const closed = {
      startedAt: T,
      lastActionAt: T + 60_000,
      endedAt: T + 60_000,
      closedBy: 'timeout',
      returned: true,
      idleMinutes: 60,
      remindersSent: 2,
    };
    const result = withSessions(closed, { ...open, startedAt: T + 1 });

    expect(result.success).toBe(true);
    expect(result.output).toMatchObject({
      studySessions: [closed, { startedAt: T + 1, idleMinutes: 60 }],
    });
  });

  it.each<Row>([
    { title: 'endedAt без closedBy', patch: { endedAt: T } },
    { title: 'closedBy без endedAt', patch: { closedBy: 'self' } },
  ])('занятие: $title — отказ', ({ patch }) => {
    expect(withSessions({ ...open, ...patch }).success).toBe(false);
  });
});

// Д-15: «Напомнить позже» — отдельное необязательное поле. Старая запись читается
// новым кодом, новая — прежней схемой (откат): поле отбрасывается, отметки целы.
describe('StudentState — отметки простоя и «Напомнить позже» (Д-15)', () => {
  const notices = [
    { kind: 'inactivity_warn_student', sentAt: T + 5 * DAY },
    { kind: 'inactivity_warn_mentor', sentAt: T + 7 * DAY },
  ];
  const running = {
    awaitsOutcome: false,
    streamRunning: true,
    idleTermDays: 30,
  };

  it('старая запись без mentorKeep с отметками обоих видов — читается, правило простоя видит отметки', () => {
    const result = parse({ ...record, notices });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.output.mentorKeep).toBeUndefined();
    const ar = StudentAr.restore(result.output);
    expect(ar.stalledCase(running)).toBe(true);
    expect(ar.idleCase(running)).toBe(true);
  });

  it('новая запись с mentorKeep читается и сохраняет поле', () => {
    const mentorKeep = { at: T + 8 * DAY, until: T + 15 * DAY };
    const result = parse({ ...record, notices, mentorKeep });

    expect(result.success).toBe(true);
    expect(result.output).toMatchObject({ notices, mentorKeep });
  });

  it('новая запись прежней схемой (без поля) — успех, mentorKeep отброшен, отметки целы', () => {
    // Схема без поля — та же, что до Т3 Ф4; `updatedAt` дописывает разбор Def (D-36)
    const previous = v.object(v.omit(StudentState, ['mentorKeep']).entries);
    const result = v.safeParse(previous, {
      ...record,
      updatedAt: T,
      notices,
      mentorKeep: { at: T + 8 * DAY },
    });

    expect(result.success).toBe(true);
    expect(result.output).not.toHaveProperty('mentorKeep');
    expect(result.output).toMatchObject({ notices });
  });
});

// Д-15 (Ф5): запись платформы и предупреждения о записи. Старая запись
// читается новым кодом; новая — прежней схемой (откат): предупреждения
// отбрасываются, а `who: 'platform'` прежняя схема не читает — откат после
// первой записи только с обратной правкой `platform → mentor` (скрипт
// `lapse-rollback` — в `v0.35.0`).
describe('StudentState — запись «перестал учиться» и предупреждения (Д-15)', () => {
  const lapseWarnings = { studentAt: T + 30 * DAY, mentorAt: T + 32 * DAY };
  /** Схема записи до Т3 Ф5: инициатор ухода — только сам или ментор. */
  const previous = v.object({
    ...v.omit(StudentState, ['lapseWarnings', 'abandonDetails']).entries,
    abandonDetails: v.optional(
      v.object({
        who: v.picklist(['self', 'mentor']),
        cause: v.picklist(['voluntary', 'inactivity', 'by_mentor']),
      }),
    ),
  });
  const abandoned = { ...record, status: 'abandoned', updatedAt: T };

  it.each([
    ['{mentor, by_mentor}', { who: 'mentor', cause: 'by_mentor' }],
    ['{mentor, inactivity}', { who: 'mentor', cause: 'inactivity' }],
    ['без abandonDetails', undefined],
  ] as const)('старая запись abandoned %s — читается', (_, details) => {
    const result = parse(
      details === undefined
        ? abandoned
        : { ...abandoned, abandonDetails: details },
    );

    expect(result.success).toBe(true);
  });

  it('новая запись с предупреждениями — читается и сохраняет поле', () => {
    const result = parse({ ...record, lapseWarnings });

    expect(result.success).toBe(true);
    expect(result.output).toMatchObject({ lapseWarnings });
  });

  it('новая запись с предупреждениями прежней схемой — успех, поле отброшено', () => {
    const result = v.safeParse(previous, {
      ...record,
      updatedAt: T,
      lapseWarnings,
    });

    expect(result.success).toBe(true);
    expect(result.output).not.toHaveProperty('lapseWarnings');
  });

  it('запись платформы {platform, inactivity} — новый код читает, прежняя схема — отказ', () => {
    const lapsed = {
      ...abandoned,
      abandonDetails: { who: 'platform', cause: 'inactivity' },
    };

    expect(parse(lapsed).success).toBe(true);
    expect(v.safeParse(previous, lapsed).success).toBe(false);
  });

  it('после обратной правки {mentor, inactivity} — прежняя схема читает', () => {
    const rolledBack = {
      ...abandoned,
      abandonDetails: { who: 'mentor', cause: 'inactivity' },
    };

    expect(v.safeParse(previous, rolledBack).success).toBe(true);
  });
});

// Пауза в учёбе (К-16): поле `pauses` без умолчания. Прежняя запись
// читается новым кодом как есть; запись с паузой — прежней схемой (откат):
// ключ отбрасывается, остальное цело.
describe('StudentState — паузы в учёбе (К-16)', () => {
  const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
  const learning = {
    awaitsOutcome: false,
    streamRunning: true,
    idleTermDays: 30,
  };
  /** Запись прежнего вида: цепочка простоя, занятие, без пауз. */
  const previousShape = {
    ...record,
    updatedAt: T,
    version: 3,
    notices: [{ kind: 'inactivity_warn_student', sentAt: T + 5 * DAY }],
    mentorKeep: { at: T + 8 * DAY },
    lapseWarnings: { studentAt: T + 30 * DAY },
    studySessions: [{ startedAt: T, lastActionAt: T, idleMinutes: 60 }],
  };

  it('охранный: запись прежнего вида разбирается как есть — без умолчания pauses; пауз 0, остаток — весь срок', () => {
    const result = parse(previousShape);

    expect(result.success).toBe(true);
    if (!result.success) return;
    const parsed: unknown = result.output;
    expect(parsed).toEqual(previousShape);
    expect(
      StudentAr.restore(result.output).pauseState(T, learning, ORAL),
    ).toMatchObject({ count: 0, leftDays: 30 });
  });

  it('охранный: прежняя схема (без поля) разбирает запись с паузой — ключ отброшен, остальное цело', () => {
    const previous = v.object(v.omit(StudentState, ['pauses']).entries);
    const pauses = [
      {
        takenAt: T + DAY,
        until: T + 8 * DAY,
        extensions: 1,
        ended: { at: T + 3 * DAY, by: 'study' },
      },
    ];

    const result = v.safeParse(previous, { ...previousShape, pauses });

    expect(result.success).toBe(true);
    expect(result.output).not.toHaveProperty('pauses');
    expect(result.output).toEqual(previousShape);
  });

  it.each([
    ['без сообщения ментору — ключа нет, без умолчания', {}],
    ['сообщено ментору — конец на месте', { mentorToldUntil: T + 8 * DAY }],
  ])('охранный: пауза %s', (_, told) => {
    const pauses = [
      { takenAt: T + DAY, until: T + 8 * DAY, extensions: 0, ...told },
    ];

    const result = parse({ ...previousShape, pauses });

    expect(result.success).toBe(true);
    expect(result.output).toEqual({ ...previousShape, pauses });
  });
});
