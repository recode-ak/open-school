import { ReviewAnswerText } from '@o-scl/fe-peer-review-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { ProfileReviewsPolisScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

/** Пусто: нейтрально, пол неизвестен. */
const EMPTY = '📭 Отзывов об этом человеке пока нет.';

/**
 * Отзывы о человеке в беседе: заголовок, «Отзывов: N», «· i/N» при нескольких отзывах и общая
 * карточка отзыва модуля `peer-review` (вход `public`). Возврат — автокнопка
 * «Назад» беседы. Ещё не подключён: займёт место `ProfileReviewsView`.
 *
 * @see ./profile-reviews-polis.view.test.ts
 */
export const ProfileReviewsPolisView = ScreenPresenter.of(
  ProfileReviewsPolisScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data === undefined)
        return kit.message(ProfileReviewsPolisScreenDef.label);

      const text = new TextBuilder().bold(ProfileReviewsPolisScreenDef.label);
      if (data.review === undefined) {
        text.paragraph().text(EMPTY);
        return kit.message(text.build(), kit.options);
      }

      if (data.total > 1) text.text(` · ${data.index + 1}/${data.total}`);
      text.paragraph().bold('Отзывов:').text(` ${data.total}`);
      new ReviewAnswerText(LocalZone.of(context.timeZone)).appendTo(
        text,
        data.review,
      );
      return kit.message(
        text.build(),
        ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
      );
    },
  },
);
