import type { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard, ReviewPersonStatus } from '@o-scl/ui';
import type { TextBuilder } from 'dmg-ui/chat-ui';
import {
  OUTCOME_LABELS,
  SIDE_LABELS,
  UNKNOWN_NAME,
} from '../shared/review-texts';

/** Подписи статуса участника: исходы учёбы и «учится». */
const STATUS_LABELS: Readonly<Record<ReviewPersonStatus, string>> = {
  ...OUTCOME_LABELS,
  studying: 'учится',
};

const NO_WORDS = '💬 Текста больше нет.';

type Occasion = ReviewAnswerCard['occasion'];

/**
 * Карточка отзыва из polis в чате — общая у экранов чтения отзывов (кирпич
 * модуля, вход `public.ts`). Шапка учёбы: повод словами круга, поток, ментор и
 * срок; ниже — когда написан, кто кому, сколько спрошенных ответило и сами
 * слова. Чего в записи нет, того нет и в тексте. Даты — в зоне собеседника
 * (D-90).
 *
 * @see ./review-answer-text.test.ts
 */
export class ReviewAnswerText {
  constructor(private readonly zone: LocalZone) {}

  /** Дописывает карточку к тексту экрана, начиная с нового абзаца. */
  appendTo(text: TextBuilder, card: ReviewAnswerCard): TextBuilder {
    text.paragraph();
    this.occasion(text, card.occasion);
    text
      .paragraph()
      .bold('📅 Отзыв написан:')
      .text(` ${this.zone.formatDate(card.writtenAt)}`)
      .line()
      .bold('✍️ От:')
      .text(` ${ReviewAnswerText.person(card.author)}`)
      .line()
      .bold('👤 Кому:')
      .text(` ${ReviewAnswerText.person(card.recipient)}`);
    // Спросили одного — его отзыв и есть весь ответ, счёт ничего не добавит.
    if (card.asked > 1) {
      text
        .line()
        .bold('📊 Ответили:')
        .text(` ${card.answered} из ${card.asked}`);
    }
    // Автор снял сказанное: запись polis отдаёт, а слов в ней уже нет
    return text
      .paragraph()
      .text(card.text === '' ? NO_WORDS : `💬 «${card.text}»`);
  }

  private occasion(text: TextBuilder, occasion: Occasion): void {
    text.bold('🎯 Повод:').text(` ${occasion.label}`).line();
    if (occasion.stream !== undefined) {
      text.bold('📚 Поток:').text(` «${occasion.stream}»`).line();
    }
    text.bold('🧭 Ментор потока:').text(` ${occasion.mentor ?? UNKNOWN_NAME}`);
    this.study(text, occasion);
  }

  /** Срок учёбы; начала нет — только её итог, нет и конца — ничего. */
  private study(text: TextBuilder, { studiedFrom, settledAt }: Occasion): void {
    if (settledAt === undefined) return;
    const settled = this.zone.formatDate(settledAt);
    text.line();
    if (studiedFrom === undefined) {
      text.bold('🗓 Итог учёбы:').text(` ${settled}`);
    } else {
      const from = this.zone.formatDate(studiedFrom);
      text.bold('🗓 Учёба:').text(` ${from} — ${settled}`);
    }
  }

  /** «Имя (роль, статус)»; нет имени — «неизвестно». */
  private static person(person: ReviewAnswerCard['author']): string {
    const status =
      person.status === undefined ? '' : `, ${STATUS_LABELS[person.status]}`;
    return `${person.name ?? UNKNOWN_NAME} (${SIDE_LABELS[person.role]}${status})`;
  }
}
