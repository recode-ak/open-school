import { ReviewTakeBackScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { FALLBACK_NAMES } from './review-texts';
import { NOT_SENT_TEXT, OLD_BUTTON_TEXT } from './round-texts';

/** Вопрос о снятии в беседе: о ком отзыв и что останется видно. */
export const ReviewTakeBackView = ScreenPresenter.of(ReviewTakeBackScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ReviewTakeBackScreenDef.label);
    const { status, name, recipientRole, isStanding } = data;
    if (status === 'notSent') return kit.message(NOT_SENT_TEXT);
    if (status === 'missing' || recipientRole === undefined) {
      return kit.message(OLD_BUTTON_TEXT);
    }
    const who = name ?? FALLBACK_NAMES[recipientRole];
    if (!isStanding) {
      return kit.message(
        `Снимать нечего: отзыв уже снят или не написан.\n\n👤 Кому: ${who}`,
      );
    }
    return kit.message(
      new TextBuilder()
        .bold('🚫 Снять отзыв?')
        .paragraph()
        .text(`👤 Кому: ${who}`)
        .paragraph()
        .text(
          'Отзыв будет отмечен как снятый. Прежний текст останется виден всем.',
        )
        .build(),
    );
  },
});
