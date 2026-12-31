import { LocalZone } from '@o-scl/kernel';
import { ReviewOwnWordScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { ReviewOptions } from '../shared/review-options';
import { ReviewQuote } from '../shared/review-quote';
import { EDIT_HINT, INPUT_REFUSALS } from '../shared/review-texts';
import { aboutStream, OLD_BUTTON_TEXT } from '../shared/round-texts';

/** Ответ на отзывы в беседе: текст шлют сразу, поэтому кнопки «Ответить» нет. */
export const ReviewOwnWordView = ScreenPresenter.of(ReviewOwnWordScreenDef, {
  caught: INPUT_REFUSALS,
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewOwnWordScreenDef.label);
    const { status, title, closesAt = 0, currentText } = data;
    const options = ReviewOptions.of(kit.options).without('write').list();
    if (status === 'missing') return kit.message(OLD_BUTTON_TEXT, options);
    if (status === 'nothing') {
      return kit.message('💬 Отзывов о тебе в этом окне нет.', options);
    }
    if (status === 'early') {
      const when = LocalZone.of(context.timeZone).formatDayTime(closesAt);
      return kit.message(
        `⏳ Ответить можно, когда закроется окно отзывов: ${when}.`,
        options,
      );
    }
    const text = new TextBuilder()
      .bold('💬 Ответ на отзывы о тебе')
      .text(`${aboutStream(title)}. Его прочтут все, авторам придёт сообщение.`)
      .paragraph();
    if (currentText === undefined) text.text('Отправь текст сообщением.');
    else {
      text
        .text(ReviewQuote.of(currentText, kit.capabilities.textWithOptions))
        .paragraph()
        .text(EDIT_HINT);
    }
    return kit.message(text.build(), options);
  },
});
