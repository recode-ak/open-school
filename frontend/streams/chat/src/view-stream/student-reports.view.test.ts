import { expect, test } from 'bun:test';
import type { StudentReportsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StudentReportsView } from './student-reports.view';

// Слова своих записей: день и проект, стёртое, «ждёт стирания».

type Data = DataOf<typeof StudentReportsScreenDef>;

const lines = (data: Partial<Data>) => {
  const output = StudentReportsView.render(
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
const HEAD = [
  '📒 Мои записи в polis — «Поток»',
  'Эти записи видят все, и гости.',
];
const record = {
  id: '00000000-0000-4000-8000-0000000c0001',
  goalId: '00000000-0000-4000-8000-0000000d0001',
  day: '2026-12-28',
  project: 'Основы',
  state: 'shown',
  text: 'Закончен урок «Массивы»: 3 шага за день.',
} as const;

test('день, проект, слова; просьба принята; стёртая — без слов', () => {
  expect(
    lines({
      records: [
        record,
        { ...record, state: 'erasing' },
        { ...record, state: 'erased', text: undefined },
      ],
    }),
  ).toEqual([
    ...HEAD,
    '28 дек. · Основы',
    record.text,
    '28 дек. · Основы · ждёт стирания',
    record.text,
    '28 дек. · Основы',
    'слова стёрты',
  ]);
});

test('записей нет', () => {
  expect(lines({})).toEqual([
    ...HEAD,
    'Записей пока нет. Школа пишет о дне, в котором пройдены шаги, следующей ночью.',
  ]);
});
