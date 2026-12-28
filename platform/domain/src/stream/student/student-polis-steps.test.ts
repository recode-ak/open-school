import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { StudentAr, StudentArDef } from './student.ar';
import {
  DAY,
  input,
  issued,
  MENTOR,
  OTHER_MENTOR,
  STEP_1,
  stored,
  T0,
  T1,
  USER,
} from './student.fixture';
import type { StudentStay } from './student.state';
import { StudentPolisSteps } from './student-polis-steps';
import type { StreamParticipant } from './student-record.types';

const POLIS = '10000000-0000-4000-8000-000000000002';
const PERIOD = '77777777-7777-4777-8777-777777777777';
const OLD = '66666666-6666-4666-8666-666666666666';
const AT = T0 + DAY;
const happened = { day: '2026-06-02' };

const source = ({ organizers = [MENTOR] } = {}) =>
  new StudentPolisSteps({
    ids: { polisId: POLIS, periodId: () => 'по формуле' },
    organizers: new Set(organizers),
  });
const steps = (ar: StudentAr, options?: { organizers: string[] }) =>
  source(options).of(ar)?.steps;

const stay: StudentStay = { from: T0, came: 'self', periodId: OLD };
const studying = (stays: StudentStay[] = [stay]) =>
  StudentAr.restore(
    stored('active', {
      activeSince: T0,
      steps: [issued(STEP_1, T0)],
      stays,
      lapseWarnings: { studentAt: T0 + 50 * DAY, mentorAt: T0 + 53 * DAY },
    }),
  );
const left = () =>
  StudentAr.restore(
    stored('abandoned', {
      stays: [{ ...stay, gone: { at: T1, by: 'self' } }],
    }),
  );

// Разбор решает по участникам, прошло ли действие, отказ которому дал polis
const came = { at: AT, how: 'joined' } as const;
const gone = { at: AT, how: 'left' } as const;
const isRecorded = (ar: StudentAr, part: Partial<StreamParticipant>) =>
  source().isRecorded(ar, [
    { person: { personId: OTHER_MENTOR }, periods: [] },
    { person: { personId: USER }, periods: [], ...part },
  ]);

describe('StudentPolisSteps', () => {
  it('ничего не начато — плана нет', () => {
    expect(source().of(studying())).toBeUndefined();
  });

  it('завершение шага решает закрытый урок: своих шагов у него нет', () => {
    const ar = studying();
    expectOk(ar.beginStep(STEP_1, AT));

    expect(source().of(ar)).toEqual({ steps: [], decisive: 'closeAppTask' });
  });

  it('решает действие участия, вход ментора перед ним — нет', () => {
    const ar = StudentAr.restore(stored('requested'));
    expectOk(ar.begin('approve', { by: OTHER_MENTOR, periodId: PERIOD }, AT));

    expect(source().of(ar)?.decisive).toBe('addParticipant');
  });

  it.each([
    ['drop', 'leaveParticipation'],
    ['advance', 'setOutcome'],
  ] as const)('%s: решает %s', (action, decisive) => {
    const ar = studying();
    if (action === 'drop') expectOk(ar.begin('drop', { by: USER }, AT));
    else expectOk(ar.beginOutcome('advanced', MENTOR, AT));

    expect(source().of(ar)?.decisive).toBe(decisive);
  });

  it('записался — вступает сам', () => {
    expect(steps(expectOk(StudentAr.createBegun(input, PERIOD, AT)))).toEqual([
      {
        name: 'joinPolis',
        by: USER,
        input: { polisId: POLIS, periodId: PERIOD, happened },
      },
    ]);
  });

  it('записался снова — вступает сам, новым периодом', () => {
    const ar = left();
    expectOk(ar.begin('reenroll', { by: USER, periodId: PERIOD }, AT));
    expect(steps(ar)).toEqual([
      {
        name: 'joinPolis',
        by: USER,
        input: { polisId: POLIS, periodId: PERIOD, happened },
      },
    ]);
  });

  it.each(['approve', 'reinstate'] as const)(
    '%s: добавляет тот, кто решил, и новым периодом',
    (action) => {
      const ar =
        action === 'approve' ? StudentAr.restore(stored('requested')) : left();
      expectOk(ar.begin(action, { by: MENTOR, periodId: PERIOD }, AT));
      expect(steps(ar)).toEqual([
        {
          name: 'addParticipant',
          by: MENTOR,
          input: { polisId: POLIS, personId: USER, periodId: PERIOD, happened },
        },
      ]);
    },
  );

  it('не ментор потока сначала входит в полис; решающий шаг — после входа', () => {
    const ar = StudentAr.restore(stored('requested'));
    expectOk(ar.begin('approve', { by: OTHER_MENTOR, periodId: PERIOD }, AT));
    const [enter, last] = steps(ar) ?? [];
    expect(enter).toEqual({
      name: 'enterPolis',
      by: OTHER_MENTOR,
      input: { polisId: POLIS, basis: 'Ведёт поток вместе с ментором' },
    });
    expect(last).toMatchObject({ name: 'addParticipant', by: OTHER_MENTOR });
  });

  it('ушёл сам — кончается его последний период', () => {
    const ar = studying([
      { ...stay, periodId: PERIOD, gone: { at: T1, by: 'self' } },
      { from: T1, came: 'accepted', periodId: OLD },
    ]);
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(steps(ar, { organizers: [] })).toEqual([
      {
        name: 'leaveParticipation',
        by: USER,
        input: {
          polisId: POLIS,
          periodId: OLD,
          basis: 'Ушёл сам',
          happened,
        },
      },
    ]);
  });

  it('участия у записи нет — шагов нет, план есть', () => {
    const ar = studying([]);
    expectOk(ar.begin('drop', { by: USER }, AT));

    expect(source().of(ar)).toEqual({
      steps: [],
      decisive: 'leaveParticipation',
    });
  });

  it('период без своего id — id по формуле', () => {
    const ar = studying([{ from: T0, came: 'self' }]);
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(steps(ar)?.[0]?.input).toMatchObject({ periodId: 'по формуле' });
  });

  it('перестал учиться — кончает приложение, с числом дней', () => {
    const ar = studying();
    const facts = {
      awaitsOutcome: false,
      streamRunning: true,
      idleTermDays: 30,
    };
    expectOk(ar.beginLapse(T0 + 60 * DAY, facts));
    expect(steps(ar, { organizers: [] })).toEqual([
      {
        name: 'endParticipation',
        input: {
          polisId: POLIS,
          personId: USER,
          periodId: OLD,
          basis: '60 дней без занятий',
          happened: { day: '2026-07-31' },
        },
      },
    ]);
  });

  it.each([
    ['advanced', 'Пройден'],
    ['not_advanced', 'Пройден, но не освоен'],
    ['unfinished', 'Не пройден'],
  ] as const)('исход %s уходит словами «%s»', (outcome, text) => {
    // Слова уже лежат в polis: сменить подпись — потерять прежние исходы
    expect(StudentArDef.statuses[outcome].label).toBe(text);
    const ar = studying();
    expectOk(ar.beginOutcome(outcome, MENTOR, AT));
    expect(steps(ar)).toEqual([
      {
        name: 'setOutcome',
        by: MENTOR,
        input: { polisId: POLIS, personId: USER, outcome: text },
      },
    ]);
  });

  describe('прошло ли действие', () => {
    it('приход — есть ли период с его id', () => {
      const ar = left();
      expectOk(ar.begin('reenroll', { by: USER, periodId: PERIOD }, AT));

      expect(isRecorded(ar, { periods: [{ periodId: PERIOD, came }] })).toBe(
        true,
      );
      expect(isRecorded(ar, { periods: [{ periodId: OLD, came, gone }] })).toBe(
        false,
      );
    });

    it('возврат — есть ли период с его id', () => {
      const ar = left();
      expectOk(ar.begin('reinstate', { by: MENTOR, periodId: PERIOD }, AT));
      const before = { periodId: OLD, came, gone };

      expect(
        isRecorded(ar, { periods: [before, { periodId: PERIOD, came }] }),
      ).toBe(true);
      expect(isRecorded(ar, { periods: [before] })).toBe(false);
    });

    it('перестал учиться — кончен ли последний период', () => {
      const ar = studying();
      const facts = {
        awaitsOutcome: false,
        streamRunning: true,
        idleTermDays: 30,
      };
      expectOk(ar.beginLapse(T0 + 60 * DAY, facts));

      const ended = [{ periodId: OLD, came, gone }];
      expect(isRecorded(ar, { periods: ended })).toBe(true);
      expect(isRecorded(ar, { periods: [{ periodId: OLD, came }] })).toBe(
        false,
      );
    });

    it('вернувшийся уходит снова — прежний конченный период не в счёт', () => {
      const ar = studying([
        { ...stay, gone: { at: T1, by: 'self' } },
        { from: T1, came: 'accepted', periodId: PERIOD },
      ]);
      expectOk(ar.begin('drop', { by: USER }, AT));

      expect(
        isRecorded(ar, {
          periods: [
            { periodId: OLD, came, gone },
            { periodId: PERIOD, came },
          ],
        }),
      ).toBe(false);
    });

    it('уход — кончен ли последний период', () => {
      const ar = studying();
      expectOk(ar.begin('drop', { by: USER }, AT));

      const ended = [{ periodId: OLD, came, gone }];
      expect(isRecorded(ar, { periods: ended })).toBe(true);
      expect(isRecorded(ar, { periods: [{ periodId: OLD, came }] })).toBe(
        false,
      );
    });

    it('исход — тот ли итог стоит', () => {
      const ar = studying();
      expectOk(ar.beginOutcome('advanced', MENTOR, AT));
      const outcome = (text: string) => ({ outcome: { text, at: AT } });

      const { label } = StudentArDef.statuses.advanced;
      expect(isRecorded(ar, outcome(label))).toBe(true);
      expect(isRecorded(ar, outcome('Другой итог'))).toBe(false);
      expect(isRecorded(ar, {})).toBe(false);
    });
  });
});
