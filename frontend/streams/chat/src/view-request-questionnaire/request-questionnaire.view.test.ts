import { describe, expect, test } from 'bun:test';
import { PlainText } from 'dmg-ui/chat-ui';
import { RequestQuestionnaireView } from './request-questionnaire.view';

// Текст ответов анкеты подавшего в беседе (Э-4 брифа Т3 Ф3) — только то, чего
// снимок примеров `requestQuestionnaire` не различает: разделитель «; » между
// подписями выбора (подписи пулов содержат запятые) и « — «…»» у уточнения.
// Заголовок, дата, `none`, `closed` и длинный ответ — снимки примеров.

/** Непустые строки текста по данным: набор показа подставной. */
const linesOf = (data: Record<string, unknown>): string[] => {
  const output = RequestQuestionnaireView.render(
    { data, context: { timeZone: 'Asia/Oral' } } as never,
    { message: (text: unknown) => text, options: [] } as never,
  );
  return PlainText.of(output as never)
    .split('\n')
    .filter((line) => line.trim() !== '');
};

describe('анкета подавшего — текст беседы', () => {
  test('выбор нескольких — подписи через «; », уточнение «Другое» — « — «…»» после подписей', () => {
    const lines = linesOf({
      state: 'shown',
      name: 'Гость',
      completedAt: Date.UTC(2026, 11, 16, 9, 35),
      answers: [
        {
          question: 'Когда удобно?',
          choices: ['Утро, до работы', 'Другое'],
          text: 'по субботам',
        },
      ],
    });

    expect(lines).toContain('Утро, до работы; Другое — «по субботам»');
  });
});
