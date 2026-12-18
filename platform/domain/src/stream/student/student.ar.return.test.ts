import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import { StudentAr } from './student.ar';
import { StudentEvents } from './student.events';
import {
  completed,
  DAY,
  issued,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  stored,
  T0,
  USER,
} from './student.fixture';
import type { StudentState } from './student.state';

// Просьба вернуться (Ф2 leave-return, spec § 4 «Лента событий» п. 1–3):
// просьба и отказ живут в записи ушедшего (`returnRequest`), статус «ушёл»
// до принятия не меняется; принятие — прежний `reinstate`.

const LEFT_AT = T0 + 10 * DAY;
const ASKED = T0 + 30 * DAY;
const DECLINED = T0 + 32 * DAY;
const ASKED_AGAIN = T0 + 40 * DAY;
const REF = { studentId: STUDENT, userId: USER, streamId: STREAM };

const left = (
  who: 'self' | 'platform' | 'mentor' = 'self',
  extra: Partial<StudentState> = {},
) =>
  StudentAr.restore(
    stored('abandoned', {
      abandonDetails: {
        who,
        cause:
          who === 'self'
            ? 'voluntary'
            : who === 'platform'
              ? 'inactivity'
              : 'by_mentor',
      },
      currentStepId: STEP_2,
      steps: [completed(STEP_1, T0, T0 + DAY), issued(STEP_2, T0 + DAY)],
      updatedAt: LEFT_AT,
      ...extra,
    }),
  );

/** Ушедший с ждущей просьбой от `ASKED`. */
const asking = (extra: Partial<StudentState> = {}) =>
  left('self', {
    returnRequest: { at: ASKED, leftAt: LEFT_AT },
    updatedAt: ASKED,
    ...extra,
  });

/** Ушедший, чью просьбу ментор отклонил в `DECLINED`. */
const declined = () =>
  left('self', {
    returnRequest: {
      at: ASKED,
      leftAt: LEFT_AT,
      declined: { at: DECLINED, reason: 'Поток ушёл далеко вперёд' },
    },
    updatedAt: DECLINED,
  });

describe('StudentAr.requestReturn — просьба вернуться', () => {
  it.each(['self', 'platform', 'mentor'] as const)(
    'ушёл (%s) — просьба записана: когда подана и когда ушёл; статус «ушёл»',
    (who) => {
      const ar = left(who);

      expectOk(ar.requestReturn(ASKED));

      const snapshot = ar.snapshot();
      expect(snapshot.status).toBe('abandoned');
      expect(snapshot.abandonDetails?.who).toBe(who);
      expect(snapshot.returnRequest).toEqual({ at: ASKED, leftAt: LEFT_AT });
      expect(ar.hasPendingReturn()).toBe(true);
    },
  );

  it('событие returnRequested с идентификаторами записи — единственное', () => {
    const ar = left();

    expectOk(ar.requestReturn(ASKED));

    expect(ar.pullEvents()).toEqual([StudentEvents.returnRequested.make(REF)]);
  });

  it.each([
    ['учится', 'active', 'STUDENT_STUDYING_THIS_STREAM'],
    ['зачислен', 'enrolled', 'STUDENT_STUDYING_THIS_STREAM'],
    ['выпускник', 'advanced', 'STUDENT_NOT_ABANDONED'],
    ['заявка', 'requested', 'STUDENT_NOT_ABANDONED'],
    ['заявка отклонена', 'declined', 'STUDENT_NOT_ABANDONED'],
  ] as const)('%s — отказ %s без записи и события', (_, status, code) => {
    const ar = StudentAr.restore(stored(status));

    expectErr(ar.requestReturn(ASKED), code);

    expect(ar.snapshot()).toEqual(stored(status));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('просьба уже ждёт — RETURN_PENDING, просьба прежняя', () => {
    const ar = asking();

    expectErr(ar.requestReturn(ASKED_AGAIN), 'STUDENT_RETURN_PENDING');

    expect(ar.snapshot().returnRequest).toEqual({
      at: ASKED,
      leftAt: LEFT_AT,
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('после отказа — снова можно: дата новая, день ухода прежний, прошлый отказ хранится (О-2)', () => {
    const ar = declined();

    expectOk(ar.requestReturn(ASKED_AGAIN));

    expect(ar.snapshot().returnRequest).toEqual({
      at: ASKED_AGAIN,
      leftAt: LEFT_AT,
      declined: { at: DECLINED, reason: 'Поток ушёл далеко вперёд' },
    });
    expect(ar.hasPendingReturn()).toBe(true);
    expect(ar.lastReturnDecline()).toEqual({
      at: DECLINED,
      reason: 'Поток ушёл далеко вперёд',
    });
  });
});

describe('StudentAr.declineReturn — отказ ментора', () => {
  it('ждущая — отказ записан с причиной, просьба больше не ждёт; статус «ушёл»', () => {
    const ar = asking();

    expectOk(ar.declineReturn('Поток ушёл далеко вперёд', DECLINED));

    const snapshot = ar.snapshot();
    expect(snapshot.status).toBe('abandoned');
    expect(snapshot.returnRequest).toEqual({
      at: ASKED,
      leftAt: LEFT_AT,
      declined: { at: DECLINED, reason: 'Поток ушёл далеко вперёд' },
    });
    expect(ar.hasPendingReturn()).toBe(false);
    expect(ar.pullEvents()).toEqual([
      StudentEvents.returnDeclined.make({
        ...REF,
        reason: 'Поток ушёл далеко вперёд',
      }),
    ]);
  });

  it.each([
    ['просьбы не было', () => left()],
    ['уже отклонена', declined],
    ['учится', () => StudentAr.restore(stored('active'))],
  ])('%s — RETURN_NOT_PENDING без записи и события', (_, make) => {
    const ar = make();
    const before = ar.snapshot();

    expectErr(
      ar.declineReturn('Нет', ASKED_AGAIN),
      'STUDENT_RETURN_NOT_PENDING',
    );

    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('StudentAr.reinstate — принятие просьбы', () => {
  it('ждала просьба — просьба снята, reinstated с признаком onRequest', () => {
    const ar = asking();

    expectOk(ar.reinstate(STEP_2, ASKED_AGAIN));

    expect(ar.snapshot().status).toBe('active');
    expect(ar.snapshot().returnRequest).toBeUndefined();
    expect(ar.pullEvents()).toEqual([
      StudentEvents.reinstated.make({ ...REF, onRequest: true }),
    ]);
  });

  it('просьба отклонена, ментор вернул кнопкой — запись о просьбе снята, признака нет', () => {
    const ar = declined();

    expectOk(ar.reinstate(STEP_2, ASKED_AGAIN));

    expect(ar.snapshot().returnRequest).toBeUndefined();
    expect(ar.pullEvents()).toEqual([StudentEvents.reinstated.make(REF)]);
  });
});

describe('StudentAr — ждущая просьба и завершение потока (К-9)', () => {
  it('ушедший с ждущей просьбой — не терминальный; после отказа — снова терминальный', () => {
    expect(left().isTerminal()).toBe(true);
    expect(asking().isTerminal()).toBe(false);
    expect(declined().isTerminal()).toBe(true);
  });
});

describe('StudentAr.requestReturn — часы не позже отказа', () => {
  it('просьба в тот же момент, что отказ (часы стоят или отстали), — ждёт: момент просьбы сразу после отказа', () => {
    const ar = declined();

    expectOk(ar.requestReturn(DECLINED));

    expect(ar.snapshot().returnRequest?.at).toBe(DECLINED + 1);
    expect(ar.hasPendingReturn()).toBe(true);
  });
});

describe('StudentAr.declineReturn — часы не позже просьбы', () => {
  it('отказ, когда часы не позже просьбы, — не ждёт: момент отказа не раньше просьбы', () => {
    const ar = declined();
    expectOk(ar.requestReturn(DECLINED));

    expectOk(ar.declineReturn('Снова нет', DECLINED));

    expect(ar.hasPendingReturn()).toBe(false);
    expect(ar.isTerminal()).toBe(true);
    expect(ar.lastReturnDecline()).toEqual({
      at: DECLINED + 1,
      reason: 'Снова нет',
    });
  });
});

describe('StudentAr.hasPendingReturn — граница отказа', () => {
  it('отказ в тот же момент, что просьба, — отказ по ней: не ждёт', () => {
    const ar = left('self', {
      returnRequest: {
        at: ASKED,
        leftAt: LEFT_AT,
        declined: { at: ASKED, reason: 'Нет' },
      },
    });

    expect(ar.hasPendingReturn()).toBe(false);
  });
});

describe('StudentAr.endedAt — у попросившегося день ухода (К-19)', () => {
  it('просьба ждёт или отклонена — конец участия — день ухода из просьбы, а не updatedAt', () => {
    expect(asking().endedAt()).toBe(LEFT_AT);
    expect(declined().endedAt()).toBe(LEFT_AT);
  });

  it('просьба подана — день ухода тот же, что до просьбы', () => {
    const ar = left();
    const before = ar.endedAt();

    expectOk(ar.requestReturn(ASKED));
    expectOk(ar.declineReturn('Нет', DECLINED));

    expect(ar.endedAt()).toBe(before);
  });
});

describe('StudentAr — запись без просьбы читается как прежде (К-18)', () => {
  it('ушедший без returnRequest: просьбы нет, отказа нет, терминальный, конец — updatedAt', () => {
    const ar = left();

    expect(ar.hasPendingReturn()).toBe(false);
    expect(ar.lastReturnDecline()).toBeUndefined();
    expect(ar.isTerminal()).toBe(true);
    expect(ar.endedAt()).toBe(LEFT_AT);
  });
});

describe('StudentAr.pendingReturnAt — дата ждущей просьбы', () => {
  it('ждёт — дата подачи; отклонена или не было — нет; новая после отказа — её дата', () => {
    expect(asking().pendingReturnAt()).toBe(ASKED);
    expect(declined().pendingReturnAt()).toBeUndefined();
    expect(left().pendingReturnAt()).toBeUndefined();
    const again = declined();
    expectOk(again.requestReturn(ASKED_AGAIN));
    expect(again.pendingReturnAt()).toBe(ASKED_AGAIN);
  });
});

describe('StudentAr.view — просьба наружу не отдаётся', () => {
  it('причина отказа — только самому человеку и ментору (план § 6): в виде записи поля нет', () => {
    expect('returnRequest' in asking().view()).toBe(false);
    expect(JSON.stringify(declined().view())).not.toContain(
      'Поток ушёл далеко вперёд',
    );
  });
});
