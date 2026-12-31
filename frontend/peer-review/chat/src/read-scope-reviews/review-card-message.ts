import type { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard } from '@o-scl/ui';
import type { TextBuilder, ViewKit, ViewOption } from 'dmg-ui/chat-ui';
import { ViewRows } from 'dmg-ui/chat-ui';
import { ReviewAnswerText } from './review-answer-text';

/**
 * Сообщение с карточкой отзыва — общее у экранов чтения (кирпич модуля, вход
 * `public.ts`): карточка под заголовком экрана, листание одним рядом и ходы с
 * карточки. Своё слово обрезано — ход к целому назван прямо; читать дальше нечего —
 * хода нет.
 *
 * @see ./review-card-message.test.ts
 */
export class ReviewCardMessage {
  constructor(
    private readonly kit: Pick<ViewKit, 'capabilities' | 'options' | 'message'>,
    private readonly zone: LocalZone,
  ) {}

  /** `text` — начатый заголовком экрана. */
  under(text: TextBuilder, card: ReviewAnswerCard) {
    const { kit, zone } = this;
    const limit = kit.capabilities.textWithOptions;
    const isCut = new ReviewAnswerText(zone, limit).appendTo(text, card);
    const options = kit.options.flatMap((option) =>
      ReviewCardMessage.optionOf(option, card, isCut),
    );
    return kit.message(
      text.build(),
      ViewRows.of(options).join('pages', ['prev', 'next']).options,
    );
  }

  private static optionOf(
    option: ViewOption,
    { hasPast, ownWord }: ReviewAnswerCard,
    isCut: boolean,
  ): readonly ViewOption[] {
    if (option.kind !== 'action') return [option];
    if (option.name === 'history') {
      if (!hasPast && !isCut) return [];
      if (!isCut) return [option];
      const label = hasPast ? '🕓 Целиком и прежний текст' : '🕓 Целиком';
      return [{ ...option, label }];
    }
    return option.name === 'ownWord' && ownWord?.text !== undefined
      ? [{ ...option, label: '✍️ Исправить своё' }]
      : [option];
  }
}
