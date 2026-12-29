import { describe, expect, test } from 'bun:test';
import type { StreamDaySummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { StreamDaySummaryView } from './stream-day-summary.view';

// Ветки сводки ментору, которых нет в примерах, и предел сообщения: обычные
// сообщения держит снимок (`open-school-bot.preview.test.ts`, `streamDaySummary`).

type Data = NotificationDataOf<typeof StreamDaySummaryNotificationDef>;
type Studied = Data['studied'][number];

const PLACE = {
  status: 'lesson',
  project: 2,
  projects: 6,
  lesson: 4,
  lessons: 8,
  lessonTitle: 'Объекты',
} as const;
const studied = (extra: Partial<Studied> = {}): Studied => ({
  name: 'Айдар',
  steps: 14,
  minutes: 100,
  finishedLessons: 0,
  finishedProjects: [],
  place: PLACE,
  ...extra,
});
const textOf = (extra: Partial<Data>) =>
  StreamDaySummaryView.text({
    streamTitle: 'Основы JS',
    day: '2026-12-29',
    total: 10,
    studiedYesterday: 0,
    studied: [],
    absent: [],
    ...extra,
  });
/** Строки после шапки. */
const body = (extra: Partial<Data>) => textOf(extra).split('\n').slice(6);

describe('итог дня потока — занимавшийся', () => {
  const place = (extra: Partial<Studied>) =>
    body({ studied: [studied(extra)] })[1];

  test('имени нет — «Студент»; шагов нет — время', () => {
    expect(
      body({ studied: [studied({ name: undefined, steps: 0, minutes: 40 })] }),
    ).toEqual([
      'Студент — без шагов, 40 мин',
      'Проект 2/6, урок 4/8 «Объекты»',
    ]);
  });

  test('закончен проект — вместо счёта уроков; несколько проектов — числом', () => {
    expect(place({ finishedLessons: 2 })).toBe(
      'Проект 2/6, урок 4/8 «Объекты». Закончено уроков: 2',
    );
    expect(place({ finishedLessons: 2, finishedProjects: [1] })).toBe(
      'Проект 2/6, урок 4/8 «Объекты». Закончен проект 1/6',
    );
    expect(place({ finishedProjects: [1, 2] })).toBe(
      'Проект 2/6, урок 4/8 «Объекты». Закончено проектов: 2',
    );
  });

  test('программа пройдена — и всё; места нет — одна строка', () => {
    const programDone = { status: 'programDone' } as const;

    expect(place({ place: programDone, finishedProjects: [6] })).toBe(
      'Программа пройдена',
    );
    expect(body({ studied: [studied({ place: undefined })] })).toHaveLength(1);
  });
});

describe('итог дня потока — не занимавшийся', () => {
  const row = (extra: Data['absent'][number]) => body({ absent: [extra] })[1];

  test('место и последний шаг: «вчера» или день', () => {
    const lastStep = (day: string, isYesterday: boolean) =>
      row({ name: 'Тимур', place: PLACE, lastStep: { day, isYesterday } });

    expect(lastStep('2026-12-28', true)).toBe(
      '- Тимур — проект 2/6, урок 4/8, последний шаг вчера',
    );
    expect(lastStep('2026-12-26', false)).toBe(
      '- Тимур — проект 2/6, урок 4/8, последний шаг 26 декабря',
    );
  });

  test('программа пройдена; шагов ещё не было — места не называем', () => {
    const lastStep = { day: '2026-12-26', isYesterday: false };

    expect(
      row({ name: 'Олег', place: { status: 'programDone' }, lastStep }),
    ).toBe('- Олег — программа пройдена, последний шаг 26 декабря');
    expect(row({ place: PLACE })).toBe('- Студент — шагов ещё не было');
  });
});

describe('итог дня потока — предел сообщения', () => {
  const many = <T>(count: number, row: T): T[] =>
    Array.from({ length: count }, () => row);
  const absent = {
    name: 'Тимур',
    place: PLACE,
    lastStep: { day: '2026-12-26', isYesterday: false },
  };

  test('не поместились оба списка — в каждом есть строки и «и ещё N»', () => {
    const text = textOf({
      total: 120,
      studied: many(50, studied()),
      absent: many(70, absent),
    });

    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text.length).toBeGreaterThan(3900);
    const rows = (start: string) =>
      text.split('\n').filter((line) => line.startsWith(start)).length;
    const [restStudied = 0, restAbsent = 0] = [
      ...text.matchAll(/^(?:- )?и ещё (\d+)$/gmu),
    ].map(([, count]) => Number(count));
    expect(rows('Айдар') + restStudied).toBe(50);
    expect(rows('- Тимур') + restAbsent).toBe(70);
    expect(rows('Айдар')).toBeGreaterThan(5);
    expect(rows('- Тимур')).toBeGreaterThan(5);
  });

  test('один занимался, не занимались многие — строка занимавшегося на месте', () => {
    const text = textOf({ studied: [studied()], absent: many(100, absent) });

    expect(text).toContain('Айдар — 14 шагов');
    expect(text.length).toBeLessThanOrEqual(4096);
  });
});
