import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { SchoolDay } from './school-day';

// День школы: пара «календарный день `YYYY-MM-DD` ↔ момент» в зоне школы.
// Домен часов не читает — «сегодня» получает аргументом `at`.
// Asia/Oral — UTC+5 круглый год: полночь местного = 19:00 UTC накануне.

const ORAL = new SchoolDay(LocalZone.of('Asia/Oral'));
const TOKYO = new SchoolDay(LocalZone.of('Asia/Tokyo'));

describe('SchoolDay.startOf — начало дня школы', () => {
  it('день → полночь местного времени зоны школы', () => {
    expect(ORAL.startOf('2026-06-01')).toBe(Date.UTC(2026, 4, 31, 19));
  });

  it.each([
    ['несуществующий день', '2026-02-31'],
    ['месяц 13', '2026-13-01'],
    ['29 февраля в невисокосный год', '2026-02-29'],
    ['дата со временем', '2026-06-01T10:00'],
  ])('%s «%s» — undefined', (_, day) => {
    expect(ORAL.startOf(day)).toBeUndefined();
  });

  it('29 февраля в високосный год — существует', () => {
    expect(ORAL.startOf('2028-02-29')).toBe(Date.UTC(2028, 1, 28, 19));
  });

  it.each([
    ['America/Havana', '2026-03-08', Date.UTC(2026, 2, 8, 5)],
    ['Asia/Beirut', '2026-03-29', Date.UTC(2026, 2, 28, 22)],
  ] as const)(
    '%s: переход на летнее время съел полночь %s — начало дня, а не отказ',
    (zone, day, expected) => {
      const schoolDay = new SchoolDay(LocalZone.of(zone));

      expect(schoolDay.startOf(day)).toBe(expected);
      expect(schoolDay.dayOf(schoolDay.startOf(day) ?? Number.NaN)).toBe(day);
    },
  );

  it('дня в зоне нет вовсе (Pacific/Apia пропустила 30.12.2011) — undefined', () => {
    const apia = new SchoolDay(LocalZone.of('Pacific/Apia'));

    expect(apia.startOf('2011-12-30')).toBeUndefined();
  });
});

describe('SchoolDay.dayOf — день школы по моменту', () => {
  it('20:00 UTC (01:00 местного) — день школы уже следующий, хотя по UTC сутки те же', () => {
    expect(ORAL.dayOf(Date.UTC(2026, 5, 1, 20))).toBe('2026-06-02');
  });

  it('зона школы решает день: один момент — разные дни в Орале и Токио', () => {
    const at = Date.UTC(2026, 5, 1, 16);
    expect(ORAL.dayOf(at)).toBe('2026-06-01');
    expect(TOKYO.dayOf(at)).toBe('2026-06-02');
  });

  it('круг: день → начало → тот же день', () => {
    expect(ORAL.dayOf(ORAL.startOf('2026-12-31') ?? Number.NaN)).toBe(
      '2026-12-31',
    );
  });
});

// Срок удаления темы потока: день завершения + N дней, начало того
// дня по зоне школы. День считает домен, а не UTC: «сегодня» — по `at`.
describe('SchoolDay.startOfDayAfter — начало дня школы через N дней от момента', () => {
  it('день момента + N дней → полночь местного времени того дня', () => {
    // 2026-06-01 10:00 UTC = 15:00 по Уральску → 2026-06-08 → 2026-06-07 19:00 UTC
    expect(ORAL.startOfDayAfter(Date.UTC(2026, 5, 1, 10), 7)).toBe(
      Date.UTC(2026, 5, 7, 19),
    );
  });

  it('день школы, а не UTC: 20:00 UTC — это уже следующий день по Уральску', () => {
    // 2026-06-01 20:00 UTC = 01:00 2026-06-02 → +7 → 2026-06-09
    expect(ORAL.startOfDayAfter(Date.UTC(2026, 5, 1, 20), 7)).toBe(
      Date.UTC(2026, 5, 8, 19),
    );
  });
});

// Срок пересмотра выпускников: день момента + N календарных месяцев,
// начало того дня по зоне школы. Последнее число месяца подрезается.
describe('SchoolDay.startOfDayAfterMonths — начало дня школы через N месяцев от момента', () => {
  it.each([0, 1.5])(
    'срок %p — не положительное целое число месяцев: ошибка, а не молчаливая подмена',
    (months) => {
      expect(() =>
        ORAL.startOfDayAfterMonths(Date.UTC(2026, 5, 1, 10), months),
      ).toThrow();
    },
  );

  it('переход через границу года', () => {
    // 2026-11-15 + 3 → 2027-02-15
    expect(ORAL.startOfDayAfterMonths(Date.UTC(2026, 10, 15, 10), 3)).toBe(
      Date.UTC(2027, 1, 14, 19),
    );
  });

  it('конец месяца подрезается: 31 августа + 6 месяцев → 28 февраля невисокосного года', () => {
    expect(ORAL.startOfDayAfterMonths(Date.UTC(2026, 7, 31, 10), 6)).toBe(
      Date.UTC(2027, 1, 27, 19),
    );
  });

  it('високосный февраль: 31 августа + 6 месяцев → 29 февраля', () => {
    expect(ORAL.startOfDayAfterMonths(Date.UTC(2027, 7, 31, 10), 6)).toBe(
      Date.UTC(2028, 1, 28, 19),
    );
  });

  it('день школы, а не UTC: 20:00 UTC 31 августа — уже 1 сентября по Уральску', () => {
    // 2026-08-31 20:00 UTC = 01:00 2026-09-01 → +6 → 2027-03-01 → 2027-02-28 19:00 UTC
    expect(ORAL.startOfDayAfterMonths(Date.UTC(2026, 7, 31, 20), 6)).toBe(
      Date.UTC(2027, 1, 28, 19),
    );
  });

  it('зона школы решает момент: Токио (UTC+9) — другая полночь того же дня', () => {
    expect(TOKYO.startOfDayAfterMonths(Date.UTC(2026, 5, 1, 10), 6)).toBe(
      Date.UTC(2026, 10, 30, 15),
    );
  });
});

// Номер дня и недели школы: ключи для подсчёта «дней занятий» и «недель».
// Считает зона школы, а не UTC. Неделя — с понедельника; 2026-06-01 — понедельник.

const DAY_MS = 24 * 3_600_000;

describe('SchoolDay.dayNumber — номер дня школы', () => {
  it('число суток от 1970-01-01 по дню школы', () => {
    expect(ORAL.dayNumber(Date.UTC(2026, 5, 1, 12))).toBe(
      Date.UTC(2026, 5, 1) / DAY_MS,
    );
    expect(ORAL.dayNumber(Date.UTC(1970, 0, 1, 12))).toBe(0);
  });

  it('любой момент дня даёт один номер: от полуночи до 23:59:59.999 местного', () => {
    const first = ORAL.dayNumber(Date.UTC(2026, 4, 31, 19));
    const last = ORAL.dayNumber(Date.UTC(2026, 5, 1, 18, 59, 59, 999));

    expect(last).toBe(first);
  });

  it('соседние сутки — соседние номера', () => {
    const monday = ORAL.dayNumber(Date.UTC(2026, 5, 1, 12));
    const tuesday = ORAL.dayNumber(Date.UTC(2026, 5, 2, 12));

    expect(tuesday).toBe(monday + 1);
  });

  it('день школы, а не UTC: 18:30 и 19:30 UTC одних UTC-суток — разные дни по Уральску', () => {
    const before = ORAL.dayNumber(Date.UTC(2026, 5, 1, 18, 30));
    const after = ORAL.dayNumber(Date.UTC(2026, 5, 1, 19, 30));

    expect(after).toBe(before + 1);
  });

  it('граница года: 31 декабря → 1 января — соседние номера', () => {
    const lastDay = ORAL.dayNumber(Date.UTC(2026, 11, 31, 12));
    const firstDay = ORAL.dayNumber(Date.UTC(2027, 0, 1, 12));

    expect(firstDay).toBe(lastDay + 1);
  });

  it('зона школы решает: один момент — разные номера в Орале и Токио', () => {
    const at = Date.UTC(2026, 5, 1, 16);

    expect(TOKYO.dayNumber(at)).toBe(ORAL.dayNumber(at) + 1);
  });
});

describe('SchoolDay.weekNumber — номер недели школы', () => {
  it('понедельник 00:00 и воскресенье 23:59:59.999 местного — одна неделя', () => {
    const monday = ORAL.weekNumber(Date.UTC(2026, 4, 31, 19));
    const sunday = ORAL.weekNumber(Date.UTC(2026, 5, 7, 18, 59, 59, 999));

    expect(sunday).toBe(monday);
  });

  it('пара «воскресенье → понедельник» даёт соседние недели', () => {
    const sunday = ORAL.weekNumber(Date.UTC(2026, 5, 7, 12));
    const monday = ORAL.weekNumber(Date.UTC(2026, 5, 8, 12));

    expect(monday).toBe(sunday + 1);
  });
});

describe('SchoolDay.startOfWeek — начало недели школы', () => {
  it('с понедельника 0:00 по воскресенье 23:59 — один понедельник', () => {
    // Понедельник 1 июня 2026, 00:00 школы
    const monday = Date.UTC(2026, 4, 31, 19);
    const nextMonday = Date.UTC(2026, 5, 7, 19);

    expect(ORAL.startOfWeek(monday)).toBe(monday);
    expect(ORAL.startOfWeek(nextMonday - 1)).toBe(monday);
    expect(ORAL.startOfWeek(nextMonday)).toBe(nextMonday);
  });
});

describe('SchoolDay.lastDayBefore — последний день перед концом срока', () => {
  it('конец срока — начало дня школы: последний день — накануне', () => {
    // 15.06 00:00 школы = 14.06 19:00 UTC
    expect(ORAL.lastDayBefore(Date.UTC(2026, 5, 14, 19))).toBe('2026-06-14');
  });

  it('круг со startOfDayAfter: срок в 14 дней от 1.06 кончается 14.06', () => {
    const until = ORAL.startOfDayAfter(Date.UTC(2026, 5, 1, 10), 14);
    expect(ORAL.lastDayBefore(until)).toBe('2026-06-14');
  });
});

describe('SchoolDay.hourOf — час дня школы', () => {
  it('22:00 дня школы — момент по её зоне, а не по UTC', () => {
    expect(ORAL.hourOf('2026-12-29', 22)).toBe(Date.UTC(2026, 11, 29, 17));
    expect(TOKYO.hourOf('2026-12-29', 22)).toBe(Date.UTC(2026, 11, 29, 13));
  });

  it('в день перевода часов — местные 22:00, а не 22 часа от полуночи', () => {
    // Берлин, 29.03.2026: в сутках 23 часа, вечером смещение уже UTC+2
    const berlin = new SchoolDay(LocalZone.of('Europe/Berlin'));

    expect(berlin.hourOf('2026-03-29', 22)).toBe(Date.UTC(2026, 2, 29, 20));
  });

  it('не день — ошибка кода, бросает', () => {
    expect(() => ORAL.hourOf('29.12.2026', 22)).toThrow('29.12.2026');
  });
});
