import { LocalZone } from '@o-scl/kernel';
import { ScopeReviewsPolisScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { ReviewAnswerText } from './review-answer-text';

/** Пустой поток. */
const EMPTY_TEXT = '💬 Отзывов по потоку пока нет.';

/**
 * Отзывы потока в беседе: заголовок «Отзывы потока» и «· i/N» при нескольких
 * отзывах, под ним — карточка одного отзыва (поток — в её шапке учёбы). Ещё не
 * подключён: займёт место `ScopeReviewsView`.
 */
export const ScopeReviewsPolisView = ScreenPresenter.of(
  ScopeReviewsPolisScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data === undefined)
        return kit.message(ScopeReviewsPolisScreenDef.label);
      if (data.review === undefined)
        return kit.message(EMPTY_TEXT, kit.options);
      const text = new TextBuilder().bold('💬 Отзывы потока');
      if (data.total > 1) text.text(` · ${data.index + 1}/${data.total}`);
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
