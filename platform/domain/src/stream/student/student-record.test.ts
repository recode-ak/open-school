import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';
import type { StreamPolisNow } from '../stream-polis.types';
import { StudentArDef } from './student.ar';
import {
  DAY,
  issued,
  MENTOR,
  STEP_1,
  STUDENT,
  stored,
  T0,
  T1,
  USER,
} from './student.fixture';
import type { StudentState, StudentStay } from './student.state';
import { StudentRecord } from './student-record';
import { StudentRecordState } from './student-record.types';

type Participant = StreamPolisNow['participants'][number];
type Period = Participant['periods'][number];

const P1 = '77777777-7777-4777-8777-777777777777';
const P2 = '66666666-6666-4666-8666-666666666666';
const LEFT = T0 + 3 * DAY + 5000;
const BACK = T0 + 4 * DAY + 7000;
/** polis помнит запись позже школы и только день события. */
const LAG = 1500;

const ids = {
  periodId: (id: string, { from }: StudentStay) => `${id}:${from}`,
};

const came = (
  periodId: string,
  at: number,
  how = 'joined',
  gone?: Period['gone'],
): Period => ({
  periodId,
  came: { at: at + LAG, how },
  ...(gone && { gone }),
});
const gone = (at: number, how = 'left') => ({ at: at + LAG, how });
const participant = (
  periods: Period[],
  outcome?: { text: string; by?: string },
): Participant => ({
  person: { personId: USER },
  periods,
  ...(outcome && {
    outcome: {
      text: outcome.text,
      at: T1,
      ...(outcome.by && { by: { personId: outcome.by } }),
    },
  }),
});
const half = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentRecord.half(stored(status, extra), ids);
const read = (
  record: StudentRecordState,
  person?: Participant,
): StudentState => {
  const it = new StudentRecord(record, person).read();
  if (it.state === undefined) throw new Error(`не прочитано: ${it.problem}`);
  return it.state;
};

const one: StudentStay = { from: T0, came: 'self', periodId: P1 };
const away: StudentStay = { ...one, gone: { at: LEFT, by: 'self' } };

describe('StudentRecord: туда и обратно', () => {
  const active = { activeSince: T0, steps: [issued(STEP_1, T0)] };
  const byIdle = { at: LEFT, by: 'platform' as const, idleDays: 30 };
  it.each([
    ['заявка', stored('requested'), undefined],
    ['отказ', stored('declined', { declineReason: 'мест нет' }), undefined],
    [
      'зачислен',
      stored('enrolled', { stays: [one] }),
      participant([came(P1, T0)]),
    ],
    [
      'учится',
      stored('active', { ...active, stays: [one] }),
      participant([came(P1, T0)]),
    ],
    [
      'ушёл сам',
      stored('abandoned', {
        abandonDetails: { who: 'self', cause: 'voluntary' },
        stays: [away],
      }),
      participant([came(P1, T0, 'joined', gone(LEFT))]),
    ],
    [
      'перестал учиться',
      stored('abandoned', {
        abandonDetails: { who: 'platform', cause: 'inactivity' },
        stays: [{ ...one, gone: byIdle }],
      }),
      participant([came(P1, T0, 'joined', gone(LEFT, 'ended'))]),
    ],
    [
      'вернулся',
      stored('active', {
        ...active,
        stays: [away, { from: BACK, came: 'accepted', periodId: P2 }],
      }),
      participant([
        came(P1, T0, 'joined', gone(LEFT)),
        came(P2, BACK, 'added'),
      ]),
    ],
    ...(['advanced', 'not_advanced', 'unfinished'] as const).map(
      (status) =>
        [
          `исход ${status}`,
          stored(status, { stays: [one], completedAt: T1, outcomeBy: MENTOR }),
          participant([came(P1, T0)], {
            text: StudentArDef.statuses[status].label,
            by: MENTOR,
          }),
        ] as const,
    ),
  ] satisfies (readonly [string, StudentState, Participant | undefined])[])(
    '%s',
    (_, state, person) => {
      const record = StudentRecord.half(state, ids);
      expect(v.parse(StudentRecordState, record)).toEqual(record);
      expect(read(record, person)).toEqual(state);
    },
  );

  it('того, что хранит polis, в половине нет', () => {
    const record = half('advanced', { stays: [away], outcomeBy: MENTOR });
    expect(record).not.toHaveProperty('status');
    expect(record).not.toHaveProperty('outcomeBy');
    expect(record.stays).toEqual([{ periodId: P1, from: T0, goneAt: LEFT }]);
  });

  it('прежняя запись без периодов: период восстановлен, id — по формуле', () => {
    const record = half('active');
    expect(record.stays).toEqual([{ periodId: `${STUDENT}:${T0}`, from: T0 }]);
  });
});

describe('StudentRecord: чья правда', () => {
  it('закончили в самом polis — ушёл, день из polis', () => {
    const record = half('active', { stays: [one] });
    const day = { day: '2026-06-04' };
    const ended = { ...gone(LEFT, 'ended'), happened: day };
    const state = read(record, participant([came(P1, T0, 'joined', ended)]));
    expect(state.status).toBe('abandoned');
    expect(state.abandonDetails).toEqual({ who: 'mentor', cause: 'by_mentor' });
    expect(state.stays?.[0]?.gone).toEqual({
      at: Date.UTC(2026, 5, 4),
      by: 'mentor',
    });
  });

  it('ушёл сам в самом polis — причина своя', () => {
    const record = half('active', { stays: [one] });
    const person = participant([came(P1, T0, 'joined', gone(LEFT))]);
    expect(read(record, person)).toMatchObject({
      status: 'abandoned',
      abandonDetails: { who: 'self', cause: 'voluntary' },
      stays: [{ gone: { at: LEFT + LAG, by: 'self' } }],
    });
  });

  it('принят в члены полиса — продолжает учиться', () => {
    const record = half('active', { stays: [one] });
    const person = participant([
      came(P1, T0, 'joined', gone(LEFT, 'accepted')),
    ]);
    expect(read(record, person).status).toBe('active');
  });

  it('исход сменили в polis — читаем новый и его автора', () => {
    const record = half('advanced', { stays: [one], outcomeBy: MENTOR });
    const person = participant([came(P1, T0)], {
      text: 'Не пройден',
      by: USER,
    });
    expect(read(record, person)).toMatchObject({
      status: 'unfinished',
      outcomeBy: USER,
    });
  });

  it('исход важнее ухода: поставлен после конца участия', () => {
    const record = half('advanced', { stays: [away] });
    const person = participant([came(P1, T0, 'joined', gone(LEFT))], {
      text: 'Пройден',
    });
    expect(read(record, person).status).toBe('advanced');
  });

  it('итог чужими словами — не исход школы: учится, и это замечено', () => {
    const record = half('active', { stays: [one] });
    const person = participant([came(P1, T0)], { text: 'Молодец' });
    const result = new StudentRecord(record, person).read();
    expect(result.state?.status).toBe('active');
    expect(result.problem).toBe('foreign_outcome');
  });

  it('периода в polis нет — запись не отдаётся', () => {
    const record = half('active', { stays: [one] });
    expect(new StudentRecord(record, undefined).read()).toEqual({
      problem: 'no_period',
    });
    const other = participant([came(P2, T0)]);
    expect(new StudentRecord(record, other).read()).toEqual({
      problem: 'no_period',
    });
  });

  it('чужой итог у заявки ничего не меняет', () => {
    const person = participant([came(P2, T0)], { text: 'Пройден' });
    expect(read(half('requested'), person).status).toBe('requested');
    const words = participant([came(P2, T0)], { text: 'Молодец' });
    const result = new StudentRecord(half('requested'), words).read();
    expect(result.problem).toBeUndefined();
  });
});

describe('StudentRecord: пока «начато», запись прежняя', () => {
  const begun = { at: BACK, calledAt: BACK, by: MENTOR };
  it.each(['drop', 'abandon'] as const)(
    '%s: в polis уже ушёл, в школе ещё учится',
    (action) => {
      const record = half('active', {
        stays: [one],
        begun: { ...begun, action },
      });
      const person = participant([came(P1, T0, 'joined', gone(LEFT))]);
      const state = read(record, person);
      expect(state.status).toBe('active');
      expect(state.stays).toEqual([one]);
    },
  );

  it.each([
    ['approve', 'requested', []],
    ['reinstate', 'abandoned', [away]],
    ['reenroll', 'abandoned', [away]],
  ] as const)('%s: в polis новый период уже есть', (action, status, stays) => {
    const record = half(status, {
      stays: [...stays],
      begun: { ...begun, action, periodId: P2 },
    });
    const past = came(P1, T0, 'joined', gone(LEFT));
    const state = read(
      record,
      participant([...(stays.length > 0 ? [past] : []), came(P2, BACK)]),
    );
    expect(state.status).toBe(status);
    expect(state.stays ?? []).toHaveLength(stays.length);
  });

  it('смена исхода: в polis уже новый, виден прежний', () => {
    const record = half('advanced', {
      stays: [one],
      outcomeBy: MENTOR,
      begun: {
        ...begun,
        action: 'markUnfinished',
        was: { status: 'advanced', by: MENTOR },
      },
    });
    const person = participant([came(P1, T0)], {
      text: 'Не пройден',
      by: USER,
    });
    expect(read(record, person)).toMatchObject({
      status: 'advanced',
      outcomeBy: MENTOR,
    });
  });

  it('новая запись читается, хотя polis её периода ещё не знает', () => {
    const record = half('enrolled', {
      stays: [one],
      begun: { ...begun, action: 'enroll', periodId: P1 },
    });
    expect(read(record).status).toBe('enrolled');
  });
});
