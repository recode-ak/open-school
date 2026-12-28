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
