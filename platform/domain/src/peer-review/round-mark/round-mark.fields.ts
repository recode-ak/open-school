import { F } from 'dmg-core';
import * as v from 'valibot';
import { REVIEW_TEXT_MAX_LENGTH } from '../review/review.constants';

/** Как у отзыва: длиннее не влезает в одно сообщение Telegram вместе с шапкой. */
export const OWN_WORD_MAX_LENGTH = REVIEW_TEXT_MAX_LENGTH;

/** Своё слово рядом с отзывами о себе: коротким быть вправе. */
export const OwnWordTextSchema = v.pipe(
  F.meaning(v.string(), {
    label: 'Своё слово',
    hint: 'Что важно знать тому, кто прочтёт отзывы о тебе',
  }),
  v.regex(/\S/, 'Напиши хотя бы слово.'),
  v.maxLength(
    OWN_WORD_MAX_LENGTH,
    `Поместится до ${OWN_WORD_MAX_LENGTH} символов. Пожалуйста, сократи.`,
  ),
);
