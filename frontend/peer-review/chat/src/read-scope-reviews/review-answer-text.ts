import type { LocalZone } from '@o-scl/kernel';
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

type Occasion = ReviewAnswerCard['occasion'];

/**
 * Карточка отзыва из polis в чате — общая у экранов чтения отзывов (кирпич
 * модуля, вход `public.ts`). Шапка учёбы: повод словами круга, поток, ментор и
 * срок; ниже — когда написан, кто кому, сколько спрошенных ответило и сами
 * слова, а под ними ответ адресата. Чего в записи нет, того нет и в тексте.
 * Не влезает — режется ответ; мало и этого — отзыв, но ответ не пропадает.
 * Обрезанное видно по «…». Даты — в зоне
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
   * Дописывает карточку к тексту экрана, начиная с нового абзаца. Возвращает,
   * обрезан ли отзыв или ответ на него: тогда нужен ход к целому.
   */
  appendTo(text: TextBuilder, card: ReviewAnswerCard): boolean {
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
        .bold('📊 В срок ответили:')
        .text(` ${card.answered} из ${card.asked}`);
    }
    const { ownWord } = card;
    text.paragraph().text('💬 «');
    if (ownWord === undefined) return this.quote(text, card.text);
    const { name = UNKNOWN_NAME } = card.recipient;
    const own = `✍️ ${name}, ${this.zone.formatDate(ownWord.at)}: «`;
    // Место под ответ держим до отзыва: хотя бы «…» от него видно.
    const isCut = this.quote(text, card.text, `\n\n${own}…»`);
    text.paragraph().text(own);
    return this.quote(text, ownWord.text) || isCut;
  }

  /** Слова до закрывающей кавычки — в то место, что осталось. Возвращает, обрезаны ли. */
  private quote(text: TextBuilder, words: string, below = ''): boolean {
    const { max, unit } = this.limit;
    const length = new TextLength(unit);
    const rest = max - length.of(text.build()) - length.ofString(`»${below}`);
    const shown = new TextTrimmer({ max: rest, unit }).trimString(words);
    text.text(`${shown}»`);
    return shown !== words;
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
