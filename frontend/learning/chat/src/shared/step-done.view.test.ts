import { describe, expect, test } from 'bun:test';
import { PlainText } from 'dmg-ui/chat-ui';
import { StepDoneView } from './step-done.view';

// Итог завершения шага в беседе: что закончилось (урок, проект, программа) и
// прогресс по модулю. Блок итога занятия «⏱ Занятие закрыто: …» — только
// у программы и только когда код экрана прислал `done.closed`; его текст и
// порядок, подписи кнопок и прочие тексты закреплены снимками примеров беседы
// (`open-school-bot.preview.test.ts`, `stepDone`). Здесь — ветка без блока:
// снимка у неё нет.

const STUDENT = '00000000-0000-4000-8000-0000000e0001';

/** Непустые строки текста по данным экрана: набор показа подставной, возможности канала не нужны. */
const linesOf = (data: Record<string, unknown>): string[] => {
  const output = StepDoneView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

const program = (extra: Record<string, unknown> = {}) => ({
  done: {
    level: 'program',
    module: { completed: 5, total: 5 },
    studentId: STUDENT,
    sessionOpen: false,
    ...extra,
  },
});

describe('шаг завершён — итог занятия при конце программы', () => {
  test('блока closed нет: итог программы тот же, без строки итога занятия — других изменений нет', () => {
    const closed = { durationMinutes: 85, steps: 4 };

    const withBlock = linesOf(program({ closed }));
    const without = linesOf(program());

    expect(withBlock.filter((line) => !without.includes(line))).toHaveLength(1);
    expect(without.filter((line) => !withBlock.includes(line))).toEqual([]);
  });
});

describe('итог шага — след в истории (D-UI-52)', () => {
  test('ключ следа есть: итог остаётся в беседе, следующий урок приходит новым сообщением', () => {
    expect(
      StepDoneView.history({ address: { lessonId: 'l' } } as never),
    ).toBeDefined();
  });
});
