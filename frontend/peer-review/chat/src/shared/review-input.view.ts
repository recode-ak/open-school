import { ReviewInputScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, TextTrimmer } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import {
  READERS_NOTIFIED,
  READERS_ONE,
  READERS_WITH_MENTEE,
  WINDOW_CLOSED_TEXT,
} from './review-texts';

/** Принципы полезного отзыва — общий блок экрана ввода. */
const PRINCIPLES =
  'Будь честен, пиши правду. Характеризуй навыки, а не людей: лучше описать конкретную ситуацию и свои ощущения, чем повесить ярлык. Такой отзыв приносит пользу.';

/** Цитата текущего отзыва: остальное сообщение — около 400 знаков и имена. */
const QUOTE_MAX = 3000;

/** Слово вместо имени адресата, которого нет в профилях. */
const FALLBACK_NAMES = { mentor: 'ментор', student: 'студент' } as const;

/**
 * Ввод отзыва в беседе: кто прочтёт отзыв, затем подсказка по направлению
 * «кто о ком» либо, при перезаписи, цитата текущего текста (до `QUOTE_MAX` в единице мессенджера).
 * Текст набирают сразу, поэтому кнопки «Написать» нет; «↩️ Мои отзывы» — только
 * когда «Назад» беседы нет.
 */
export const ReviewInputView = ScreenPresenter.of(ReviewInputScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ReviewInputScreenDef.label);
    const options = ReviewOptions.of(kit.options)
      .without('write')
      .hubWithoutBack()
      .list();
    if (data.status === 'missing') {
      return kit.message('⚠️ Кампания не найдена.', options);
    }
    if (data.status === 'noRecipient') {
      return kit.message('⚠️ Адресат недоступен.', options);
    }
    if (data.status === 'closed') {
      return kit.message(WINDOW_CLOSED_TEXT, options);
    }
    const review = data.review;
    if (review === undefined) return kit.message(ReviewInputScreenDef.label);
    const profile = CampaignProfiles.of(review.context);
    const text = profile.askHeader(new TextBuilder(), review.title);
    const name = review.name ?? FALLBACK_NAMES[review.recipientRole];
    // Кто прочтёт и кто узнает — до отправки, первой строкой после заголовка; при
    // перезаписи об уведомлении сказано ниже, у просьбы прислать новый текст.
    const notified =
      review.myRole === 'mentor' ? READERS_WITH_MENTEE : READERS_NOTIFIED;
    const readers = review.currentText === undefined ? notified : READERS_ONE;
    text.paragraph().text(readers).paragraph();
    if (review.currentText === undefined) {
      profile.askPrompt(text, {
        myRole: review.myRole,
        recipientRole: review.recipientRole,
        name,
        subjectOutcome: review.subjectOutcome,
      });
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
          'Отправь новый текст — он заменит текущий, а адресату придёт уведомление.',
        );
    }
    return kit.message(text.paragraph().text(PRINCIPLES).build(), options);
  },
});
