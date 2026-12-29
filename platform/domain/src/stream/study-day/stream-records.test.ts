import { describe, expect, it } from 'bun:test';
import { StreamRecords } from './stream-records';
import type { ReportEntry } from './stream-records.types';

// Итоги потока из записей polis, как их видит ментор: о людях — ни отчётов, ни
// задач, ни работы; стереть можно только итог дня, записанный школой.

const AT = Date.UTC(2026, 11, 30, 0, 5);
const DAY = '2026-12-29';
const OWN = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';
const OTHER = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002';
const polis = { polisId: OTHER, name: 'Основы JS' };
const person = { personId: OTHER, name: 'Айдар' };

const report = (extra: Partial<ReportEntry> = {}): ReportEntry => ({
  kind: 'report',
  id: OWN,
  day: DAY,
  at: AT,
  app: 'open-school',
  polis,
  words: { text: 'Занимались двое.', at: AT },
  ...extra,
});
const ownId = (day: string) => (day === DAY ? OWN : 'нет');
const of = (entries: ReportEntry[], asked: readonly string[] = []) =>
  new StreamRecords({ ownId, askedDays: new Set(asked) }).lines(entries);

describe('StreamRecords', () => {
  it('итог дня школы — можно стереть', () => {
    expect(of([report()])).toStrictEqual([
      {
        id: OWN,
        day: DAY,
        state: 'shown',
        text: 'Занимались двое.',
        canErase: true,
      },
    ]);
  });

  it('просьба стереть принята — «ждёт», стереть повторно нельзя', () => {
    const [row] = of([report()], [DAY]);

    expect(row).toMatchObject({ state: 'erasing', canErase: false });
  });

  it('стёртый итог — без слов и без кнопки', () => {
    const [row] = of([report({ words: undefined, erasedAt: AT })], [DAY]);

    expect(row).toStrictEqual({
      id: OWN,
      day: DAY,
      state: 'erased',
      canErase: false,
    });
  });

  it('общая запись не итог дня школы — с автором, стереть нельзя', () => {
    const rows = of([report({ id: OTHER, app: 'u7-hub' }), report()]);

    expect(rows.map((it) => [it.author, it.canErase])).toStrictEqual([
      [undefined, true],
      ['u7-hub', false],
    ]);
  });

  it.each([
    ['запись школы о студенте', { person }],
    ['о человеке без имени', { person: { personId: OTHER } }],
    ['отчёт человека о себе', { person, by: person, app: undefined }],
    ['задача без исполнителя', { kind: 'task', task: { text: 'Проверить' } }],
    ['работа с агентом', { kind: 'work', person, work: { recordedAt: AT } }],
    ['незнакомый вид', { kind: 'meeting' }],
  ] as const)('%s — не итог потока', (_, extra) => {
    expect(of([report({ id: OTHER, ...extra })])).toStrictEqual([]);
  });

  it('свежие сверху', () => {
    const older = report({ id: OTHER, day: '2026-12-28' });

    expect(of([older, report()]).map((it) => it.day)).toStrictEqual([
      DAY,
      '2026-12-28',
    ]);
  });
});
