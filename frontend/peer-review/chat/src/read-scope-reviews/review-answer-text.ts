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

type OwnWord = NonNullable<ReviewAnswerCard['ownWord']>;
type Occasion = ReviewAnswerCard['occasion'];

/**
 * Карточка отзыва из polis в чате — общая у экранов чтения отзывов (кирпич
 * модуля, вход `public.ts`). Шапка учёбы: повод словами круга, поток, ментор и
 * срок; ниже — когда написан, кто кому, сколько спрошенных ответило и сами
 * слова, а под ними своё слово адресата. Чего в записи нет, того нет и в тексте.
 * Не влезает — режется своё слово; мало и этого — отзыв, но своё слово не пропадает.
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
   * Дописывает карточку к тексту экрана, начиная с нового абзаца. Ответ — обрезано
   * ли отзыв или своё слово: тогда нужен ход к целому.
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
        .bold('📊 В срок ответили:')
        .text(` ${card.answered} из ${card.asked}`);
    }
    const { ownWord } = card;
    const own = ownWord && this.ownWord(ownWord, card.recipient.name);
    // Место под своё слово держим до отзыва: хотя бы «…» от него видно.
    const isCut = this.review(text, card, own ? `\n\n${own}…»` : '');
    if (own === undefined) return isCut;
    text.paragraph().text(own);
    if (ownWord?.text === undefined) return isCut;
    return this.quote(text, ownWord.text) || isCut;
  }

  /** Отзыв или отметка, что он снят; `below` — что ещё встанет под ним. */
  private review(
    text: TextBuilder,
    { text: words, takenBackAt }: ReviewAnswerCard,
    below: string,
  ): boolean {
    text.paragraph();
    if (words !== undefined) return this.quote(text.text('💬 «'), words, below);
    const when =
      takenBackAt === undefined ? '' : ` ${this.zone.formatDate(takenBackAt)}`;
    text.text(`🚫 Отзыв снят${when}.`);
    return false;
  }

  /** Слова до закрывающей кавычки — в то место, что осталось; ответ — обрезаны ли. */
  private quote(text: TextBuilder, words: string, below = ''): boolean {
    const { max, unit } = this.limit;
    const length = new TextLength(unit);
    const rest = max - length.of(text.build()) - length.ofString(`»${below}`);
    const shown = new TextTrimmer({ max: rest, unit }).trimString(words);
    text.text(`${shown}»`);
    return shown !== words;
  }

  private revised({ revisedAt }: ReviewAnswerCard): string {
    return revisedAt === undefined
      ? ''
      : `, изменён ${this.zone.formatDate(revisedAt)}`;
  }

  /** Чьё своё слово и когда; снятое — вся строка, у стоящего дальше сами слова. */
  private ownWord(
    { text: words, at, isRevised }: OwnWord,
    name: string = UNKNOWN_NAME,
  ): string {
    const date = this.zone.formatDate(at);
    return words === undefined
      ? `✍️ ${name}: своё слово снято ${date}.`
      : `✍️ ${name}, ${isRevised ? 'изменено ' : ''}${date}: «`;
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
