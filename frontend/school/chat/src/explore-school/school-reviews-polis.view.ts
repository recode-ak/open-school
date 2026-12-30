import { ReviewAnswerText } from '@o-scl/fe-peer-review-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { SchoolReviewsPolisScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

/**
 * Отзывы о школе в беседе: заголовок с «· i/N» при нескольких отзывах и общая
 * карточка отзыва модуля `peer-review` (вход `public`). Прочитаны не все потоки —
 * строка об этом стоит и над карточкой, и когда отзывов нет. Возврат в хаб —
 * автокнопка «Назад» беседы (D-UI-108). Ещё не подключён: займёт место
 * `SchoolReviewsView`.
 *
 * @see ./school-reviews-polis.view.test.ts
 */
export const SchoolReviewsPolisView = ScreenPresenter.of(
  SchoolReviewsPolisScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data === undefined) {
        return kit.message(SchoolReviewsPolisScreenDef.label);
      }
      const { review, index, total, onlyLatest } = data;
      const text = new TextBuilder();
      if (review === undefined) text.text('💬 Пока нет отзывов о школе.');
      else text.bold('💬 Отзывы о школе');
      if (total > 1) text.text(` · ${index + 1}/${total}`);
      if (onlyLatest !== undefined) {
        text
          .paragraph()
          .text(`ℹ️ Здесь отзывы последних потоков: ${onlyLatest}.`);
      }
      if (review === undefined) return kit.message(text.build());
      new ReviewAnswerText(LocalZone.of(context.timeZone)).appendTo(
        text,
        review,
      );
      return kit.message(
        text.build(),
        ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
      );
    },
  },
);
