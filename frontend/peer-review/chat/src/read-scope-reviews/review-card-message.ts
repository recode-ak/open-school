import type { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard } from '@o-scl/ui';
import type { TextBuilder, ViewKit, ViewOption } from 'dmg-ui/chat-ui';
import { ViewRows } from 'dmg-ui/chat-ui';
import { ReviewAnswerText } from './review-answer-text';

/**
 * Сообщение с карточкой отзыва — общее у экранов чтения (кирпич модуля, вход
 * `public.ts`): карточка под заголовком экрана, листание одним рядом и ходы с
 * карточки. Всё влезло — хода «Целиком» нет.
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
    { ownWord }: ReviewAnswerCard,
    isCut: boolean,
  ): readonly ViewOption[] {
    if (option.kind !== 'action') return [option];
    if (option.name === 'whole') return isCut ? [option] : [];
    return option.name === 'ownWord' && ownWord !== undefined
      ? [{ ...option, label: '✏️ Редактировать ответ' }]
      : [option];
  }
}
