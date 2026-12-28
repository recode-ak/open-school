import { describe, expect, test } from 'bun:test';
import type { StreamDaySummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { StreamDaySummaryView } from './stream-day-summary.view';

// Ветки сводки ментору, которых нет в примерах: обычные сообщения держит
// снимок (`open-school-bot.preview.test.ts`, `streamDaySummary`).

type Data = NotificationDataOf<typeof StreamDaySummaryNotificationDef>;

const work = (
  steps: number,
  finished: { lessons?: string[]; projects?: string[] } = {},
): Data['today'][number]['work'] => ({
  steps,
  minutes: 0,
  lessons: { finished: finished.lessons ?? [], started: [] },
  projects: { finished: finished.projects ?? [], started: [] },
});
const lines = (extra: Partial<Data>) =>
  StreamDaySummaryView.text({
    streamTitle: 'Основы JS',
    day: '2026-12-29',
    total: 10,
    studied: extra.today?.length ?? 0,
    today: [],
    todayRest: 0,
    yesterday: [],
    yesterdayRest: 0,
    ...extra,
  }).split('\n');

describe('итог дня потока — сообщение', () => {
  test('сколько занимались — одна форма для любого числа; имени нет — «Студент»', () => {
    expect(lines({ today: [{ work: work(2) }] }).slice(1)).toEqual([
      'Занимались: 1 из 10',
      '• Студент — 2 шага',
    ]);
  });

  test('законченное — одно названием, несколько числом; проект важнее урока', () => {
    const row = (finished: Parameters<typeof work>[1]) =>
      lines({ today: [{ name: 'Айдар', work: work(9, finished) }] })[2];

    expect(row({ lessons: ['А', 'Б'] })).toBe(
      '• Айдар — 9 шагов, закончено 2 урока',
    );
    expect(row({ lessons: ['А'], projects: ['Игра'] })).toBe(
      '• Айдар — 9 шагов, закончен проект «Игра»',
    );
    expect(row({ projects: ['Игра', 'Поле'] })).toBe(
      '• Айдар — 9 шагов, закончено 2 проекта',
    );
  });

  test('не поместилось только вчерашнее — сколько ещё', () => {
    expect(lines({ yesterdayRest: 12 }).slice(2)).toEqual([
      '',
      'Вчерашнее — ещё у 12, в список не поместилось.',
    ]);
  });

  test('вчерашней сводки не было — заголовок «Вчера», а не «после 22:00»', () => {
    const text = lines({
      yesterday: [
        { name: 'Айдар', yesterday: { part: 'whole', steps: 12, minutes: 0 } },
      ],
    });

    expect(text.slice(1)).toEqual([
      'Сегодня никто не занимался.',
      '',
      'Вчера:',
      '• Айдар — 12 шагов',
    ]);
  });
});
