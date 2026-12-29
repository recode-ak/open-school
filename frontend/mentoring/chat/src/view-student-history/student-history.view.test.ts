import { describe, expect, test } from 'bun:test';
import { StudentHistoryScreenDef } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StudentHistoryView } from './student-history.view';

// Строки истории по режимам, их слова и лимит сообщения закрепляют снимки
// примеров беседы (`open-school-bot.preview.test.ts`, `studentHistory`). Здесь —
// место строки «кто это видит»: последней и одной во всех режимах и в пустой
// истории.

/** Данные примера экрана по имени. */
const exampleData = (name: string): unknown => {
  const examples: Record<string, { data?: unknown } | undefined> =
    StudentHistoryScreenDef.examples;
  const example = examples[name];
  if (example === undefined) throw new Error(`нет примера ${name}`);
  return example.data;
};

/** Непустые строки текста по данным: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: unknown): string[] => {
  const output = StudentHistoryView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

describe('история шагов — кто это видит', () => {
  test('последняя строка — кто видит историю, одна и та же в режимах шагов, дня, недели и в пустой истории', () => {
    const last = ['full', 'empty', 'day', 'week'].map((name) =>
      linesOf(exampleData(name)).at(-1),
    );

    expect(last[0]).toBe('Историю шагов видят все в школе');
    expect(new Set(last).size).toBe(1);
  });
});
