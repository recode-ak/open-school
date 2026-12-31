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
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ScopeReviewsScreenDef } from '../read-scope-reviews/scope-reviews.screen';
import { STREAM_A, STREAM_TITLE } from '../shared/review-examples';
import { EXAMPLE_CLOSES_AT } from '../shared/review-round-data';

const PARAMS = { roundId: '00000000-0000-4000-8000-0000000e0501' };
const READY = {
  ...{ status: 'ready', streamId: STREAM_A, title: STREAM_TITLE },
} as const;

/**
 * Своё слово рядом с отзывами о себе. В polis оно одно на круг, поэтому экран
 * открывают по кругу, а не по отзыву, и говорят об этом до ввода.
 */
export const ReviewOwnWordScreenDef = ScreenDef.define({
  name: 'reviewOwnWord',
  label: '✍️ Дописать своё',
  description:
    'Тот, о ком написали отзывы, ставит рядом своё слово — одно на все отзывы окна; его можно исправить и снять, прежнее остаётся видно.',
  hint: 'Добавь своё рядом с отзывами о тебе',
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
      F.sensitive(
        v.pipe(v.string(), v.description('Своё слово, что стоит сейчас')),
      ),
    ),
  }),
  actions: {
    write: {
      label: '✍️ Дописать',
      description: 'Ставит своё слово рядом с отзывами; повтор сменяет его.',
      hint: 'Просто отправь текст сообщением',
      uc: SayOwnReviewWordUcDef,
      input: v.object({
        text: v.pipe(
          // Описание — до преобразования: после него граф его не видит.
          F.sensitive(v.pipe(v.string(), v.description('Своё слово'))),
          v.transform((text) => text.trim()),
          OwnWordTextSchema,
        ),
      }),
    },
    erase: {
      label: '🚫 Снять',
      description:
        'Снимает своё слово после подтверждения; прежний текст остаётся виден, написать заново можно.',
      hint: 'Снять своё слово: прежний текст останется виден',
      uc: SayOwnReviewWordUcDef,
      confirm: {
        label:
          'Твоё слово будет отмечено как снятое. Прежний текст останется виден всем.',
        description: 'Написать заново можно в любой день.',
      },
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
    RoundErrors.NO_OWN_WORD,
    AnswerErrors.TOO_LONG,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    said: {
      label: 'Готово: твоё слово стоит рядом с отзывами.',
      description: 'Слово записано, его видят все.',
    },
    erased: {
      label: 'Твоё слово снято, прежний текст остался виден.',
      description: 'Слово отмечено снятым.',
    },
    notSaid: {
      label:
        'Не знаем, записано ли: часть школы не отвечает. Сохрани текст и проверь через пару минут.',
      description: 'polis не ответил: текст остался только у человека.',
    },
    full: {
      label:
        'Больше исправить нельзя: прежних текстов слишком много. Снять своё слово можно.',
      description: 'Своё слово с прежними текстами выросло до предела polis.',
    },
    refused: {
      label:
        'Не записано: в этом окне дописать своё сейчас нельзя. Сохрани текст, если он ещё нужен.',
      description: 'polis отказал: окно открыто или о человеке не сказано.',
    },
    notErased: {
      label:
        'Не знаем, снято ли: часть школы не отвечает. Проверь через пару минут.',
      description: 'polis не ответил на снятие.',
    },
  },
  examples: {
    first: {
      label: 'Впервые',
      description: 'О человеке написали, своего он ещё не говорил.',
      params: PARAMS,
      data: READY,
    },
    said: {
      label: 'Уже сказано',
      description: 'Слово стоит: его исправляют или снимают.',
      params: PARAMS,
      data: { ...READY, currentText: 'Проект я доделала после потока.' },
    },
    longest: {
      label: 'Предельный текст',
      description: 'Слово предельной длины: цитата усекается.',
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
      description: 'Отзывов ещё не видно — дописывать рано.',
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
