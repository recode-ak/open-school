import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import { StudentAr, StudentView } from './student.ar';
import { StudentErrors } from './student.errors';
import {
  DAY,
  input,
  issued,
  MENTOR,
  MODULE,
  OTHER_MENTOR,
  STEP_1,
  STEP_2,
  stored,
  T0,
  T1,
  USER,
} from './student.fixture';
import type { StudentState } from './student.state';

const AT = T0 + 5 * DAY;
const LATER = AT + 60_000;
const PERIOD = '77777777-7777-4777-8777-777777777777';
const OLD_PERIOD = '66666666-6666-4666-8666-666666666666';
const FACTS = {
  awaitsOutcome: false,
  streamRunning: true,
  idleTermDays: 30,
} as const;

const record = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, extra));

const studying = () =>
  record('active', {
    steps: [issued(STEP_1, T0)],
    stays: [{ from: T0, came: 'self', periodId: OLD_PERIOD }],
  });
const left = () =>
  record('abandoned', {
    abandonDetails: { who: 'self', cause: 'voluntary' },
    stays: [
      {
        from: T0,
        came: 'self',
        periodId: OLD_PERIOD,
        gone: { at: T1, by: 'self' },
      },
    ],
  });
/** Пора кончать запись: 60 дней без занятий, оба предупреждения были. */
const LAPSE_AT = T0 + 60 * DAY;
const lapsing = () =>
  record('active', {
    activeSince: T0,
    steps: [issued(STEP_1, T0)],
    stays: [{ from: T0, came: 'self', periodId: OLD_PERIOD }],
    lapseWarnings: { studentAt: T0 + 50 * DAY, mentorAt: T0 + 53 * DAY },
  });

/** Каждое действие: как начать и как закончить. */
const ACTIONS = [
  {
    name: 'принять',
    make: () => record('requested'),
    begin: (ar: StudentAr) =>
      ar.begin('approve', { by: MENTOR, periodId: PERIOD }, AT),
    finish: (ar: StudentAr) => ar.approve(STEP_1, MODULE, AT),
    status: 'active',
    event: 'stream.student.requestApproved',
  },
  {
    name: 'вернуть',
    make: left,
    begin: (ar: StudentAr) =>
      ar.begin('reinstate', { by: MENTOR, periodId: PERIOD }, AT),
    finish: (ar: StudentAr) => ar.reinstate(STEP_1, AT),
    status: 'active',
    event: 'stream.student.reinstated',
  },
  {
    name: 'записаться снова',
    make: left,
    begin: (ar: StudentAr) =>
      ar.begin('reenroll', { by: USER, periodId: PERIOD }, AT),
    finish: (ar: StudentAr) => ar.reenroll(MODULE, AT),
    status: 'enrolled',
    event: 'stream.student.enrolled',
  },
  {
    name: 'уйти',
    make: studying,
    begin: (ar: StudentAr) => ar.begin('drop', { by: USER }, AT),
    finish: (ar: StudentAr) => ar.drop(AT),
    status: 'abandoned',
    event: 'stream.student.abandoned',
  },
  {
    name: 'поставить исход',
    make: studying,
    begin: (ar: StudentAr) => ar.beginOutcome('advanced', MENTOR, AT),
    finish: (ar: StudentAr) => ar.complete('advanced', MODULE, MENTOR, AT),
    status: 'advanced',
    event: 'stream.student.completed',
  },
] as const;

describe('StudentAr: «начато»', () => {
  it.each([...ACTIONS])(
    '$name: до завершения запись прежняя, событий нет',
    (it) => {
      const ar = it.make();
      const before = ar.view();
      expectOk(it.begin(ar));
      const { updatedAt, version, ...rest } = ar.view();
      const { updatedAt: _u, version: was, ...same } = before;
      expect(rest).toEqual(same);
      expect(version).toBe(was + 1);
      expect(updatedAt).toBe(AT);
      expect(ar.pullEvents()).toEqual([]);
      expect(ar.begun()).toMatchObject({ at: AT, calledAt: AT });
    },
  );

  it.each([...ACTIONS])(
    '$name: завершение снимает «начато» и шлёт событие один раз',
    ({ make, begin, finish, status, event }) => {
      const ar = make();
      expectOk(begin(ar));
      ar.noteCall(LATER);
      expectOk(finish(ar));
      expect(ar.begun()).toBeUndefined();
      expect(ar.view().status).toBe(status);
      expect(ar.pullEvents().map(({ name }) => name)).toEqual([event]);
    },
  );

  it.each([
    ...ACTIONS,
    {
      name: 'перестал учиться',
      make: lapsing,
      begin: (ar: StudentAr) => ar.beginLapse(LAPSE_AT, FACTS),
      finish: (ar: StudentAr) => ar.recordLapse(LAPSE_AT, FACTS),
    },
  ])(
    '$name: доведённое узнаётся по моменту, начатое и снятое — нет',
    ({ make, begin, finish }) => {
      const [done, cancelled] = [make(), make()];
      for (const ar of [done, cancelled]) expectOk(begin(ar));
      const begun = done.begun();
      if (begun === undefined) throw new Error('не начато');
      expect(done.hasDone(begun)).toBe(false);

      expectOk(finish(done));
      cancelled.cancelBegun(LATER);

      expect(done.hasDone(begun)).toBe(true);
      expect(done.hasDone({ ...begun, at: begun.at + 1 })).toBe(false);
      expect(cancelled.hasDone(begun)).toBe(false);
    },
  );

  it('исход того же момента, но другой или от другого ментора — не то же действие', () => {
    const ar = studying();
    expectOk(ar.beginOutcome('advanced', MENTOR, AT));
    const begun = ar.begun();
    if (begun === undefined) throw new Error('не начато');
    expectOk(ar.complete('advanced', MODULE, MENTOR, AT));

    expect(ar.hasDone({ ...begun, by: OTHER_MENTOR })).toBe(false);
    expect(ar.hasDone({ ...begun, action: 'notAdvance' })).toBe(false);
  });

  it.each([...ACTIONS])('$name: отмена возвращает запись, какой была', (it) => {
    const ar = it.make();
    const { updatedAt: _u, version: _v, ...before } = ar.snapshot();
    expectOk(it.begin(ar));
    ar.cancelBegun(LATER);
    const { updatedAt: _u2, version: _v2, ...after } = ar.snapshot();
    expect(after).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.isVoid()).toBe(false);
  });

  it.each([...ACTIONS])('$name: сняли без нажавшего — событие ему', (it) => {
    const ar = it.make();
    expectOk(it.begin(ar));
    const { action, by } = ar.begun() ?? {};
    ar.cancelBegun(LATER, { streamTitle: 'JS', reason: 'Набор закрыт' });
    const cancelled = {
      name: 'stream.student.actionCancelled',
      payload: { action, by, streamTitle: 'JS', reason: 'Набор закрыт' },
    };
    // Действие самого приложения никто не нажимал
    expect(ar.pullEvents()).toMatchObject(by ? [cancelled] : []);
  });

  it('помнит, кто и что начал; «перестал учиться» начинает само приложение', () => {
    const ar = studying();
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(ar.begun()).toEqual({
      action: 'drop',
      at: AT,
      by: USER,
      calledAt: AT,
    });
    const idle = lapsing();
    expectOk(idle.beginLapse(LAPSE_AT, FACTS));
    expect(idle.begun()).toEqual({
      action: 'abandon',
      at: LAPSE_AT,
      calledAt: LAPSE_AT,
    });
  });

  it('повтор вызова сдвигает только время вызова, момент действия прежний', () => {
    const ar = studying();
    expectOk(ar.begin('drop', { by: USER }, AT));
    ar.noteCall(LATER);
    expect(ar.begun()).toMatchObject({ at: AT, calledAt: LATER });
  });

  it('новый период получает id из «начатого», прежний хранит свой', () => {
    const ar = left();
    expectOk(ar.begin('reinstate', { by: MENTOR, periodId: PERIOD }, AT));
    expectOk(ar.reinstate(STEP_1, AT));
    expect(ar.stays()).toEqual([
      {
        from: T0,
        came: 'self',
        periodId: OLD_PERIOD,
        gone: { at: T1, by: 'self' },
      },
      { from: AT, came: 'accepted', periodId: PERIOD },
    ]);
  });

  it('смена исхода помнит прежний и его автора', () => {
    const ar = record('advanced', { outcomeBy: MENTOR, completedAt: T1 });
    expectOk(ar.beginOutcome('unfinished', OTHER_MENTOR, AT));
    expect(ar.begun()).toMatchObject({
      action: 'markUnfinished',
      by: OTHER_MENTOR,
      was: { status: 'advanced', by: MENTOR },
    });
  });

  it('тот же исход начинать незачем', () => {
    const ar = record('advanced');
    expectOk(ar.beginOutcome('advanced', MENTOR, AT));
    expect(ar.begun()).toBeUndefined();
    expect(ar.version).toBe(0);
  });

  it('смена исхода прежней записи не сдвигает день выпуска', () => {
    const ar = record('advanced', { updatedAt: T1 });
    expectOk(ar.beginOutcome('unfinished', MENTOR, AT));
    ar.cancelBegun(LATER);
    expect(ar.graduatedAt()).toBe(T1);
  });
});

describe('StudentAr: начать нельзя', () => {
  it('отказы самого действия приходят до «начато»', () => {
    expectErr(
      left().begin('drop', { by: USER }, AT),
      StudentErrors.NOT_STUDYING.code,
    );
    expectErr(
      studying().begin('approve', { by: MENTOR, periodId: PERIOD }, AT),
      StudentErrors.REQUEST_NOT_PENDING.code,
    );
    expectErr(
      left().beginOutcome('advanced', MENTOR, AT),
      StudentErrors.NOT_COMPLETABLE.code,
    );
    const ar = studying();
    expectErr(ar.beginLapse(AT, FACTS), StudentErrors.LAPSE_NOT_DUE.code);
    expect(ar.version).toBe(0);
  });

  it('второе действие поверх начатого — отказ, первое цело', () => {
    const ar = lapsing();
    expectOk(ar.begin('drop', { by: USER }, LAPSE_AT));
    const pending = StudentErrors.POLIS_PENDING.code;
    const at = LAPSE_AT + 1;
    expectErr(ar.begin('drop', { by: USER }, at), pending);
    expectErr(ar.beginOutcome('advanced', MENTOR, at), pending);
    expectErr(ar.beginLapse(at, FACTS), pending);
    expect(ar.begun()).toMatchObject({ action: 'drop', at: LAPSE_AT });
  });

  it('любая другая перемена начатой записи — ошибка кода, а не отказ', () => {
    const ar = studying();
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(() => ar.issueStep(STEP_2, AT)).toThrow('начато');
    expect(() => ar.complete('advanced', MODULE, MENTOR, AT)).toThrow('начато');
    expect(() => ar.noteLeftGroup(AT)).toThrow('начато');
  });

  it('завершить начатое другим моментом нельзя', () => {
    const ar = studying();
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(() => ar.drop(LATER)).toThrow('начато');
  });
});

describe('StudentAr: «перестал учиться» начато', () => {
  it('завершается, даже если срок потока с тех пор изменили', () => {
    const ar = lapsing();
    expectOk(ar.beginLapse(LAPSE_AT, FACTS));
    expectOk(ar.recordLapse(LAPSE_AT, { ...FACTS, idleTermDays: 365 }));
    expect(ar.view().status).toBe('abandoned');
    expect(ar.stays().at(-1)?.gone).toEqual({
      at: LAPSE_AT,
      by: 'platform',
      idleDays: 60,
    });
  });
});

describe('StudentAr: новая запись, которую ждёт polis', () => {
  const enrolling = () => expectOk(StudentAr.createBegun(input, PERIOD, T0));

  it('рождается без события и с id периода, видна только разбору', () => {
    const ar = enrolling();
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.isUnconfirmed()).toBe(true);
    expect(ar.begun()).toEqual({
      action: 'enroll',
      at: T0,
      by: USER,
      calledAt: T0,
      periodId: PERIOD,
    });
    expect(ar.stays()).toEqual([{ from: T0, came: 'self', periodId: PERIOD }]);
  });

  it('после подтверждения — обычная запись с одним событием', () => {
    const ar = enrolling();
    ar.noteCall(T1);
    ar.confirmEnroll(MODULE);
    expect(ar.isUnconfirmed()).toBe(false);
    expect(ar.begun()).toBeUndefined();
    expect(ar.view()).toMatchObject({ status: 'enrolled', enrolledAt: T0 });
    expect(ar.pullEvents().map(({ name }) => name)).toEqual([
      'stream.student.enrolled',
    ]);
  });

  it('записанной считается только подтверждённая', () => {
    const ar = enrolling();
    const begun = ar.begun();
    if (begun === undefined) throw new Error('не начато');
    expect(ar.hasDone(begun)).toBe(false);
    ar.confirmEnroll(MODULE);
    expect(ar.hasDone(begun)).toBe(true);
  });

  it('отвергнутая пуста: событий нет, показывать её нельзя', () => {
    const ar = enrolling();
    ar.cancelBegun(T1);
    expect(ar.isVoid()).toBe(true);
    expect(ar.isUnconfirmed()).toBe(true);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('обычная запись не ждёт и не пуста', () => {
    expect(studying().isUnconfirmed()).toBe(false);
    expect(studying().isVoid()).toBe(false);
  });
});

describe('StudentView: «начато» наружу не выходит', () => {
  it('ни в виде, ни в его схеме', () => {
    const ar = studying();
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(ar.view()).not.toHaveProperty('begun');
    expect(Object.keys(StudentView.pipe[0].entries)).not.toContain('begun');
  });
});
