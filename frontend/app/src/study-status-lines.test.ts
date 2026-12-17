import { describe, expect, test } from 'bun:test';
import { StudyStatusLines } from './study-status-lines';

// Слова строк записи: итог, причина ухода, положение учёбы и последнее занятие.
// Что показывать, решает код экрана; здесь — слова и формат дней и часов.
// Причина ухода выбирается признаками исхода записи, которые отдаёт домен:
// «не начинал» сильнее причины, нет признаков — «Учёба в потоке закончилась».
// У записи не в уходе признаки ничего не меняют.

describe('строка выбывшего — причина ухода по признакам исхода', () => {
  test.each([
    [['left_voluntarily'], '🚪 Покинул учёбу'],
    [['stopped_studying'], '🚪 Перестал учиться'],
    [['never_started'], '🚪 Не начинал'],
    [['never_started', 'left_voluntarily'], '🚪 Не начинал'],
    [['never_started', 'stopped_studying'], '🚪 Не начинал'],
    [[], '🚪 Учёба в потоке закончилась'],
  ] as const)('признаки %j — «%s»', (signs, line) => {
    expect(StudyStatusLines.of('left', undefined, undefined, signs)).toEqual([
      line,
    ]);
  });

  test('у записи не в уходе признаки ничего не меняют: итог и учёба называются по состоянию', () => {
    expect(
      StudyStatusLines.of('advanced', undefined, undefined, ['passed']),
    ).toEqual(['✅ Модуль пройден']);
    expect(
      StudyStatusLines.of('studying', { kind: 'onTrack' }, undefined, [
        'left_voluntarily',
      ]),
    ).toEqual(['🏃 Учёба идёт в темпе']);
  });
});

describe('строка итога записи', () => {
  test.each([
    ['advanced', '✅ Модуль пройден'],
    ['notAdvanced', '🟡 Модуль пройден, но не освоен'],
    ['unfinished', '❌ Модуль не пройден'],
  ] as const)('%s — «%s»', (state, line) => {
    expect(StudyStatusLines.of(state, undefined, undefined, [])).toEqual([
      line,
    ]);
  });

  test.each(['studying', 'waiting', 'programDone'] as const)(
    'запись %s без статуса и занятия — строк нет',
    (state) => {
      expect(StudyStatusLines.of(state, undefined, undefined, [])).toEqual([]);
    },
  );
});

describe('строка положения учёбы', () => {
  test.each([
    [{ kind: 'onTrack' }, '🏃 Учёба идёт в темпе'],
    [{ kind: 'pause', days: 5 }, '⚠️ Пауза в учёбе: 5 дн.'],
    [{ kind: 'slowPace' }, '⚠️ Темп ниже, чем у группы'],
    [{ kind: 'longPause', days: 9 }, '🛑 Долгая пауза: 9 дн.'],
    [{ kind: 'awaitsOutcome' }, '⏳ Программа пройдена, ждёт итога'],
  ] as const)('%j — «%s»', (status, line) => {
    expect(StudyStatusLines.of('studying', status, undefined, [])).toEqual([
      line,
    ]);
  });
});

describe('последнее занятие', () => {
  test.each([
    [5, '5 ч.'],
    [0.2, '1 ч.'],
    [23, '23 ч.'],
    [24, '1 дн.'],
    [72, '3 дн.'],
    [100, '4 дн.'],
  ] as const)('%s ч назад — «📅 Последнее занятие: %s назад»', (hours, ago) => {
    expect(StudyStatusLines.of('studying', undefined, { hours }, [])).toEqual([
      `📅 Последнее занятие: ${ago} назад`,
    ]);
  });

  test('порядок: итог или причина, положение, последнее занятие', () => {
    expect(
      StudyStatusLines.of('studying', { kind: 'onTrack' }, { hours: 72 }, []),
    ).toEqual([
      ...StudyStatusLines.of('studying', { kind: 'onTrack' }, undefined, []),
      ...StudyStatusLines.of('studying', undefined, { hours: 72 }, []),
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

  test('заявка статуса не имеет', () => {
    expect(StudyStatusLines.headline('requested', [])).toBeUndefined();
  });
});

describe('строки под «Статусом» — details', () => {
  test('положение и занятие как в of, «ждёт итога» не повторяется', () => {
    expect(
      StudyStatusLines.details({ kind: 'pause', days: 4 }, { hours: 96 }),
    ).toEqual([
      ...StudyStatusLines.of(
        'studying',
        { kind: 'pause', days: 4 },
        undefined,
        [],
      ),
      ...StudyStatusLines.of('studying', undefined, { hours: 96 }, []),
    ]);
    expect(
      StudyStatusLines.details({ kind: 'awaitsOutcome' }, undefined),
    ).toEqual([]);
  });
});
