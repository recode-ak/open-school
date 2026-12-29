import { describe, expect, it } from 'bun:test';
import { StreamRecords } from './stream-records';
import type { ReportEntry } from './stream-records.types';

// Записи в polis полиса потока, как их видит ментор: что это, чьими словами и
// что из этого можно стереть — только итог дня, записанный школой.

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
        kind: 'report',
        state: 'shown',
        text: 'Занимались двое.',
        dayTotal: true,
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
      kind: 'report',
      state: 'erased',
      dayTotal: true,
      canErase: false,
    });
  });

  it('чужие записи стереть нельзя: человека, другого приложения, другой записи школы', () => {
    const rows = of([
      report({ id: OTHER, app: undefined, by: person }),
      report({ id: OTHER, app: 'u7-hub' }),
      report({ id: OTHER }),
      report(),
    ]);

    expect(rows.map((it) => [it.author, it.canErase])).toStrictEqual([
      [undefined, true],
      ['open-school', false],
      ['u7-hub', false],
      ['Айдар', false],
    ]);
  });

  it('отчёт человека без имени — не итог дня школы', () => {
    const [row] = of([
      report({ id: OTHER, app: undefined, by: { personId: OTHER } }),
    ]);

    expect(row).toMatchObject({ dayTotal: false, canErase: false });
    expect(row?.author).toBeUndefined();
  });

  it('поручение — текст задачи, исполнитель', () => {
    const task = report({
      kind: 'task',
      id: OTHER,
      app: undefined,
      words: undefined,
      person,
      task: { text: 'Проверить работы' },
    });

    expect(of([task])[0]).toMatchObject({
      kind: 'task',
      author: 'Айдар',
      text: 'Проверить работы',
      state: 'shown',
      canErase: false,
    });
  });

  it('работа с агентом — тема; скрытая — «скрыл автор»', () => {
    const work = (extra: Partial<ReportEntry>) =>
      report({
        kind: 'work',
        id: OTHER,
        app: undefined,
        words: undefined,
        person,
        ...extra,
      });
    const [hidden, shown] = of([
      work({ work: { recordedAt: AT, topic: 'Отчётность' } }),
      work({ work: { recordedAt: AT }, erasedAt: AT }),
    ]);

    expect(shown).toMatchObject({ kind: 'work', text: 'Отчётность' });
    expect(hidden).toMatchObject({ kind: 'work', state: 'hidden' });
    expect(hidden?.text).toBeUndefined();
  });

  it('незнакомый вид пропускается', () => {
    expect(of([report({ kind: 'meeting' })])).toStrictEqual([]);
  });

  it('свежие сверху', () => {
    const older = report({ id: OTHER, day: '2026-12-28' });

    expect(of([older, report()]).map((it) => it.day)).toStrictEqual([
      DAY,
      '2026-12-28',
    ]);
  });
});
