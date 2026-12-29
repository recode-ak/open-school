import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { AppTaskList } from './app-task-list';
import type { AppTaskRow } from './app-task-list.types';

const row = (key: string, personIds = [testUuid(1)]): AppTaskRow => ({
  key,
  text: 'Урок «Вёрстка шапки»',
  refs: { studentId: testUuid(2) },
  personIds,
  polisId: testUuid(3),
  since: 1,
});
const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => row(`строка-${i}`));

describe('AppTaskList', () => {
  it('вход сверки — вид и строки', () => {
    expect(AppTaskList.of('study.lesson', [row('а')]).input()).toEqual({
      kind: 'study.lesson',
      items: [row('а')],
    });
  });

  it('тихая сверка — quiet', () => {
    const list = AppTaskList.of('study.lesson', []);

    expect(list.input({ quiet: true })).toEqual({
      kind: 'study.lesson',
      items: [],
      quiet: true,
    });
    expect(list.input({ quiet: false })).not.toHaveProperty('quiet');
  });

  it('строки без людей в список не входят', () => {
    const list = AppTaskList.of('study.lesson', [row('а', []), row('б')]);

    expect(list.input().items).toEqual([row('б')]);
  });

  it('повтор ключа — ошибка: polis отказал бы всему списку', () => {
    expect(() => AppTaskList.of('study.lesson', [row('а'), row('а')])).toThrow(
      'Сверка study.lesson: ключ повторён — а',
    );
  });

  it('повтор среди строк без людей не в счёт', () => {
    expect(() =>
      AppTaskList.of('study.lesson', [row('а', []), row('а')]),
    ).not.toThrow();
  });

  it('больше 1000 строк — ошибка: делить список нельзя', () => {
    expect(() => AppTaskList.of('study.lesson', rows(1000))).not.toThrow();
    expect(() => AppTaskList.of('study.lesson', rows(1001))).toThrow(
      'Сверка study.lesson: строк 1001, а за раз — до 1000',
    );
  });

  it('предел считается без строк без людей', () => {
    const list = [...rows(1000), row('пустая', [])];

    expect(() => AppTaskList.of('study.lesson', list)).not.toThrow();
  });

  it('из дел разных видов берёт свой', () => {
    const list = AppTaskList.ofKind('study.lesson', [
      { kind: 'study.lesson', ...row('а') },
      { kind: 'stream.startDue', ...row('б') },
    ]);

    expect(list.input()).toEqual({ kind: 'study.lesson', items: [row('а')] });
  });

  describe('что закрыть до сверки', () => {
    const list = AppTaskList.of('study.lesson', [row('а')]);
    const open = (
      key: string,
      over: { since?: number; expiresAt?: number },
    ) => ({
      app: { kind: 'study.lesson', key, since: 1, ...over },
    });

    it('ждут с того же мига — закрывать нечего', () => {
      expect(list.outdated([open('а', {})], 10)).toEqual([]);
    });

    it('ждут заново — прежнюю отменить: polis оставил бы ей старый миг', () => {
      expect(list.outdated([open('а', { since: 0 })], 10)).toEqual([
        { kind: 'study.lesson', key: 'а', outcome: 'cancelled' },
      ]);
    });

    it('миг сменился, а просили его не сличать — дело прежнее', () => {
      const rows = [open('а', { since: 0 }), open('б', { expiresAt: 10 })];

      expect(list.outdated(rows, 10, { keepSince: true })).toEqual([
        { kind: 'study.lesson', key: 'б', outcome: 'expired' },
      ]);
    });

    it('вышел срок — «истекло»: сверка закрыла бы её «отменено»', () => {
      const rows = [
        open('б', { expiresAt: 10 }),
        open('в', { expiresAt: 11 }),
        open('г', {}),
      ];

      expect(list.outdated(rows, 10)).toEqual([
        { kind: 'study.lesson', key: 'б', outcome: 'expired' },
      ]);
    });

    it('чужой вид и задача без приложения — мимо', () => {
      const other = { app: { kind: 'stream.startDue', key: 'а', since: 0 } };

      expect(list.outdated([other, {}], 10)).toEqual([]);
    });
  });

  describe('истёкшие оставить открытыми', () => {
    const list = AppTaskList.of('study.lesson', [row('а')]);
    const open = (key: string, expiresAt?: number) => ({
      polis: { polisId: testUuid(3) },
      text: 'Урок «Вёрстка шапки»',
      app: {
        kind: 'study.lesson',
        key,
        refs: { studentId: testUuid(2) },
        since: 1,
        expiresAt,
      },
      people: [
        { person: { personId: testUuid(1) } },
        { person: { personId: testUuid(4) }, declinedAt: 5 },
      ],
    });

    it('истёкшее названо как лежит, закрывать его нечем', () => {
      const rows = [open('б', 10)];
      const held = list.holding(rows, 10);

      expect(held.input().items).toEqual([
        row('а'),
        { ...row('б'), expiresAt: 10 },
      ]);
      expect(held.outdated(rows, 10)).toEqual([]);
    });

    it('срок не вышел, срока нет, вид чужой — лишнее не удержать', () => {
      const other = open('г', 1);
      const rows = [
        open('б', 11),
        open('в'),
        { ...other, app: { ...other.app, kind: 'stream.startDue' } },
      ];

      expect(list.holding(rows, 10).input().items).toEqual([row('а')]);
    });

    it('ждут и после срока — строка владельца, а не вторая с тем же ключом', () => {
      expect(list.holding([open('а', 1)], 10).input().items).toEqual([
        row('а'),
      ]);
    });
  });

  describe('чьей судьбы школа не знает — названо как лежит', () => {
    const open = (key: string, more: object = {}) => ({
      polis: { polisId: testUuid(3) },
      text: 'Прежний текст',
      app: { kind: 'study.lesson', key, refs: { studentId: key }, since: 0 },
      people: [{ person: { personId: testUuid(4) } }],
      ...more,
    });
    const isKept = ({ refs }: { refs: Readonly<Record<string, string>> }) =>
      ['б', 'в'].includes(refs.studentId ?? '');

    it('своя строка заменена той, что в polis; в polis нет — не названа', () => {
      const own = (key: string) => ({ ...row(key), refs: { studentId: key } });
      const mine = own('а');
      const list = AppTaskList.of('study.lesson', [mine, own('б'), own('в')]);
      const there = [open('а'), open('б')];

      const kept = list.keeping(there, isKept);

      expect(kept.input().items).toEqual([
        mine,
        {
          ...{ key: 'б', text: 'Прежний текст', refs: { studentId: 'б' } },
          ...{ personIds: [testUuid(4)], polisId: testUuid(3), since: 0 },
        },
      ]);
    });

    it('цель и день «сделать до» — тоже', () => {
      const list = AppTaskList.of('study.lesson', []);
      const goal = { projectId: testUuid(5) };

      const kept = list.keeping(
        [open('б', { goal, due: '2026-12-30' })],
        isKept,
      );

      expect(kept.input().items).toMatchObject([
        { goalId: testUuid(5), due: '2026-12-30' },
      ]);
    });
  });

  it('отказы строк — словами для журнала', () => {
    const list = AppTaskList.of('study.lesson', []);
    const refused = [
      { key: 'а', code: 'POLIS_CLOSED' },
      { key: 'б', code: 'ACCESS_DENIED' },
    ];

    expect(list.refusals({ opened: 0, closed: 0, refused })).toEqual([
      'Задачу study.lesson а polis не взял: POLIS_CLOSED',
      'Задачу study.lesson б polis не взял: ACCESS_DENIED',
    ]);
    expect(list.refusals({ opened: 1, closed: 0, refused: [] })).toEqual([]);
  });
});
