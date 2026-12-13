import { describe, expect, test } from 'bun:test';
import { STREAM_NEXT_TEXTS } from '@o-scl/ui';
import { PlainText } from 'dmg-ui/chat-ui';
import { StreamNextView } from './stream-next.view';

// Текст «Что дальше?» в беседе: заголовок, «Поток:», «Итог:» исхода записи
// (или строка-пояснение, когда выбирать нечего), у завершившего — что ждёт после каждой
// кнопки (подпись кнопки жирным — тире — последствие) и, если выбор известен,
// подтверждение «Твой выбор: «…».». Регистр — «ты». Кнопки выбора и «К потоку» — действия
// экрана и автокнопка беседы, вид их не рисует. Какая строка-пояснение
// положена исходу — решает код экрана (`stream-next.scode.test.ts`), вид
// только печатает присланные поля.

const TITLE = 'Fullstack JavaScript — осень';

const ADVANCED_NOTE = STREAM_NEXT_TEXTS.advanced;

/** Непустые строки текста по данным экрана: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: Record<string, unknown>): string[] => {
  const output = StreamNextView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

describe('«Что дальше?» — что ждёт после кнопки', () => {
  const completed = {
    streamTitle: TITLE,
    choiceNoteLabel: ADVANCED_NOTE,
    canChooseNext: true,
    canChooseRepeat: true,
  };

  test('последний модуль курса: «дальше» — курс пройден, приглашать некуда', () => {
    const find = (data: Record<string, unknown>) =>
      linesOf(data).find((one) => one.startsWith('🎯'));
    const last = find({ ...completed, isLastModule: true });

    expect(last).toBeDefined();
    expect(last).not.toBe(find(completed));
  });

  test('следующий модуль не прочитан: «дальше» — без названия', () => {
    const line = linesOf(completed).find((one) =>
      one.startsWith('🎯 Хочу учиться дальше'),
    );

    expect(line).toContain('когда откроется набор на следующий модуль,');
  });

  test('темы нет: «не решил» — до пересмотра выпускников', () => {
    const line = linesOf(completed).find((one) =>
      one.startsWith('🤔 Пока не решил'),
    );

    expect(line).toContain('в группе до пересмотра выпускников;');
  });

  test('подписи строк и кнопок — жирным, значения и последствия — обычным текстом', () => {
    const output = StreamNextView.render(
      {
        data: { ...completed, isLastModule: true },
        context: { timeZone: 'Asia/Oral' },
      } as never,
      { message: (text: unknown) => text, options: [] } as never,
    ) as unknown as readonly { text: string; styles: readonly string[] }[];
    const bold = output
      .filter((fragment) => fragment.styles.includes('bold'))
      .map((fragment) => fragment.text);

    const lines = linesOf({ ...completed, isLastModule: true });

    const opened = (label: string) =>
      lines.find((line) => line.startsWith(label));

    expect(bold).toHaveLength(6);
    // каждая подпись открывает строку; значения — обычным текстом за подписью
    for (const label of bold) expect(opened(label)).toBeDefined();
    expect(bold[0]).toBe(lines[0]);
    expect(opened(bold[1] as string)).toContain(TITLE);
    expect(opened(bold[2] as string)).toContain(ADVANCED_NOTE);
    for (const value of [TITLE, ADVANCED_NOTE]) {
      expect(bold.some((text) => text.includes(value))).toBe(false);
    }
    for (const label of bold.slice(3)) {
      expect((opened(label) as string).length).toBeGreaterThan(label.length);
    }
  });
});
