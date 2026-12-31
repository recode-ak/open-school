import { LocalZone } from '@o-scl/kernel';
import { ReviewOwnWordScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, TextTrimmer } from 'dmg-ui/chat-ui';
import { ReviewOptions } from '../shared/review-options';
import { QUOTE_MAX } from '../shared/review-texts';
import { aboutStream, OLD_BUTTON_TEXT } from '../shared/round-texts';

/** Своё слово в беседе: текст шлют сразу, поэтому кнопки «Дописать» нет. */
export const ReviewOwnWordView = ScreenPresenter.of(ReviewOwnWordScreenDef, {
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
        `⏳ Дописать своё можно, когда закроется окно отзывов: ${when}.`,
        options,
      );
    }
    const text = new TextBuilder()
      .bold('✍️ Своё слово рядом с отзывами о тебе')
      .text(aboutStream(title))
      .paragraph()
      .text(
        'Оно одно на все отзывы этого окна. Его увидит любой, не только в школе, — с твоим именем. Авторам отзывов придёт сообщение.',
      )
      .paragraph();
    if (currentText === undefined) {
      return kit.message(
        text
          .text(
            'Отправь текст сообщением. Потом его можно исправить или снять, но прежний останется виден.',
          )
          .build(),
        options,
      );
    }
    const quote = new TextTrimmer({
      max: QUOTE_MAX,
      unit: kit.capabilities.textWithOptions.unit,
    }).trimString(currentText);
    return kit.message(
      text
        .text('Сейчас стоит:')
        .paragraph()
        .text(`«${quote}»`)
        .paragraph()
        .text('Чтобы исправить, отправь новый текст: прежний останется виден.')
        .build(),
      options,
    );
  },
});
