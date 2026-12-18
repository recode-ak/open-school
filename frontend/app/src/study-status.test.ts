import { describe, expect, test } from 'bun:test';
import type { StudyRecordStateName } from '@o-scl/ui';
import { StudyStatus } from './study-status';

// Положение учёбы живой записи по её состоянию и карточке прогресса: «ждёт
// итога» важнее отставания; у итога, выбывшего и не начавшего учёбу статуса
// нет; причину отставания (без занятий или темп) называет домен, порогов здесь
// нет; последнее занятие — только при учёбе и только если занятия были: часы —
// с последнего занятия, а не с активности простоя. Пауза (SC-12, К-5, К-11):
// на паузе — «на паузе по …» без дней и темпа; паузы в потоке — у любой записи,
// где они были; начало счёта дней — когда счёт не от последнего занятия (К-5а).

type Card = Parameters<typeof StudyStatus.of>[1];
type Pause = Parameters<typeof StudyStatus.of>[2];

const card = (extra: Partial<Card> = {}): Card => ({
  lagLevel: 'on_track',
  hoursSinceLastActivity: 72,
  hoursSinceLastStudy: 72,
  idleFromStudy: false,
  ...extra,
});
/** Пауз в потоке не было. */
const NO_PAUSE: Pause = { count: 0, days: 0, termDays: 30 };
/** Две паузы, 18 дн. из 30, идущая — по 27 мая. */
const PAUSED: Pause = {
  count: 2,
  days: 18,
  termDays: 30,
  current: { lastDay: '2026-05-27' },
};
const MAY_13 = Date.UTC(2026, 4, 13, 4);

describe('статус учёбы', () => {
  test.each([
    ['в темпе', card(), { kind: 'onTrack' }, { hours: 72 }],
    [
      'без занятий по причине домена: дни округлены',
      card({
        lagLevel: 'lagging',
        lagReason: 'idle',
        hoursSinceLastActivity: 100,
        hoursSinceLastStudy: 100,
      }),
      { kind: 'idle', days: 4 },
      { hours: 100 },
    ],
    [
      'темп ниже группы: дней нет',
      card({
        lagLevel: 'lagging',
        lagReason: 'pace',
        hoursSinceLastActivity: 60,
        hoursSinceLastStudy: 60,
      }),
      { kind: 'slowPace' },
      { hours: 60 },
    ],
    [
      'отстающий без причины — темп ниже группы',
      card({
        lagLevel: 'lagging',
        hoursSinceLastActivity: 60,
        hoursSinceLastStudy: 60,
      }),
      { kind: 'slowPace' },
      { hours: 60 },
    ],
    [
      'долго без занятий',
      card({
        lagLevel: 'critical',
        hoursSinceLastActivity: 216,
        hoursSinceLastStudy: 216,
      }),
      { kind: 'longIdle', days: 9 },
      { hours: 216 },
    ],
  ] as const)('учится, %s', (_title, input, status, lastActivity) => {
    expect(StudyStatus.of('studying', input, NO_PAUSE)).toEqual({
      status,
      lastActivity,
    });
  });

  test('на паузе: «на паузе по» без дней и темпа при любом отставании; паузы в потоке и последнее занятие', () => {
    const data = StudyStatus.of(
      'studying',
      card({ lagLevel: 'critical', hoursSinceLastActivity: 216 }),
      PAUSED,
    );

    expect(data).toEqual({
      status: { kind: 'paused', lastDay: '2026-05-27' },
      pauses: { count: 2, days: 18, termDays: 30 },
      lastActivity: { hours: 72 },
    });
  });

  test.each([
    ['lagging', 'idle', 'idle'],
    ['critical', undefined, 'longIdle'],
  ] as const)(
    'без занятий (%s): начало счёта — когда счёт не от последнего занятия; пауза в простое — её последний день',
    (lagLevel, lagReason, kind) => {
      const data = StudyStatus.of(
        'studying',
        card({
          lagLevel,
          ...(lagReason === undefined ? {} : { lagReason }),
          hoursSinceLastActivity: 120,
          idleFrom: MAY_13,
          idleFromStudy: true,
          pauseInIdleLastDay: '2026-05-27',
        }),
        NO_PAUSE,
      );

      expect(data.status).toEqual({
        kind,
        days: 5,
        from: MAY_13,
        pauseLastDay: '2026-05-27',
      });
    },
  );

  test('счёт от последнего занятия — начала счёта нет', () => {
    const data = StudyStatus.of(
      'studying',
      card({
        lagLevel: 'lagging',
        lagReason: 'idle',
        hoursSinceLastActivity: 120,
        idleFrom: MAY_13,
        idleFromStudy: false,
      }),
      NO_PAUSE,
    );

    expect(data.status).toEqual({ kind: 'idle', days: 5 });
  });

  test('занятий не было — последнего занятия нет, хотя часы простоя идут (шаг выдан), статус остаётся', () => {
    const data = StudyStatus.of(
      'studying',
      card({ hoursSinceLastActivity: 5, hoursSinceLastStudy: undefined }),
      NO_PAUSE,
    );

    expect(data).toEqual({ status: { kind: 'onTrack' } });
  });

  test('вернулся в поток: последнее занятие — с занятия, а не с возврата', () => {
    const data = StudyStatus.of(
      'studying',
      card({ hoursSinceLastActivity: 5, hoursSinceLastStudy: 400 }),
      NO_PAUSE,
    );

    expect(data).toEqual({
      status: { kind: 'onTrack' },
      lastActivity: { hours: 400 },
    });
  });

  test('программа пройдена: «ждёт итога» важнее отставания, последнее занятие остаётся', () => {
    const data = StudyStatus.of(
      'programDone',
      card({
        lagLevel: 'critical',
        hoursSinceLastActivity: 216,
        hoursSinceLastStudy: 216,
      }),
      NO_PAUSE,
    );

    expect(data).toEqual({
      status: { kind: 'awaitsOutcome' },
      lastActivity: { hours: 216 },
    });
  });

  test('программа пройдена на паузе: «ждёт итога» сильнее паузы, паузы в потоке остаются', () => {
    const data = StudyStatus.of('programDone', card(), PAUSED);

    expect(data).toEqual({
      status: { kind: 'awaitsOutcome' },
      pauses: { count: 2, days: 18, termDays: 30 },
      lastActivity: { hours: 72 },
    });
  });

  const NO_STATUS: StudyRecordStateName[] = [
    'waiting',
    'advanced',
    'notAdvanced',
    'unfinished',
    'left',
    'requested',
    'declined',
  ];

  test.each(NO_STATUS)(
    'запись %s: статуса и последнего занятия нет, как бы давно ни была активность',
    (state) => {
      const data = StudyStatus.of(
        state,
        card({ lagLevel: 'critical', hoursSinceLastActivity: 216 }),
        NO_PAUSE,
      );

      expect(data).toEqual({});
    },
  );

  test.each(['advanced', 'left'] as const)(
    'запись %s с паузами в потоке: статуса нет, паузы в потоке — есть (К-11)',
    (state) => {
      const data = StudyStatus.of(state, card(), {
        count: 1,
        days: 7,
        termDays: 30,
      });

      expect(data).toEqual({ pauses: { count: 1, days: 7, termDays: 30 } });
    },
  );
});
