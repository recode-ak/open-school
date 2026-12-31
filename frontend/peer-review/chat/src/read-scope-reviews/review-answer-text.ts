import { LocalZone } from '@o-scl/kernel';
import type { ReviewAnswerCard, ReviewPersonStatus } from '@o-scl/ui';
import {
  type TextBuilder,
  TextLength,
  type TextLimit,
  TextTrimmer,
} from 'dmg-ui/chat-ui';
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

type OwnWord = NonNullable<ReviewAnswerCard['ownWord']>;
type Occasion = ReviewAnswerCard['occasion'];

/**
 * Карточка отзыва из polis в чате — общая у экранов чтения отзывов (кирпич
 * модуля, вход `public.ts`). Шапка учёбы: повод словами круга, поток, ментор и
 * срок; ниже — когда написан, кто кому, сколько спрошенных ответило и сами
 * слова, а под ними своё слово адресата. Чего в записи нет, того нет и в тексте.
 * Отзыв стоит целиком; не влезает — режется своё слово. Даты — в зоне
 * собеседника (D-90).
 *
 * @see ./review-answer-text.test.ts
 */
export class ReviewAnswerText {
  /** `limit` — сколько знаков берёт одно сообщение с кнопками. */
  constructor(
    private readonly zone: LocalZone,
    private readonly limit: TextLimit,
  ) {}

  /**
   * Дописывает карточку к тексту экрана, начиная с нового абзаца. Ответ — обрезано
   * ли своё слово: тогда нужен ход к целому.
   */
  appendTo(text: TextBuilder, card: ReviewAnswerCard): boolean {
    text.paragraph();
    this.occasion(text, card.occasion);
    text
      .paragraph()
      .bold('📅 Отзыв написан:')
      .text(` ${this.zone.formatDate(card.writtenAt)}${this.revised(card)}`)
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
    text.paragraph().text(this.words(card));
    return card.ownWord
      ? this.ownWord(text, card.ownWord, card.recipient.name)
      : false;
  }

  private words({ text, takenBackAt }: ReviewAnswerCard): string {
    if (text !== undefined) return `💬 «${text}»`;
    const when = takenBackAt === undefined ? '' : ` ${this.day(takenBackAt)}`;
    return `🚫 Отзыв снят${when}.`;
  }

  private revised({ revisedAt }: ReviewAnswerCard): string {
    return revisedAt === undefined ? '' : `, изменён ${this.day(revisedAt)}`;
  }

  /** Своё слово — в то место, что осталось от отзыва. */
  private ownWord(
    text: TextBuilder,
    { text: words, at, isRevised }: OwnWord,
    name: string = UNKNOWN_NAME,
  ): boolean {
    text.paragraph();
    if (words === undefined) {
      text.text(`✍️ ${name}: своё слово снято ${this.day(at)}.`);
      return false;
    }
    const day = `${isRevised ? 'изменено ' : ''}${this.day(at)}`;
    text.text(`✍️ ${name}, ${day}: «`);
    const { max, unit } = this.limit;
    const length = new TextLength(unit);
    const rest = max - length.of(text.build()) - length.ofString('»');
    const shown = new TextTrimmer({ max: rest, unit }).trimString(words);
    text.text(`${shown}»`);
    return shown !== words;
  }

  /** «5 января»: без года — отметка рядом с датой отзыва. */
  private day(at: number): string {
    return LocalZone.longDay(this.zone.dayOf(at));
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
