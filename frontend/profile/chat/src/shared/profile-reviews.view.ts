import { ReviewCardMessage } from '@o-scl/fe-peer-review-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { ProfileReviewsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/** Пусто: нейтрально, пол неизвестен. */
const EMPTY = '📭 Отзывов об этом человеке пока нет.';

/**
 * Отзывы о человеке в беседе: заголовок, «Отзывов: N», «· i/N» при нескольких отзывах и общая
 * карточка отзыва модуля `peer-review` (вход `public`). Возврат — автокнопка
 * «Назад» беседы.
 *
 * @see ./profile-reviews.view.test.ts
 */
export const ProfileReviewsView = ScreenPresenter.of(ProfileReviewsScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ProfileReviewsScreenDef.label);

    const text = new TextBuilder().bold(ProfileReviewsScreenDef.label);
    if (data.review === undefined) {
      text.paragraph().text(EMPTY);
      return kit.message(text.build(), kit.options);
    }

    if (data.total > 1) text.text(` · ${data.index + 1}/${data.total}`);
    text.paragraph().bold('Отзывов:').text(` ${data.total}`);
    const zone = LocalZone.of(context.timeZone);
    return new ReviewCardMessage(kit, zone).under(text, data.review);
  },
});
