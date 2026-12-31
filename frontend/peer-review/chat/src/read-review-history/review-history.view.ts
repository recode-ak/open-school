import { LocalZone } from '@o-scl/kernel';
import { ReviewHistoryScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { UNKNOWN_NAME } from '../shared/review-texts';
import { OLD_BUTTON_TEXT } from '../shared/round-texts';

/** Прежний текст в беседе: чей, до какого дня и сам текст; один на странице. */
export const ReviewHistoryView = ScreenPresenter.of(ReviewHistoryScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewHistoryScreenDef.label);
    const { status, closesAt = 0, entry } = data;
    const zone = LocalZone.of(context.timeZone);
    if (status === 'missing') return kit.message(OLD_BUTTON_TEXT, kit.options);
    if (status === 'open') {
      return kit.message(
        `⏳ Прежний текст откроется, когда закроется окно отзывов: ${zone.formatDayTime(closesAt)}.`,
        kit.options,
      );
    }
    if (entry === undefined) {
      return kit.message('🕓 Прежнего текста нет: его не меняли.', kit.options);
    }
    const isNow = entry.until === undefined;
    const stands =
      entry.kind === 'review' ? '💬 Отзыв целиком' : '💬 Слово рядом с отзывом';
    const text = new TextBuilder().bold(isNow ? stands : '🕓 Прежний текст');
    if (data.total > 1) text.text(` · ${data.index + 1}/${data.total}`);
    const { author = UNKNOWN_NAME, recipient = UNKNOWN_NAME } = data;
    text
      .paragraph()
      .bold('✍️ От:')
      .text(` ${entry.kind === 'review' ? author : recipient}`)
      .line();
    if (entry.kind === 'review') text.bold('👤 Кому:').text(` ${recipient}`);
    else text.bold('📝 К отзыву от:').text(` ${author}`);
    text.line();
    if (entry.until === undefined) {
      text.bold('📅 Написано:').text(` ${zone.formatDate(entry.at ?? 0)}`);
    } else {
      const fate = entry.erased ? 'снят' : 'исправлен';
      text
        .bold('📅 Текст стоял до:')
        .text(` ${zone.formatDate(entry.until)}, потом ${fate}`);
    }
    return kit.message(
      text.paragraph().text(`«${entry.text}»`).build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
