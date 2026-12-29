import { describe, expect, test } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import type { StudyStatusData } from './study-status.types';
import { StudyStatusLines } from './study-status-lines';

// Слова строк записи: итог, причина ухода, положение учёбы, паузы в потоке и
// последнее занятие. Что показывать, решает код экрана; здесь — слова и
// формат дней, дат и часов. Причина ухода выбирается признаками исхода записи,
// которые отдаёт домен: «не начинал» сильнее причины, нет признаков — «Учёба в
// потоке закончилась». У записи не в уходе признаки ничего не меняют. «Пауза»
// значит только паузу (SC-12, SC-14): простой — «Без занятий», начало счёта и
// пауза в простое — приставками (К-5а); даты строк — без точки конца фразы.

const ZONE = LocalZone.of('Asia/Oral');
const NONE: StudyStatusData = {};
const lines = (
  state: Parameters<typeof StudyStatusLines.of>[0],
  data: StudyStatusData,
  signs: readonly string[] = [],
) => StudyStatusLines.of(state, data, signs, ZONE);

describe('строка выбывшего — причина ухода по признакам исхода', () => {
  test.each([
    [['left_voluntarily'], '🚪 Покинул учёбу'],
    [['stopped_studying'], '🚪 Перестал учиться'],
    [['never_started'], '🚪 Не начинал'],
    [['never_started', 'left_voluntarily'], '🚪 Не начинал'],
    [['never_started', 'stopped_studying'], '🚪 Не начинал'],
    [[], '🚪 Учёба в потоке закончилась'],
  ] as const)('признаки %j — «%s»', (signs, line) => {
    expect(lines('left', NONE, signs)).toEqual([line]);
  });

  test('у записи не в уходе признаки ничего не меняют: итог и учёба называются по состоянию', () => {
    expect(lines('advanced', NONE, ['passed'])).toEqual(['✅ Модуль пройден']);
    expect(
      lines('studying', { status: { kind: 'onTrack' } }, ['left_voluntarily']),
    ).toEqual(['🏃 Учёба идёт в темпе']);
  });
});

describe('строка итога записи', () => {
  test.each([
    ['advanced', '✅ Модуль пройден'],
    ['notAdvanced', '🟡 Модуль пройден, но не освоен'],
    ['unfinished', '❌ Модуль не пройден'],
  ] as const)('%s — «%s»', (state, line) => {
    expect(lines(state, NONE)).toEqual([line]);
  });

  test.each(['studying', 'waiting', 'programDone'] as const)(
    'запись %s без статуса и занятия — строк нет',
    (state) => {
      expect(lines(state, NONE)).toEqual([]);
    },
  );
});

const MAY_13 = Date.UTC(2026, 4, 13, 4);

describe('строка положения учёбы', () => {
  test.each([
    [{ kind: 'onTrack' }, '🏃 Учёба идёт в темпе'],
    [{ kind: 'idle', days: 5 }, '⚠️ Без занятий: 5 дн.'],
    [{ kind: 'slowPace' }, '⚠️ Темп ниже, чем у группы'],
    [{ kind: 'longIdle', days: 9 }, '🛑 Без занятий: 9 дн.'],
    [{ kind: 'awaitsOutcome' }, '⏳ Программа пройдена, ждёт итога'],
    [{ kind: 'paused', lastDay: '2026-05-27' }, '⏸ На паузе по 27 мая'],
    [{ kind: 'paused', lastDay: '2026-12-30' }, '⏸ На паузе по 30 дек.'],
    [
      { kind: 'idle', days: 5, from: MAY_13 },
      '⚠️ Без занятий: 5 дн.; счёт — с 13 мая',
    ],
    [
      { kind: 'longIdle', days: 12, pauseLastDay: '2026-05-27' },
      '🛑 Без занятий: 12 дн., не считая паузы по 27 мая',
    ],
    [
      {
        kind: 'longIdle',
        days: 12,
        from: MAY_13,
        pauseLastDay: '2026-05-27',
      },
      '🛑 Без занятий: 12 дн., не считая паузы по 27 мая; счёт — с 13 мая',
    ],
  ] as const)('%j — «%s»', (status, line) => {
    expect(lines('studying', { status })).toEqual([line]);
  });
});

describe('паузы в потоке', () => {
  const PAUSES = { count: 2, days: 18, termDays: 30 };
  const PAUSES_LINE = '⏸ Паузы в потоке: 2, использ. 18 дн. из 30';

  test('строка — после положения, до последнего занятия', () => {
    expect(
      lines('studying', {
        status: { kind: 'paused', lastDay: '2026-05-27' },
        pauses: PAUSES,
        lastActivity: { hours: 72 },
      }),
    ).toEqual([
      ...lines('studying', {
        status: { kind: 'paused', lastDay: '2026-05-27' },
      }),
      PAUSES_LINE,
      ...lines('studying', { lastActivity: { hours: 72 } }),
    ]);
  });

  test('у выбывшего — после причины ухода (К-11)', () => {
    expect(lines('left', { pauses: PAUSES }, ['left_voluntarily'])).toEqual([
      ...lines('left', NONE, ['left_voluntarily']),
      PAUSES_LINE,
    ]);
  });
});

describe('последнее занятие', () => {
  test.each([
    [0, 'только что'],
    [0.9, 'только что'],
    [1, '1 ч. назад'],
    [5, '5 ч. назад'],
    [23, '23 ч. назад'],
    [24, '1 дн. назад'],
    [72, '3 дн. назад'],
    [100, '4 дн. назад'],
    [47, '1 дн. назад'],
    [110, '4 дн. назад'],
  ] as const)('%s ч назад — «📅 Последнее занятие: %s»', (hours, ago) => {
    expect(lines('studying', { lastActivity: { hours } })).toEqual([
      `📅 Последнее занятие: ${ago}`,
    ]);
  });

  test('порядок: итог или причина, положение, последнее занятие', () => {
    expect(
      lines('studying', {
        status: { kind: 'onTrack' },
        lastActivity: { hours: 72 },
      }),
    ).toEqual([
      ...lines('studying', { status: { kind: 'onTrack' } }),
      ...lines('studying', { lastActivity: { hours: 72 } }),
    ]);
  });
});

describe('строка «Статус» карточки — headline', () => {
  test.each([
    ['studying', [], '📚 идёт учёба'],
    ['waiting', [], '⏳ ждёт старта потока'],
    ['programDone', [], '⏳ программа пройдена, ждёт итога'],
    ['advanced', [], '✅ Модуль пройден'],
    ['left', ['left_voluntarily'], '🚪 Покинул учёбу'],
  ] as const)('%s %j — «%s»', (state, signs, line) => {
    expect(StudyStatusLines.headline(state, signs)).toBe(line);
  });

  test.each([
    ['2026-05-27', '⏸ на паузе по 27 мая'],
    ['2026-12-30', '⏸ на паузе по 30 дек.'],
  ] as const)('учится на паузе по %s — «%s»', (lastDay, line) => {
    expect(
      StudyStatusLines.headline('studying', [], { kind: 'paused', lastDay }),
    ).toBe(line);
  });

  test('заявка статуса не имеет', () => {
    expect(StudyStatusLines.headline('requested', [])).toBeUndefined();
  });
});

describe('строки под «Статусом» — details', () => {
  test('положение, паузы в потоке и занятие как в of, «ждёт итога» не повторяется', () => {
    const data: StudyStatusData = {
      status: { kind: 'idle', days: 4 },
      pauses: { count: 1, days: 7, termDays: 30 },
      lastActivity: { hours: 96 },
    };
    expect(StudyStatusLines.details(data, ZONE)).toEqual(
      lines('studying', data),
    );
    expect(
      StudyStatusLines.details({ status: { kind: 'awaitsOutcome' } }, ZONE),
    ).toEqual([]);
  });

  test('на паузе строки положения нет — пауза названа в «Статусе»', () => {
    const pauses = { count: 1, days: 7, termDays: 30 };
    expect(
      StudyStatusLines.details(
        {
          status: { kind: 'paused', lastDay: '2026-05-27' },
          pauses,
          lastActivity: { hours: 96 },
        },
        ZONE,
      ),
    ).toEqual(lines('studying', { pauses, lastActivity: { hours: 96 } }));
  });
});
