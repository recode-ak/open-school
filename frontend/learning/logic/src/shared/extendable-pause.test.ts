import { describe, expect, test } from 'bun:test';
import type { PauseState } from '@o-scl/domain/stream/contract';
import { ExtendablePause } from './extendable-pause';

// Продлеваемая пауза — одно правило для экранов учёбы (хаб и экран срока):
// при `offer: 'extend'` продлевается идущая, иначе последняя — она кончилась
// сегодня (правило дня — у домена, в `offer`); чем кончилась — занятием или
// сроком. Другой `offer` — продлевать нечего.

const UNTIL = Date.UTC(2026, 11, 23, 19);
const LAST_UNTIL = Date.UTC(2026, 11, 30, 19);

const BASE = { count: 1, days: 7, termDays: 30, leftDays: 23 } as const;

const CURRENT: NonNullable<PauseState['current']> = {
  lastDay: '2026-12-23',
  until: UNTIL,
  number: 2,
  extensions: 0,
};

/** Последняя пауза по 30 дек., кончилась `endedBy`. */
const lastEndedBy = (
  endedBy: NonNullable<PauseState['last']>['endedBy'],
): NonNullable<PauseState['last']> => ({
  lastDay: '2026-12-30',
  until: LAST_UNTIL,
  endedAt: Date.UTC(2026, 11, 17, 6),
  endedBy,
});

describe('продлеваемая пауза', () => {
  test('идущая — она, без «чем кончилась», даже если последняя кончилась занятием', () => {
    const pause: PauseState = {
      ...BASE,
      current: CURRENT,
      last: lastEndedBy('study'),
      offer: 'extend',
    };

    expect(ExtendablePause.of(pause)).toEqual({
      lastDay: '2026-12-23',
      until: UNTIL,
    });
  });

  test('идущей нет — последняя, кончилась занятием', () => {
    const pause: PauseState = {
      ...BASE,
      last: lastEndedBy('study'),
      offer: 'extend',
    };

    expect(ExtendablePause.of(pause)).toEqual({
      ended: 'study',
      lastDay: '2026-12-30',
      until: LAST_UNTIL,
    });
  });

  test('идущей нет — последняя, кончилась сроком', () => {
    const pause: PauseState = {
      ...BASE,
      last: lastEndedBy('term'),
      offer: 'extend',
    };

    expect(ExtendablePause.of(pause)).toEqual({
      ended: 'term',
      lastDay: '2026-12-30',
      until: LAST_UNTIL,
    });
  });

  test.each(['new', 'none'] as const)(
    'offer %s — продлевать нечего, хоть последняя и кончилась занятием',
    (offer) => {
      const pause: PauseState = {
        ...BASE,
        last: lastEndedBy('study'),
        offer,
      };

      expect(ExtendablePause.of(pause)).toBeUndefined();
    },
  );

  test('offer extend без идущей и последней — продлевать нечего', () => {
    expect(ExtendablePause.of({ ...BASE, offer: 'extend' })).toBeUndefined();
  });
});
