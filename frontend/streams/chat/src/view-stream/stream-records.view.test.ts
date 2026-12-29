import { describe, expect, test } from 'bun:test';
import type { StreamRecordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StreamRecordsView } from './stream-records.view';

// Слова записей: кто записал, стёртое, «ждёт стирания».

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
  state: 'shown',
  canErase: false,
  ...extra,
});

const HEAD = ['📒 Записи в polis — «Поток»', 'Эти записи видят все, и гости.'];

describe('«Записи в polis» — слова', () => {
  test('кто записал, стёртое и ждущее стирания', () => {
    const text = 'Занимались двое.';
    expect(
      lines({
        records: [
          record({ text }),
          record({ author: 'u7-hub', text: 'Разбор недели.' }),
          record({ state: 'erased' }),
          record({ state: 'erasing', text }),
        ],
      }),
    ).toEqual([
      ...HEAD,
      '28 дек. · Итог дня школы',
      text,
      '28 дек. · u7-hub',
      'Разбор недели.',
      '28 дек. · Итог дня школы',
      'слова стёрты',
      '28 дек. · Итог дня школы · ждёт стирания',
      text,
    ]);
  });

  test('записей нет, страницы', () => {
    expect(lines({})).toEqual([...HEAD, 'За год ничего не записано.']);
    expect(
      lines({ records: [record({ state: 'erased' })], page: 1, pages: 3 }),
    ).toContain('Страница 2 из 3');
  });
});
