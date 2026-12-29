import { describe, expect, test } from 'bun:test';
import type { StreamWeekSummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { StreamWeekSummaryView } from './stream-week-summary.view';

// Ветки итога недели ментору, которых нет в примерах, и предел сообщения:
// обычные сообщения держит снимок (`open-school-bot.preview.test.ts`,
// `streamWeekSummary`).

type Data = NotificationDataOf<typeof StreamWeekSummaryNotificationDef>;
type Row = Data['others'][number];

const PLACE = {
  status: 'lesson',
  project: 2,
  projects: 6,
  lesson: 1,
  lessons: 8,
  lessonTitle: 'Циклы',
} as const;
const row = (extra: Partial<Row> = {}): Row => ({
  name: 'Айдар',
  steps: 32,
  minutes: 320,
  days: 4,
  stepsBefore: 21,
  place: PLACE,
  ...extra,
});
const textOf = (extra: Partial<Data>) =>
  StreamWeekSummaryView.text({
    streamTitle: 'Основы JS',
    firstDay: '2026-12-21',
    lastDay: '2026-12-27',
    total: 6,
    studiedBefore: 5,
    absent: [],
    weak: [],
    others: [],
    paused: [],
    ...extra,
  });

describe('итог недели потока — строки', () => {
  const line = (extra: Partial<Row>) =>
    textOf({ others: [row(extra)] })
      .split('\n')
      .at(-1);

  test('дни склоняются; прошлой недели и места нет — частей нет', () => {
    expect(line({ days: 1 })).toBe(
      '- Айдар — 32 шага за 1 день (неделей раньше 21), проект 2/6, урок 1/8',
    );
    expect(line({ days: 5, stepsBefore: undefined, place: undefined })).toBe(
      '- Айдар — 32 шага за 5 дней',
    );
  });

  test('шагов нет — время; программа пройдена; имени нет — «Студент»', () => {
    expect(
      line({
        name: undefined,
        steps: 0,
        minutes: 40,
        days: 2,
        stepsBefore: 0,
        place: { status: 'programDone' },
      }),
    ).toBe(
      '- Студент — без шагов, 40 мин за 2 дня (неделей раньше 0), программа пройдена',
    );
  });

  test('прошлой недели не было — в шапке о ней ни слова', () => {
    expect(textOf({ studiedBefore: undefined, others: [row()] })).toContain(
      '\nУчились: 1 из 6\n',
    );
  });

  test('не учившийся: место и день последнего шага, места нет — один день, шагов нет — так и сказано', () => {
    const absent = (extra: Data['absent'][number]) =>
      textOf({ absent: [extra] })
        .split('\n')
        .at(-1);

    expect(absent({ name: 'Олег', lastStepDay: '2026-12-12' })).toBe(
      '- Олег — последний шаг 12 декабря',
    );
    expect(absent({ name: 'Олег', place: PLACE })).toBe(
      '- Олег — шагов ещё не было',
    );
  });
});

describe('итог недели потока — предел сообщения', () => {
  const many = <T>(count: number, one: T): T[] =>
    Array.from({ length: count }, () => one);
  const absent = { name: 'Олег', place: PLACE, lastStepDay: '2026-12-12' };
  const count = (text: string, start: string) =>
    text.split('\n').filter((line) => line.startsWith(start)).length;

  test('не поместились — уступают остальные; не учившиеся, слабые и пауза — все', () => {
    const text = textOf({
      absent: many(20, absent),
      weak: many(15, row({ name: 'Марина' })),
      others: many(60, row()),
      paused: many(5, { name: 'Диана' }),
    });

    expect(text.length).toBeLessThanOrEqual(4096);
    expect(count(text, '- Олег')).toBe(20);
    expect(count(text, '- Марина')).toBe(15);
    expect(text).toContain('Диана, Диана, Диана, Диана, Диана');
    const rest = Number(/^- и ещё (\d+)$/mu.exec(text)?.[1]);
    expect(rest).toBeGreaterThan(0);
    expect(count(text, '- Айдар') + rest).toBe(60);
  });

  test('не помещаются и не учившиеся — предел держится, о каждом разделе сказано', () => {
    const text = textOf({
      absent: many(100, absent),
      weak: many(15, row({ name: 'Марина' })),
      others: many(60, row()),
      paused: many(5, { name: 'Диана' }),
    });

    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text.length).toBeGreaterThan(3900);
    expect(count(text, '- Олег')).toBeGreaterThan(50);
    expect(text).toContain('- и ещё 15');
    expect(text).toContain('- и ещё 60');
    expect(text).toContain('⏸ На паузе: ');
  });
});
