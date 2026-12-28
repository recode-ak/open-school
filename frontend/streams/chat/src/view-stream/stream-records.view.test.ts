import { describe, expect, test } from 'bun:test';
import type { StreamRecordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StreamRecordsView } from './stream-records.view';

// Слова записей: кто записал, вид, стёртое, скрытое, «ждёт стирания» и
// «[данные не получены]».

type Data = DataOf<typeof StreamRecordsScreenDef>;

const lines = (data: Partial<Data>) => {
  const output = StreamRecordsView.render(
    {
      data: {
        streamTitle: 'Поток',
        records: [],
        erasable: [],
        page: 0,
        pages: 1,
        ...data,
      },
      context: { timeZone: 'Asia/Oral' },
    } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

const record = (
  extra: Partial<Data['records'][number]>,
): Data['records'][number] => ({
  id: '00000000-0000-4000-8000-0000000c0001',
  day: '2026-12-28',
  kind: 'report',
  state: 'shown',
  canErase: false,
  ...extra,
});

const HEAD = '📒 Записи в polis — «Поток»';

describe('«Записи в polis» — слова', () => {
  test('кто записал и вид', () => {
    expect(
      lines({
        records: [
          record({ text: 'Занимались двое.' }),
          record({ author: 'Айдар', text: 'Разобрал замыкания.' }),
          record({ kind: 'task', author: 'Мадина', text: 'Проверить' }),
          record({ kind: 'work', author: 'Мадина', text: 'Тесты' }),
        ],
      }),
    ).toEqual([
      HEAD,
      '28 дек. · Итог дня школы',
      'Занимались двое.',
      '28 дек. · Айдар',
      'Разобрал замыкания.',
      '28 дек. · Мадина · задача',
      'Проверить',
      '28 дек. · Мадина · работа с агентом',
      'Тесты',
    ]);
  });

  test('стёртое, скрытое и ждущее стирания', () => {
    expect(
      lines({
        records: [
          record({ state: 'erased' }),
          record({ kind: 'work', author: 'Мадина', state: 'hidden' }),
          record({ state: 'erasing', text: 'Занимались двое.' }),
        ],
      }),
    ).toEqual([
      HEAD,
      '28 дек. · Итог дня школы',
      'слова стёрты',
      '28 дек. · Мадина · работа с агентом',
      'скрыл автор',
      '28 дек. · Итог дня школы · ждёт стирания',
      'Занимались двое.',
    ]);
  });

  test('записей нет, страницы, polis молчит', () => {
    expect(lines({})).toEqual([HEAD, 'За год ничего не записано.']);
    expect(lines({ unknown: true })).toEqual([HEAD, '[данные не получены]']);
    expect(
      lines({ records: [record({ state: 'erased' })], page: 1, pages: 3 }),
    ).toContain('Страница 2 из 3');
  });
});
