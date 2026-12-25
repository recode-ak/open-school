import { AboutAgentScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/** «Как работает агент» в беседе: что агент читает, куда уходит вопрос, предел дня. */
export const AboutAgentView = ScreenPresenter.of(AboutAgentScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(AboutAgentScreenDef.label);
    const text = new TextBuilder()
      .text(
        '🤖 Агент — это ИИ. Он читает то же, что открыто тебе в боте, и отвечает на вопросы; менять ничего не может.',
      )
      .line()
      .text(
        'Твой вопрос и нужные для ответа данные школы, вместе с именами и отзывами, уходят в сервис DeepSeek: хранятся в Китае, на них могут обучать модели.',
      )
      .line()
      .text(
        'Первую неделю школа записывает вопросы и ответы, чтобы исправить ошибки агента. Ментор их не видит. Агент может ошибиться: важное проверь на экранах бота.',
      )
      .line()
      .text(`Гостям и студентам — ${data.questionsPerDay} вопросов в день.`);
    return kit.message(text.build());
  },
});
