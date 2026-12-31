import {
  CampaignAuthorRoleSchema,
  CampaignContextSchema,
  ReviewTextSchema,
  ReviseReviewUcDef,
  StudentOutcomeSchema,
} from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  GetRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewRecipientRole } from './review-data';
import { CAMPAIGN_A, MENTOR, PEER_A, STREAM_TITLE } from './review-examples';
import { ReviewGuideScreenDef } from './review-guide.screen';
import { ReviewRoundScreenDef } from './review-round.screen';
import { SentReviewStatus } from './review-round-data';

const review = v.object({
  title: v.optional(
    v.pipe(
      v.string(),
      v.description('Название потока; нет — сервис не ответил'),
    ),
  ),
  context: CampaignContextSchema,
  myRole: CampaignAuthorRoleSchema,
  recipientRole: ReviewRecipientRole,
  name: v.optional(
    v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
  ),
  subjectOutcome: StudentOutcomeSchema,
  isOpened: v.pipe(
    v.boolean(),
    v.description('Окно закрылось: новый текст сразу увидят все'),
  ),
  currentText: v.optional(
    F.sensitive(
      v.pipe(
        v.string(),
        v.description('Отзыв, что стоит сейчас; нет — не писал или снял'),
      ),
    ),
  ),
  takenBackAt: v.optional(
    F.timestamp('когда я снял отзыв; нет — не снимал или окно ещё открыто'),
  ),
});

const TO_MENTOR = {
  ...{ title: STREAM_TITLE, context: 'stream_fate', myRole: 'subject' },
  ...{ recipientRole: 'mentor', name: 'Анна Ли' },
  ...{ subjectOutcome: 'completed_passed', isOpened: true },
} as const;
const CURRENT = 'Помогала разбираться с асинхронностью, спасибо за терпение.';

const params = (recipientId: string) => ({
  campaignId: CAMPAIGN_A,
  recipientId,
});

/**
 * Отзыв после «Готово»: исправить тот, что стоит, или написать заново вместо
 * снятого. Уходит сразу, без «Готово», а прежний текст остаётся виден, — поэтому
 * экран отдельный от ввода черновика.
 */
export const ReviewRevisionScreenDef = ScreenDef.define({
  name: 'reviewRevision',
  label: 'Исправить отзыв',
  description:
    'Новый текст отправленного отзыва одному человеку: исправить, написать впервые или заново вместо снятого. Прежний текст остаётся виден.',
  hint: 'Отправь новый текст: прежний останется виден',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
    recipientId: F.uuid('адресата отзыва'),
  }),
  reads: [GetMyAnswerUcDef, GetRoundUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: SentReviewStatus,
    review: v.optional(review),
  }),
  actions: {
    write: {
      label: '✍️ Отправить',
      description: 'Ставит новый текст отзыва; прежний остаётся виден.',
      hint: 'Просто отправь новый текст отзыва сообщением',
      uc: ReviseReviewUcDef,
      input: v.object({
        text: v.pipe(
          // Описание — до преобразования: после него граф его не видит.
          F.sensitive(v.pipe(v.string(), v.description('Новый текст отзыва'))),
          v.transform((text) => text.trim()),
          ReviewTextSchema,
        ),
      }),
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
    guide: {
      label: '❔ Как писать отзыв',
      description: 'Справка по отзыву.',
      hint: 'Короткие принципы честного и полезного отзыва',
      to: (): readonly AnyScreenDef[] => [ReviewGuideScreenDef],
    },
    toRound: {
      label: '↩️ К окну отзывов',
      description: 'Окно, где видно, о ком написано.',
      hint: 'Вернуться к окну отзывов, ничего не меняя',
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
  },
  primary: 'write',
  catches: [
    AnswerErrors.NOT_ASKED,
    AnswerErrors.NOT_FINISHED,
    AnswerErrors.TOO_LONG,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    revised: {
      label: 'Готово: новый текст отзыва записан.',
      description: 'Новый текст стоит, прежний виден рядом.',
    },
    notRevised: {
      label:
        'Не знаем, записан ли отзыв: часть школы не отвечает. Сохрани текст и проверь через пару минут.',
      description: 'polis не ответил: текст остался у человека.',
    },
    full: {
      label:
        'Больше исправить нельзя: прежних текстов слишком много. Снять отзыв можно.',
      description: 'Ответ с прежними текстами вырос до предела polis.',
    },
  },
  examples: {
    revise: {
      label: 'Исправить',
      description: 'Отзыв стоит, окно закрылось: виден нынешний текст.',
      params: params(MENTOR),
      data: { status: 'ready', review: { ...TO_MENTOR, currentText: CURRENT } },
    },
    waiting: {
      label: 'Исправить до открытия',
      description:
        'Второй ещё не ответил: новый текст откроется вместе со всеми.',
      params: params(MENTOR),
      data: {
        status: 'ready',
        review: { ...TO_MENTOR, isOpened: false, currentText: CURRENT },
      },
    },
    again: {
      label: 'Написать заново',
      description: 'Отзыв снят: пишут новый, прежний остаётся виден.',
      params: params(MENTOR),
      data: {
        status: 'ready',
        review: { ...TO_MENTOR, takenBackAt: Date.UTC(2027, 0, 5, 7) },
      },
    },
    first: {
      label: 'Впервые после «Готово»',
      description: 'Об этом человеке до «Готово» не писали; имя не прочитано.',
      params: params(PEER_A),
      data: {
        status: 'ready',
        review: {
          ...{ context: 'stream_fate', myRole: 'subject', isOpened: false },
          ...{ recipientRole: 'student', subjectOutcome: 'completed_passed' },
        },
      },
    },
    notSent: {
      label: '«Готово» не нажато',
      description: 'Отзыв пишут в окне, исправлять ещё нечего.',
      params: params(MENTOR),
      data: { status: 'notSent' },
    },
    missing: {
      label: 'Старая кнопка',
      description: 'Окна нет, или о человеке в нём не спрашивают.',
      params: params(MENTOR),
      data: { status: 'missing' },
    },
  },
});
