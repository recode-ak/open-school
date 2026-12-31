import { LocalZone } from '@o-scl/kernel';
import { NOT_NOW_TEXTS, WholeReviewScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { UNKNOWN_NAME } from '../shared/review-texts';
import { OLD_BUTTON_TEXT } from '../shared/round-texts';

/** Отзыв и ответ на него целиком в беседе: один текст на странице. */
export const WholeReviewView = ScreenPresenter.of(WholeReviewScreenDef, {
  caught: NOT_NOW_TEXTS,
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(WholeReviewScreenDef.label);
    const { entry, author = UNKNOWN_NAME, recipient = UNKNOWN_NAME } = data;
    if (entry === undefined) return kit.message(OLD_BUTTON_TEXT, kit.options);
    const isReview = entry.kind === 'review';
    const text = new TextBuilder().bold(isReview ? '💬 Отзыв' : '💬 Ответ');
    if (data.total > 1) text.text(` · ${data.index + 1}/${data.total}`);
    const [from, to] = isReview ? [author, recipient] : [recipient, author];
    text
      .paragraph()
      .bold('✍️ От:')
      .text(` ${from}`)
      .line()
      .bold('👤 Кому:')
      .text(` ${to}`)
      .line()
      .bold('📅 Написано:')
      .text(` ${LocalZone.of(context.timeZone).formatDate(entry.at)}`)
      .paragraph()
      .text(`«${entry.text}»`);
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
