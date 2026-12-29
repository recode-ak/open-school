import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import type { ReportEntry } from '../study-day/stream-records.types';
import { StudentReports } from './student-reports';

// Записи школы о днях студента, как их видит он сам: из всего, что polis знает
// о человеке, — только свои, этой записи на поток.

const AT = Date.UTC(2026, 11, 30);
const DAY = '2026-12-29';
const GOAL = testUuid('goal');
const OWN = testUuid('own');
const TEXT = 'Закончен урок «Массивы»: 3 шага за день.';

const entry = (extra: Partial<ReportEntry> = {}): ReportEntry => ({
  kind: 'report',
  id: OWN,
  day: DAY,
  at: AT,
  app: 'open-school',
  polis: { polisId: testUuid('polis'), name: 'Поток' },
  goal: { projectId: GOAL, name: 'Основы' },
  words: { text: TEXT, at: AT },
  ...extra,
});
const linesOf = (entries: ReportEntry[], asked: readonly string[] = []) =>
  new StudentReports({
    ownId: (goalId, day) => (goalId === GOAL && day === DAY ? OWN : 'нет'),
    askedIds: new Set(asked),
  }).lines(entries);

const line = { id: OWN, goalId: GOAL, day: DAY, project: 'Основы' };

describe('StudentReports', () => {
  it('своя запись — день, проект, слова', () => {
    expect(linesOf([entry()])).toStrictEqual([
      { ...line, state: 'shown', text: TEXT },
    ]);
  });

  it('просьба принята — «ждёт стирания»; стёртая — без слов', () => {
    expect(linesOf([entry()], [OWN])).toStrictEqual([
      { ...line, state: 'erasing', text: TEXT },
    ]);
    expect(
      linesOf([entry({ words: undefined, erasedAt: AT })], [OWN]),
    ).toStrictEqual([{ ...line, state: 'erased' }]);
  });

  it('чужое не входит: другая запись, отчёт к полису, труд с агентом', () => {
    expect(
      linesOf([
        entry({ id: testUuid('other') }),
        entry({ goal: undefined }),
        entry({ kind: 'work' }),
      ]),
    ).toStrictEqual([]);
  });

  it('свежие сверху', () => {
    const own = new StudentReports({
      ownId: (_, day) => testUuid(day),
      askedIds: new Set(),
    });
    const days = ['2026-12-28', DAY];

    expect(
      own
        .lines(days.map((day) => entry({ day, id: testUuid(day) })))
        .map((it) => it.day),
    ).toEqual([DAY, '2026-12-28']);
  });
});
