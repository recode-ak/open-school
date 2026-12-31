import { LocalZone } from '@o-scl/kernel';
import { ReviewRevisionScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, TextTrimmer } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import { FALLBACK_NAMES, PRINCIPLES, QUOTE_MAX } from './review-texts';
import { NOT_SENT_TEXT, OLD_BUTTON_TEXT } from './round-texts';

type Review = NonNullable<DataOf<typeof ReviewRevisionScreenDef>['review']>;

/** Когда отзыв увидят: второй ещё не ответил или окно закрыто. */
const whenSeen = ({ isOpened }: Review) =>
  isOpened
    ? 'Отзыв все увидят сразу.\nТому, о ком отзыв, придёт сообщение.'
    : 'Отзыв откроется вместе с остальными.';

/**
 * Правка отправленного отзыва в беседе: что стоит сейчас или когда снято, и что
 * станет с прежним текстом. Текст шлют сразу, поэтому кнопки «Отправить» нет.
 */
export const ReviewRevisionView = ScreenPresenter.of(ReviewRevisionScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewRevisionScreenDef.label);
    const { status, review } = data;
    const options = ReviewOptions.of(kit.options).without('write').list();
    if (status === 'notSent') return kit.message(NOT_SENT_TEXT, options);
    if (status === 'missing' || review === undefined) {
      return kit.message(OLD_BUTTON_TEXT, options);
    }
    const { currentText, takenBackAt, recipientRole } = review;
    const name = review.name ?? FALLBACK_NAMES[recipientRole];
    const profile = CampaignProfiles.of(review.context);
    const text = profile.askHeader(new TextBuilder(), review.title).paragraph();
    if (currentText !== undefined) {
      const quote = new TextTrimmer({
        max: QUOTE_MAX,
        unit: kit.capabilities.textWithOptions.unit,
      }).trimString(currentText);
      text
        .text(`✏️ Твой отзыв — ${name}:`)
        .paragraph()
        .text(`«${quote}»`)
        .paragraph()
        .text('Чтобы исправить, отправь новый текст: прежний останется виден.');
    } else if (takenBackAt !== undefined) {
      const day = LocalZone.of(context.timeZone).formatDate(takenBackAt);
      text
        .text(`🚫 Твой отзыв — ${name} — снят ${day}.`)
        .paragraph()
        .text(
          'Чтобы написать заново, отправь текст сообщением: прежний останется виден.',
        );
    } else {
      const { myRole, subjectOutcome } = review;
      profile.askPrompt(text, { myRole, recipientRole, name, subjectOutcome });
    }
    text.paragraph().text(whenSeen(review)).paragraph().text(PRINCIPLES);
    return kit.message(text.build(), options);
  },
});
