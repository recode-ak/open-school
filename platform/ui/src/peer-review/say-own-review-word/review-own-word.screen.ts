import {
  OwnWordTextSchema,
  REVIEW_TEXT_MAX_LENGTH,
  SayOwnReviewWordUcDef,
} from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  GetRoundUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_NOW_CATCHES } from '../../not-now';
import { ScopeReviewsScreenDef } from '../read-scope-reviews/scope-reviews.screen';
import { STREAM_A, STREAM_TITLE } from '../shared/review-examples';
import { EXAMPLE_CLOSES_AT } from '../shared/review-round-data';

const PARAMS = { roundId: '00000000-0000-4000-8000-0000000e0501' };
const READY = {
  ...{ status: 'ready', streamId: STREAM_A, title: STREAM_TITLE },
} as const;

/**
 * Ответ на отзывы о себе. В polis он один на круг, поэтому экран открывают по
 * кругу, а не по отзыву, и говорят об этом до ввода.
 */
export const ReviewOwnWordScreenDef = ScreenDef.define({
  name: 'reviewOwnWord',
  label: '💬 Ответить',
  description:
    'Тот, о ком написали отзывы, отвечает на них — одним текстом на все отзывы окна; его можно отредактировать.',
  hint: 'Ответь на отзывы о тебе',
  params: v.strictObject({ roundId: F.uuid('круга в polis') }),
  reads: [GetRoundUcDef, GetStreamUcDef],
  data: v.object({
    status: v.pipe(
      v.picklist(['ready', 'early', 'nothing', 'missing']),
      v.description(
        'Можно писать; окно ещё открыто; о человеке здесь не сказано; окна нет',
      ),
    ),
    streamId: v.optional(F.uuid('потока; нет — окна нет')),
    title: v.optional(
      v.pipe(
        v.string(),
        v.description('Название потока; нет — сервис не ответил'),
      ),
    ),
    closesAt: v.optional(F.timestamp('когда окно закроется; нет — закрыто')),
    currentText: v.optional(
      F.sensitive(v.pipe(v.string(), v.description('Ответ, что стоит сейчас'))),
    ),
  }),
  actions: {
    write: {
      label: '💬 Ответить',
      description: 'Ставит ответ рядом с отзывами; повтор сменяет его.',
      hint: 'Просто отправь текст сообщением',
      uc: SayOwnReviewWordUcDef,
      input: v.object({
        text: v.pipe(
          // Описание — до преобразования: после него граф его не видит.
          F.sensitive(v.pipe(v.string(), v.description('Ответ на отзывы'))),
          v.transform((text) => text.trim()),
          OwnWordTextSchema,
        ),
      }),
    },
    toReviews: {
      label: '💬 К отзывам',
      description: 'Отзывы того же потока.',
      hint: 'Вернуться к отзывам потока',
      to: (): readonly AnyScreenDef[] => [ScopeReviewsScreenDef],
    },
  },
  primary: 'write',
  catches: [
    RoundErrors.NOT_FOUND,
    RoundErrors.STILL_OPEN,
    RoundErrors.NOTHING_ABOUT_YOU,
    { error: AnswerErrors.TOO_LONG, form: true },
    ...NOT_NOW_CATCHES,
  ],
  notes: {
    said: {
      label: '💬 Ответ записан. Его можно отредактировать или дополнить.',
      description: 'Ответ записан, его видят все.',
    },
    refused: {
      label:
        'Не записано: ответить здесь сейчас нельзя. Сохрани текст, если он ещё нужен.',
      description: 'polis отказал: окно открыто или о человеке не сказано.',
    },
  },
  examples: {
    first: {
      label: 'Впервые',
      description: 'О человеке написали, он ещё не отвечал.',
      params: PARAMS,
      data: READY,
    },
    said: {
      label: 'Уже отвечено',
      description: 'Ответ стоит: его редактируют.',
      params: PARAMS,
      data: { ...READY, currentText: 'Проект я доделала после потока.' },
    },
    longest: {
      label: 'Предельный текст',
      description: 'Ответ предельной длины: цитата усекается.',
      params: PARAMS,
      data: {
        ...READY,
        currentText: 'Слово '
          .repeat(REVIEW_TEXT_MAX_LENGTH)
          .slice(0, REVIEW_TEXT_MAX_LENGTH),
      },
    },
    early: {
      label: 'Окно открыто',
      description: 'Отзывов ещё не видно — отвечать рано.',
      params: PARAMS,
      data: {
        ...{ status: 'early', streamId: STREAM_A },
        closesAt: EXAMPLE_CLOSES_AT,
      },
    },
    nothing: {
      label: 'О тебе не писали',
      description: 'Экран открыл тот, о ком в этом окне отзывов нет.',
      params: PARAMS,
      data: { status: 'nothing', streamId: STREAM_A },
    },
    missing: {
      label: 'Окна нет',
      description: 'Кнопка из старого сообщения.',
      params: PARAMS,
      data: { status: 'missing' },
    },
  },
});
