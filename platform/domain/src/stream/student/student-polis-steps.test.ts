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

const POLIS = '10000000-0000-4000-8000-000000000002';
const PERIOD = '77777777-7777-4777-8777-777777777777';
const OLD = '66666666-6666-4666-8666-666666666666';
const AT = T0 + DAY;
const happened = { day: '2026-06-02' };

const steps = (
  ar: StudentAr,
  { organizers = [MENTOR], isEnrollmentOpen = true } = {},
) =>
  new StudentPolisSteps({
    ids: { polisId: POLIS, periodId: () => 'по формуле' },
    organizers: new Set(organizers),
    isEnrollmentOpen,
  }).of(ar);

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

describe('StudentPolisSteps', () => {
  it('ничего не начато — шагов нет', () => {
    expect(steps(studying())).toEqual([]);
  });

  it('записался: набор открыт — вступает сам', () => {
    expect(steps(expectOk(StudentAr.createBegun(input, PERIOD, AT)))).toEqual([
      {
        name: 'joinPolis',
        by: USER,
        input: { polisId: POLIS, periodId: PERIOD, happened },
      },
    ]);
  });

  it('записался снова, а набор в polis закрыт — добавляет приложение', () => {
    const ar = left();
    expectOk(ar.begin('reenroll', { by: USER, periodId: PERIOD }, AT));
    expect(steps(ar, { isEnrollmentOpen: false })).toEqual([
      {
        name: 'addParticipant',
        input: {
          polisId: POLIS,
          personId: USER,
          periodId: PERIOD,
          happened,
          basis: 'Записался сам, пока шёл набор',
        },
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

  it('не ментор потока сначала входит в полис; решающий шаг — последний', () => {
    const ar = StudentAr.restore(stored('requested'));
    expectOk(ar.begin('approve', { by: OTHER_MENTOR, periodId: PERIOD }, AT));
    const [enter, last] = steps(ar);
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

  it('период без своего id — id по формуле', () => {
    const ar = studying([{ from: T0, came: 'self' }]);
    expectOk(ar.begin('drop', { by: USER }, AT));
    expect(steps(ar)[0]?.input).toMatchObject({ periodId: 'по формуле' });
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
});
