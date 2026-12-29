import { CountedNoun } from '@o-scl/fe-app';
import type {
  AwaitedPeople,
  AwaitedReviews,
} from './reviews-awaited-text.types';

/** Предел всплывающего ответа на нажатие (Telegram): знаков UTF-16. */
const LIMIT = 200;
/** Людей по именам — не больше; дальше — числом. */
const MAX_NAMES = 3;
const PEOPLE = CountedNoun.of(['человек', 'человека', 'человек']);
const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

/**
 * Причина отключённой «✅ Завершить», когда итог есть у каждого, а поток держат
 * одни отзывы: кто их ещё пишет и до какого дня ждём. Имена — списком после
 * двоеточия: падежа у имён школа не знает.
 *
 * @see ./reviews-awaited-text.test.ts
 */
export class ReviewsAwaitedText {
  private constructor() {}

  static of({ userIds, until }: AwaitedReviews, people: AwaitedPeople): string {
    const day = until === undefined ? undefined : ReviewsAwaitedText.day(until);
    const text = (who: string | undefined) =>
      [
        'Завершить можно после отзывов.',
        ...(who === undefined ? [] : [`${who}.`]),
        ...(day === undefined ? [] : [`Ждём не позже ${day}.`]),
      ].join(' ');

    if (userIds.length === 0) return text(undefined);
    if (userIds.every((id) => id === people.viewerId)) {
      return text('Остались только твои');
    }
    const counted = text(`Ещё пишут: ${PEOPLE.text(userIds.length)}`);
    const named = ReviewsAwaitedText.named(userIds, people);
    if (named === undefined) return counted;
    const full = text(`Ещё пишут: ${named}`);
    return full.length <= LIMIT ? full : counted;
  }

  /** Имена через запятую, «ты» последним; имени нет хоть у одного — нет. */
  private static named(
    userIds: readonly string[],
    { names, viewerId }: AwaitedPeople,
  ): string | undefined {
    if (userIds.length > MAX_NAMES) return undefined;
    const others = userIds
      .filter((id) => id !== viewerId)
      .map((id) => names.get(id) ?? '');
    if (others.includes('')) return undefined;
    const isMine = others.length < userIds.length;
    return [...others, ...(isMine ? ['ты'] : [])].join(', ');
  }

  /** «30 декабря» из `ГГГГ-ММ-ДД`. */
  private static day(until: string): string {
    const [, month, date] = until.split('-').map(Number);
    return `${date} ${MONTHS[(month ?? 1) - 1]}`;
  }
}
