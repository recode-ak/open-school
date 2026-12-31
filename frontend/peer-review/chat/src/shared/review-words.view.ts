import { REVIEW_READERS, ReviewWordsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, TextTrimmer } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import { FALLBACK_NAMES, PRINCIPLES, QUOTE_MAX } from './review-texts';
import { LATE_TEXTS, OLD_BUTTON_TEXT, SentText } from './round-texts';

/**
 * Ввод отзыва в беседе: кто прочтёт, подсказка «кто о ком» либо записанный текст
 * и как его переписать. Текст шлют сразу, поэтому кнопки «Написать» нет.
 */
export const ReviewWordsView = ScreenPresenter.of(ReviewWordsScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewWordsScreenDef.label);
    const { status, closesAt = 0, review } = data;
    const shown = ReviewOptions.of(kit.options).without('write');
    if (status === 'missing') return kit.message(OLD_BUTTON_TEXT, shown.list());
    const options = shown.hubWithoutBack().list();
    if (status === 'closed' || status === 'returned') {
      return kit.message(LATE_TEXTS[status], options);
    }
    if (status === 'sent' || status === 'opened') {
      const sent = SentText.of(status, closesAt, context.timeZone);
      return kit.message(
        `${sent} Исправить или снять отзыв можно в окне отзывов.`,
        options,
      );
    }
    if (status === 'noRecipient' || review === undefined) {
      return kit.message('⚠️ Об этом человеке здесь не спрашивают.', options);
    }
    const profile = CampaignProfiles.of(review.context);
    const text = profile
      .askHeader(new TextBuilder(), review.title)
      .paragraph()
      .text(`${REVIEW_READERS.one} До «Готово» его никто не увидит.`)
      .paragraph();
    const name = review.name ?? FALLBACK_NAMES[review.recipientRole];
    if (review.currentText === undefined) {
      const { myRole, recipientRole, subjectOutcome } = review;
      profile.askPrompt(text, { myRole, recipientRole, name, subjectOutcome });
    } else {
      const quote = new TextTrimmer({
        max: QUOTE_MAX,
        unit: kit.capabilities.textWithOptions.unit,
      }).trimString(review.currentText);
      text
        .text(`✏️ Твой отзыв — ${name}:`)
        .paragraph()
        .text(`«${quote}»`)
        .paragraph()
        .text(
          'Чтобы переписать, отправь новый текст: пока не нажато «Готово», прежний никто не увидит.',
        );
    }
    return kit.message(text.paragraph().text(PRINCIPLES).build(), options);
  },
});
