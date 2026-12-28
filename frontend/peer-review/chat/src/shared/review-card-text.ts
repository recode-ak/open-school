import type { CampaignContext } from '@o-scl/domain/peer-review/contract';
import type { LocalZone } from '@o-scl/kernel';
import {
  NOT_RECEIVED,
  type ReviewCard,
  type ReviewPersonStatus,
} from '@o-scl/ui';
import type { TextBuilder } from 'dmg-ui/chat-ui';
import { OUTCOME_LABELS, SIDE_LABELS, UNKNOWN_NAME } from './review-texts';

/** Подписи статуса участника: исходы учёбы и «учится». */
const STATUS_LABELS: Readonly<Record<ReviewPersonStatus, string>> = {
  ...OUTCOME_LABELS,
  studying: 'учится',
};

type Occasion = NonNullable<ReviewCard['occasion']>;

/**
 * Повод отзыва по контексту кампании. Без имени и исхода студента: он автор
 * или адресат карточки, статус — там (решение Нурболата, 2026-11-27).
 */
const OCCASION_LABELS: Readonly<Record<CampaignContext, string>> = {
  stream_fate: 'завершение потока',
};

/**
 * Карточка одного отзыва в чате — общая у экранов чтения отзывов (кирпич
 * модуля, вход `public.ts`). Шапка учёбы: повод, поток, ментор потока и срок
 * учёбы — со старта потока до итога; ниже — когда написан, кто кому (имя,
 * роль, статус) и текст. Даты — в зоне места собеседника (D-90).
 */
export class ReviewCardText {
  constructor(private readonly zone: LocalZone) {}

  /** Дописывает карточку к тексту экрана, начиная с нового абзаца. */
  appendTo(text: TextBuilder, card: ReviewCard): TextBuilder {
    text.paragraph();
    if (card.occasion !== undefined) {
      this.occasion(text, card.occasion);
      text.paragraph();
    }
    return text
      .bold('📅 Отзыв написан:')
      .text(` ${this.zone.formatDate(card.writtenAt)}`)
      .line()
      .bold('✍️ От:')
      .text(` ${ReviewCardText.person(card.author)}`)
      .line()
      .bold('👤 Кому:')
      .text(` ${ReviewCardText.person(card.recipient)}`)
      .paragraph()
      .text(`💬 «${card.text}»`);
  }

  /** Шапка учёбы; начала нет — только дата итога. */
  private occasion(text: TextBuilder, occasion: Occasion): void {
    text.bold('🎯 Повод:').text(` ${OCCASION_LABELS[occasion.context]}`).line();
    if (occasion.stream !== undefined || occasion.streamSilent) {
      text
        .bold('📚 Поток:')
        .text(
          occasion.streamSilent ? ` ${NOT_RECEIVED}` : ` «${occasion.stream}»`,
        )
        .line();
    }
    text
      .bold('🧭 Ментор потока:')
      .text(` ${occasion.mentor ?? UNKNOWN_NAME}`)
      .line();
    const settled = this.zone.formatDate(occasion.settledAt);
    if (occasion.studiedFrom === undefined) {
      text.bold('🗓 Итог учёбы:').text(` ${settled}`);
    } else {
      const from = this.zone.formatDate(occasion.studiedFrom);
      text.bold('🗓 Учёба:').text(` ${from} — ${settled}`);
    }
  }

  /** «Имя (роль, статус)»; нет имени — «неизвестно». */
  private static person(person: ReviewCard['author']): string {
    const status =
      person.status === undefined ? '' : `, ${STATUS_LABELS[person.status]}`;
    return `${person.name ?? UNKNOWN_NAME} (${SIDE_LABELS[person.role]}${status})`;
  }
}
