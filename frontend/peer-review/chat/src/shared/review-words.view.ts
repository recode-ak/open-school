import { LocalZone } from '@o-scl/kernel';
import { ReviewWordsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import { ReviewQuote } from './review-quote';
import {
  EDIT_HINT,
  FALLBACK_NAMES,
  INPUT_REFUSALS,
  INVITATION,
  PRINCIPLES,
} from './review-texts';
import { LATE_TEXTS, OLD_BUTTON_TEXT } from './round-texts';

/**
 * Ввод отзыва в беседе: о ком, подсказка «кто о ком» либо записанный текст и как его
 * сменить. Кто прочтёт и когда — один раз, перед первым отзывом. Текст шлют сразу,
 * поэтому кнопки «Написать» нет.
 */
export const ReviewWordsView = ScreenPresenter.of(ReviewWordsScreenDef, {
  caught: INPUT_REFUSALS,
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewWordsScreenDef.label);
    const { status, closesAt = 0, review } = data;
    const shown = ReviewOptions.of(kit.options).without('write');
    if (status === 'missing') return kit.message(OLD_BUTTON_TEXT, shown.list());
    const options = shown.hubWithoutBack().list();
    if (status === 'closed' || status === 'returned') {
      return kit.message(LATE_TEXTS[status], options);
    }
    if (status === 'mentorFirst') {
      return kit.message('О соучениках — после отзыва о менторе.', options);
    }
    if (status === 'noRecipient' || review === undefined) {
      return kit.message('⚠️ Об этом человеке здесь не спрашивают.', options);
    }
    const { myRole, recipientRole, subjectOutcome, currentText } = review;
    const profile = CampaignProfiles.of(review.context);
    const whom = profile.recipientLabel(recipientRole, myRole);
    const text = profile
      .askHeader(new TextBuilder(), review.title)
      .line()
      .text(`👤 ${whom}${review.name === undefined ? '' : `: ${review.name}`}`)
      .paragraph();
    if (currentText !== undefined) {
      text
        .text('Твой отзыв:')
        .paragraph()
        .text(ReviewQuote.of(currentText, kit.capabilities.textWithOptions))
        .paragraph()
        .text(
          status === 'open'
            ? 'Отправь его как есть или пришли новый текст.'
            : EDIT_HINT,
        );
      return kit.message(text.build(), options);
    }
    if (status === 'open') {
      const when = LocalZone.of(context.timeZone).formatDayTime(closesAt);
      text
        .text(INVITATION)
        .paragraph()
        .text(`Откроется, когда ответите оба или выйдет срок: ${when}.`)
        .paragraph();
    }
    const name = review.name ?? FALLBACK_NAMES[recipientRole];
    profile
      .askPrompt(text, { myRole, recipientRole, name, subjectOutcome })
      .paragraph()
      .text(PRINCIPLES);
    return kit.message(text.build(), options);
  },
});
