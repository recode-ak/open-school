import { LocalZone } from '@o-scl/kernel';
import {
  REQUEST_QUESTIONNAIRE_TEXTS,
  RequestQuestionnaireScreenDef,
} from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

type Answer = Extract<
  DataOf<typeof RequestQuestionnaireScreenDef>,
  { state: 'shown' }
>['answers'][number];

/**
 * Ответ одной строкой: подписи выбора через «; » (подписи пулов содержат
 * запятые), уточнение «Другое» — « — «…»» после подписей, текстовый ответ —
 * «…» в кавычках.
 */
const answerLine = ({ choices, text }: Answer): string => {
  const quoted = text === undefined ? undefined : `«${text}»`;
  if (choices.length === 0) return quoted ?? '';
  const picked = choices.join('; ');
  return quoted === undefined ? picked : `${picked} — ${quoted}`;
};

/**
 * Анкета подавшего заявку в беседе: заголовок с курсом (не прочитан — без
 * названия), «имя · заполнена <дата>» в зоне места беседы, ответы по
 * вопросам с номерами; ответы стёрты — «имя · ответы сняты <дата>»; анкеты нет — заголовок и
 * «имя · не заполнена»; читать нельзя — кому она видна. Кнопок своих нет — «Назад» беседы.
 */
export const RequestQuestionnaireView = ScreenPresenter.of(
  RequestQuestionnaireScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data === undefined) {
        return kit.message(RequestQuestionnaireScreenDef.label);
      }
      const texts = REQUEST_QUESTIONNAIRE_TEXTS;
      if (data.state === 'closed') {
        return kit.message(texts.closed, kit.options);
      }
      if (data.state === 'none') {
        const text = new TextBuilder()
          .bold(texts.title)
          .line()
          .text(`${data.name} · ${texts.none}`);
        return kit.message(text.build(), kit.options);
      }
      const zone = LocalZone.of(context.timeZone);
      const text = new TextBuilder()
        .bold(
          data.courseTitle === undefined
            ? texts.title
            : `${texts.title} «${data.courseTitle}»`,
        )
        .line()
        .text(
          data.state === 'erased'
            ? `${data.name} · ${texts.erased} ${zone.formatShortDate(data.erasedAt)}`
            : `${data.name} · ${texts.completed} ${zone.formatShortDate(data.completedAt)}`,
        );
      if (data.state === 'erased')
        return kit.message(text.build(), kit.options);
      data.answers.forEach((answer, index) => {
        text
          .paragraph()
          .text(`${index + 1}. ${answer.question}`)
          .line()
          .text(answerLine(answer));
      });
      return kit.message(text.build(), kit.options);
    },
  },
);
