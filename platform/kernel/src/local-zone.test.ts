import { describe, expect, test } from 'bun:test';
import { LocalZone } from './local-zone';

const zone = LocalZone.of('Asia/Oral');

/** Тест-метка: UTC-момент из ISO-строки. */
const utc = (iso: string) => Date.parse(iso);

describe('LocalZone Asia/Oral — Уральск, UTC+5', () => {
  test('10:00 местного ↔ 05:00Z (ввод)', () => {
    expect(zone.parseLocal('2026-09-17T10:00')).toBe(
      utc('2026-09-17T05:00:00.000Z'),
    );
  });

  test('05:00Z ↔ 10:00 местного (вывод)', () => {
    const at = utc('2026-09-17T05:00:00.000Z');
    expect(zone.formatTime(at)).toBe('10:00 (UTC+5)');
    expect(zone.formatDate(at)).toBe('17.09.2026');
    expect(zone.formatInput(at)).toBe('2026-09-17T10:00');
  });

  test('граница суток: 18:59Z — 23:59, 19:00Z — уже следующий день', () => {
    expect(zone.formatInput(utc('2026-09-05T18:59:00.000Z'))).toBe(
      '2026-09-05T23:59',
    );
    expect(zone.formatInput(utc('2026-09-05T19:00:00.000Z'))).toBe(
      '2026-09-06T00:00',
    );
  });

  test('dayOf — местный календарный день `YYYY-MM-DD`: 18:59Z ещё 05.09, 19:00Z уже 06.09', () => {
    expect(zone.dayOf(utc('2026-09-05T18:59:00.000Z'))).toBe('2026-09-05');
    expect(zone.dayOf(utc('2026-09-05T19:00:00.000Z'))).toBe('2026-09-06');
  });

  test('formatShortDate — «день месяц.» без года и без нулей: 8 дек.', () => {
    expect(zone.formatShortDate(utc('2026-12-08T09:35:00.000Z'))).toBe(
      '8 дек.',
    );
  });

  test('formatShortDate по зоне: 18:59Z — ещё 5 сент., 19:00Z — уже 6 сент.', () => {
    expect(zone.formatShortDate(utc('2026-09-05T18:59:00.000Z'))).toBe(
      '5 сент.',
    );
    expect(zone.formatShortDate(utc('2026-09-05T19:00:00.000Z'))).toBe(
      '6 сент.',
    );
  });

  test('formatDate/formatTime дополняют нулями', () => {
    const at = utc('2026-01-02T00:05:00.000Z');
    expect(zone.formatDate(at)).toBe('02.01.2026');
    expect(zone.formatTime(at)).toBe('05:05 (UTC+5)');
  });
});

describe('LocalZone.parseLocal', () => {
  test('дата без времени — полночь местного (19:00Z предыдущих суток)', () => {
    expect(zone.parseLocal('2026-09-01')).toBe(utc('2026-08-31T19:00:00.000Z'));
  });

  for (const bad of [
    '2026-02-31',
    '2026-09-01T25:00',
    '2026-09-01T14:00Z',
    '2026-09-01 14:00',
    ' 2026-09-01',
  ]) {
    test(`невалидный ввод «${bad}» → undefined`, () => {
      expect(zone.parseLocal(bad)).toBeUndefined();
    });
  }
});

describe('LocalZone — другие зоны вместо произвольного смещения', () => {
  test('UTC: местное равно UTC', () => {
    const utcZone = LocalZone.of('UTC');
    expect(utcZone.parseLocal('2026-09-17T10:00')).toBe(
      utc('2026-09-17T10:00:00.000Z'),
    );
    expect(utcZone.formatTime(utc('2026-09-17T10:00:00.000Z'))).toBe(
      '10:00 (UTC)',
    );
  });
});

describe('LocalZone Europe/Berlin — летнее время', () => {
  const berlin = LocalZone.of('Europe/Berlin');

  test('зимой (январь) UTC+1', () => {
    const at = utc('2026-01-15T11:00:00.000Z');
    expect(berlin.parseLocal('2026-01-15T12:00')).toBe(at);
    expect(berlin.formatInput(at)).toBe('2026-01-15T12:00');
    expect(berlin.offsetLabel(at)).toBe('UTC+1');
  });

  test('летом (июль) UTC+2', () => {
    const at = utc('2026-07-15T10:00:00.000Z');
    expect(berlin.parseLocal('2026-07-15T12:00')).toBe(at);
    expect(berlin.formatInput(at)).toBe('2026-07-15T12:00');
    expect(berlin.offsetLabel(at)).toBe('UTC+2');
  });

  test('несуществующее местное время (скачок вперёд) → undefined', () => {
    expect(berlin.parseLocal('2026-03-29T02:30')).toBeUndefined();
  });

  test('неоднозначное местное время (перевод назад) — ранний момент, ещё UTC+2', () => {
    expect(berlin.parseLocal('2026-10-25T02:30')).toBe(
      utc('2026-10-25T00:30:00.000Z'),
    );
  });
});

describe('LocalZone — подпись смещения', () => {
  const at = utc('2026-09-17T12:00:00.000Z');

  test('Asia/Kolkata → UTC+5:30', () => {
    expect(LocalZone.of('Asia/Kolkata').offsetLabel(at)).toBe('UTC+5:30');
  });

  test('отрицательное смещение — ASCII-минус', () => {
    expect(LocalZone.of('America/Sao_Paulo').offsetLabel(at)).toBe('UTC-3');
  });
});

describe('LocalZone.of', () => {
  test('неизвестная зона — бросает Error', () => {
    expect(() => LocalZone.of('Mars/Base')).toThrow(Error);
  });

  test('name — выход схемы: регистр как в базе IANA', () => {
    expect(LocalZone.of('asia/oral').name).toBe('Asia/Oral');
  });
});

describe('LocalZone.shortDay — день школы для текста', () => {
  test('«ГГГГ-ММ-ДД» → «23 дек.» — тот же вид, что formatShortDate', () => {
    expect(LocalZone.shortDay('2026-12-23')).toBe('23 дек.');
    expect(LocalZone.shortDay('2026-12-23')).toBe(
      LocalZone.of('UTC').formatShortDate(utc('2026-12-23T00:00:00.000Z')),
    );
  });

  test('месяц без сокращения — без точки: «27 мая»', () => {
    expect(LocalZone.shortDay('2027-05-27')).toBe('27 мая');
  });

  test('не день школы — бросает ошибку с этим значением', () => {
    expect(() => LocalZone.shortDay('23.12.2026')).toThrow(
      'Не день школы: «23.12.2026»',
    );
  });
});

describe('LocalZone.formatDayTime — день словом и час', () => {
  test.each([
    ['2027-01-02T09:00:00.000Z', '2 января, 14:00'],
    ['2026-12-31T19:05:00.000Z', '1 января, 00:05'],
  ])('%s в Уральске — «%s»', (at, shown) => {
    expect(zone.formatDayTime(utc(at))).toBe(shown);
  });
});

describe('LocalZone.longDay — день школы с полным месяцем', () => {
  test.each([
    ['2026-12-29', '29 декабря'],
    ['2027-05-01', '1 мая'],
  ])('«%s» → «%s»: без года и без нуля впереди', (day, text) => {
    expect(LocalZone.longDay(day)).toBe(text);
  });

  test('не день школы — бросает ошибку с этим значением', () => {
    expect(() => LocalZone.longDay('29.12.2026')).toThrow(
      'Не день школы: «29.12.2026»',
    );
  });
});

describe('LocalZone.sentenceEnd — краткая дата в конце фразы', () => {
  test('краткий месяц кончается своей точкой — вторая не ставится', () => {
    expect(LocalZone.sentenceEnd('23 дек.')).toBe('23 дек.');
  });

  test('месяц без сокращения — точка ставится', () => {
    expect(LocalZone.sentenceEnd('27 мая')).toBe('27 мая.');
  });
});
