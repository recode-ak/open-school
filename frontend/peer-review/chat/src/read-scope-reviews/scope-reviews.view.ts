import { LocalZone } from '@o-scl/kernel';
import { ScopeReviewsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { ReviewCardMessage } from './review-card-message';

/** Пустой поток. */
const EMPTY_TEXT = '💬 Отзывов по потоку пока нет.';

/**
 * Отзывы потока в беседе: заголовок «Отзывы потока» и «· i/N» при нескольких
 * отзывах, под ним — карточка одного отзыва (поток — в её шапке учёбы).
 */
export const ScopeReviewsView = ScreenPresenter.of(ScopeReviewsScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ScopeReviewsScreenDef.label);
    if (data.review === undefined) return kit.message(EMPTY_TEXT, kit.options);
    const text = new TextBuilder().bold('💬 Отзывы потока');
    if (data.total > 1) text.text(` · ${data.index + 1}/${data.total}`);
    const zone = LocalZone.of(context.timeZone);
    return new ReviewCardMessage(kit, zone).under(text, data.review);
  },
});
