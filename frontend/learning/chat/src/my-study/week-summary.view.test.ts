import { describe, expect, test } from 'bun:test';
import type { WeekSummaryNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { WeekSummaryView } from './week-summary.view';

// Ветки итога недели студенту, которых нет в примерах: обычные сообщения держит
// снимок (`open-school-bot.preview.test.ts`, `weekSummary`).

type Data = NotificationDataOf<typeof WeekSummaryNotificationDef>;

/** Разделы после шапки. */
const sections = (extra: Partial<Data>) =>
  WeekSummaryView.text({
    streamTitle: 'Основы JS',
    firstDay: '2026-12-21',
    lastDay: '2026-12-27',
    projects: 6,
    steps: 5,
    minutes: 0,
    days: 2,
    finishedLessons: 0,
    finishedProjects: [],
    ...extra,
  })
    .split('\n\n')
    .slice(2);

describe('итог недели студента — разделов без данных нет', () => {
  test('ничего не закончено, прошлой недели, времени и места нет', () => {
    expect(sections({})).toEqual([
      'Шагов:\n- за эту неделю: 5',
      'Учебных дней: 2',
    ]);
  });

  test('на прошлой неделе шагов не было — нуля не показываем', () => {
    expect(sections({ stepsBefore: 0 })[0]).toBe('Шагов:\n- за эту неделю: 5');
  });

  test('шагов нет, есть время — о шагах не говорим', () => {
    expect(sections({ steps: 0, stepsBefore: 7, minutes: 40 })).toEqual([
      'Учебных дней: 2, время 40 мин',
    ]);
  });

  test('несколько проектов — строка на каждый', () => {
    const finishedProjects = [
      { number: 1, title: 'Введение' },
      { number: 2, title: 'Основы' },
    ];

    expect(sections({ finishedProjects })[0]).toBe(
      'За неделю:\n- закончен проект 1/6 «Введение»\n- закончен проект 2/6 «Основы»',
    );
  });
});
