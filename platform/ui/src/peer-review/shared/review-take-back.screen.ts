import { ReviseReviewUcDef } from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  GetRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewRecipientRole } from './review-data';
import { CAMPAIGN_A, MENTOR } from './review-examples';
import { ReviewRoundScreenDef } from './review-round.screen';
import { SentReviewStatus } from './review-round-data';

const params = { campaignId: CAMPAIGN_A, recipientId: MENTOR };

/**
 * Снять ли отзыв об одном человеке. Отдельный экран, а не подтверждение действия:
 * тексты подтверждения не подставляют имя, а назвать человека нужно — отзывов в
 * окне несколько.
 */
export const ReviewTakeBackScreenDef = ScreenDef.define({
  name: 'reviewTakeBack',
  label: 'Снять отзыв',
  description:
    'Вопрос перед снятием отправленного отзыва об одном человеке: отзыв отметят как снятый, прежний текст останется виден.',
  hint: 'Снять отзыв: прежний текст останется виден',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
    recipientId: F.uuid('адресата отзыва'),
  }),
  reads: [GetMyAnswerUcDef, GetRoundUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: SentReviewStatus,
    name: v.optional(
      v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
    ),
    recipientRole: v.optional(ReviewRecipientRole),
    isStanding: v.pipe(
      v.boolean(),
      v.description('Отзыв стоит; нет — снимать нечего'),
    ),
  }),
  actions: {
    takeBack: {
      label: '🚫 Снять',
      description:
        'Отмечает отзыв снятым; прежний текст остаётся виден, написать заново можно.',
      hint: 'Снять отзыв: прежний текст останется виден',
      uc: ReviseReviewUcDef,
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
    toRound: {
      label: '↩️ К окну отзывов',
      description: 'Возврат в окно, отзыв не тронут.',
      hint: 'Вернуться к окну отзывов, ничего не меняя',
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
  },
  catches: [
    AnswerErrors.NOT_ASKED,
    AnswerErrors.NOT_FINISHED,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    takenBack: {
      label: 'Отзыв снят. Прежний текст остался виден.',
      description: 'Отзыв отмечен снятым.',
    },
    notTakenBack: {
      label:
        'Не знаем, снят ли отзыв: часть школы не отвечает. Проверь через пару минут.',
      description: 'polis не ответил на снятие.',
    },
  },
  examples: {
    ask: {
      label: 'Вопрос',
      description: 'Отзыв стоит: названо, о ком он.',
      params,
      data: {
        ...{ status: 'ready', isStanding: true },
        ...{ name: 'Анна Ли', recipientRole: 'mentor' },
      },
    },
    unnamed: {
      label: 'Имя не прочитано',
      description: 'Вместо имени — роль.',
      params,
      data: { status: 'ready', isStanding: true, recipientRole: 'mentor' },
    },
    nothing: {
      label: 'Снимать нечего',
      description: 'Отзыв уже снят или его не было.',
      params,
      data: { status: 'ready', isStanding: false, recipientRole: 'mentor' },
    },
    notSent: {
      label: '«Готово» не нажато',
      description: 'Отзыв ещё черновик.',
      params,
      data: { status: 'notSent', isStanding: false },
    },
    missing: {
      label: 'Старая кнопка',
      description: 'Окна нет, или о человеке в нём не спрашивают.',
      params,
      data: { status: 'missing', isStanding: false },
    },
  },
});
