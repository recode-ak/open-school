import {
  CampaignAuthorRoleSchema,
  CampaignContextSchema,
  REVIEW_TEXT_MAX_LENGTH,
  ReviewTextSchema,
  StudentOutcomeSchema,
  WriteReviewUcDef,
} from '@o-scl/domain/peer-review/contract';
import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_NOW, NOT_NOW_CATCHES } from '../../not-now';
import { ReviewRoundsScreenDef } from '../write-round-reviews/review-rounds.screen';
import { ReviewRecipientRole } from './review-data';
import {
  CAMPAIGN_A,
  MENTOR,
  PEER_A,
  PEER_B,
  STREAM_TITLE,
  STUDENT,
} from './review-examples';
import { ReviewGuideScreenDef } from './review-guide.screen';
import { ReviewRoundScreenDef } from './review-round.screen';
import {
  EXAMPLE_CLOSES_AT,
  REVIEW_ROUND_STATUSES,
  ReviewRoundFields,
} from './review-round-data';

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
  currentText: v.optional(
    F.sensitive(
      v.pipe(
        v.string(),
        v.description('Мой записанный отзыв; нет — о нём не писал'),
      ),
    ),
  ),
});

const BASE = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  recipientRole: 'student',
  name: 'Пётр Ким',
  subjectOutcome: 'completed_passed',
} as const;

const TO_MENTOR = {
  ...BASE,
  recipientRole: 'mentor',
  name: 'Анна Ли',
} as const;

const CURRENT = 'Помогал разбираться с асинхронностью, спасибо за терпение.';

const LONG_TEXT = 'Спасибо за совместную работу над проектом. '
  .repeat(100)
  .slice(0, REVIEW_TEXT_MAX_LENGTH);

const params = (recipientId: string) => ({
  campaignId: CAMPAIGN_A,
  recipientId,
});

/**
 * Один отзыв: написать, дополнить, отредактировать. Первый — о менторе, а у ментора
 * о студенте: с ним или с «Пропустить» ответ закончен, и дальше экран сам
 * предлагает соучеников по одному. Каждый отзыв уходит сразу. Имя и ключи адреса
 * прежние — для кнопок старых сообщений.
 */
export const ReviewWordsScreenDef = ScreenDef.define({
  name: 'reviewInput',
  label: 'Отзыв',
  description:
    'Отзыв одному человеку: написать, отредактировать или пропустить. Первым пишут о менторе (ментор — о студенте), о соучениках — после, по одному.',
  hint: 'Напиши отзыв или пропусти',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
    recipientId: F.uuid('адресата отзыва'),
  }),
  reads: [GetMyAnswerUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: v.pipe(
      v.picklist([...REVIEW_ROUND_STATUSES, 'mentorFirst', 'noRecipient']),
      v.description(
        'Окно, как на его экране; ещё — о соученике пишут после ментора; о таком человеке здесь не спрашивают',
      ),
    ),
    closesAt: v.optional(ReviewRoundFields.closesAt),
    review: v.optional(review),
    nextId: v.optional(
      F.uuid('следующего, о ком ещё не написано; нет — этот последний'),
    ),
  }),
  actions: {
    write: {
      label: '✍️ Написать',
      description:
        'Записывает отзыв; повтор ставит новый текст вместо прежнего. Первый отзыв заканчивает ответ. Дальше — следующий человек, а после последнего — окно.',
      hint: 'Просто отправь текст отзыва сообщением',
      uc: WriteReviewUcDef,
      input: v.object({
        text: v.pipe(
          // Описание — до преобразования: после него граф его не видит.
          F.sensitive(v.pipe(v.string(), v.description('Текст отзыва'))),
          v.transform((text) => text.trim()),
          ReviewTextSchema,
        ),
      }),
      to: (): readonly AnyScreenDef[] => [
        ReviewWordsScreenDef,
        ReviewRoundScreenDef,
      ],
    },
    finish: {
      label: '⏭ Пропустить',
      description:
        'Ответ закончен без отзыва о менторе, а у ментора — о студенте; написать можно и потом.',
      hint: 'Не писать сейчас: написать можно и потом',
      uc: FinishAnswerUcDef,
      to: (): readonly AnyScreenDef[] => [
        ReviewWordsScreenDef,
        ReviewRoundScreenDef,
      ],
    },
    send: {
      label: '✅ Отправить',
      description:
        'Отзыв записался, а ответ закончить не вышло: заканчивает его с этим текстом.',
      hint: 'Отправить этот текст как есть',
      uc: FinishAnswerUcDef,
      to: (): readonly AnyScreenDef[] => [
        ReviewWordsScreenDef,
        ReviewRoundScreenDef,
      ],
    },
    skip: {
      label: '⏭ Пропустить',
      description: 'К следующему человеку, а после последнего — к окну.',
      hint: 'Не писать о нём сейчас: написать можно и потом',
      to: (): readonly AnyScreenDef[] => [
        ReviewWordsScreenDef,
        ReviewRoundScreenDef,
      ],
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
      hint: 'Посмотреть, о ком уже написано',
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
    hub: {
      label: '↩️ Мои отзывы',
      description: 'Все окна человека с первой страницы.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
  },
  primary: 'write',
  catches: [
    AnswerErrors.NOT_ASKED,
    AnswerErrors.NOT_FINISHED,
    AnswerErrors.FINISHED,
    RoundErrors.CLOSED,
    { error: AnswerErrors.TOO_LONG, form: true },
    ...NOT_NOW_CATCHES,
  ],
  notes: {
    written: {
      label: '📝 Отзыв записан. Его можно отредактировать или дополнить.',
      description: 'Отзыв записан; прочёл ли его адресат, экран не обещает.',
    },
    notNow: {
      label: NOT_NOW,
      description: 'polis не ответил: повтор доведёт до конца.',
    },
  },
  examples: {
    toMentor: {
      label: 'Ментору',
      description: 'Студент закончил учёбу; первым пишет о менторе.',
      params: params(MENTOR),
      data: {
        ...{ status: 'open', closesAt: EXAMPLE_CLOSES_AT, nextId: PEER_A },
        review: TO_MENTOR,
      },
    },
    toMentorLeft: {
      label: 'Ментору, ушёл',
      description: 'Студент ушёл из потока: ментор — единственный.',
      params: params(MENTOR),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: { ...TO_MENTOR, subjectOutcome: 'dropped' },
      },
    },
    mentorToStudent: {
      label: 'Ментор студенту',
      description: 'Ментор пишет о студенте.',
      params: params(STUDENT),
      data: {
        status: 'open',
        closesAt: EXAMPLE_CLOSES_AT,
        review: { ...BASE, myRole: 'mentor', name: 'Иван Соколов' },
      },
    },
    toPeer: {
      label: 'Соученику',
      description: 'О менторе написано или пропущено, дальше — соученики.',
      params: params(PEER_A),
      data: {
        ...{ status: 'finished', closesAt: EXAMPLE_CLOSES_AT, nextId: PEER_B },
        review: BASE,
      },
    },
    unsent: {
      label: 'Записан, но не отправлен',
      description:
        'polis замолчал между записью и окончанием ответа: текст цел, его отправляют или заменяют.',
      params: params(MENTOR),
      data: {
        ...{ status: 'open', closesAt: EXAMPLE_CLOSES_AT, nextId: PEER_A },
        review: { ...TO_MENTOR, currentText: CURRENT },
      },
    },
    edit: {
      label: 'Редактировать',
      description: 'Отзыв стоит: показан нынешний текст.',
      params: params(PEER_A),
      data: {
        status: 'finished',
        closesAt: EXAMPLE_CLOSES_AT,
        review: { ...BASE, currentText: CURRENT },
      },
    },
    editLong: {
      label: 'Редактировать, предельный текст',
      description: 'Текст, имя и название предельной длины: цитата усекается.',
      params: params(PEER_A),
      data: {
        status: 'finished',
        closesAt: EXAMPLE_CLOSES_AT,
        review: {
          ...BASE,
          title: 'Очень длинное название потока курса '.repeat(3).slice(0, 80),
          name: 'Очень Длинное Имя Соученика '.repeat(2).slice(0, 40),
          currentText: LONG_TEXT,
        },
      },
    },
    untitled: {
      label: 'Поток и имя не прочитаны',
      description: 'Вместо названия — слова об этом, вместо имени — роль.',
      params: params(PEER_A),
      data: {
        status: 'finished',
        closesAt: EXAMPLE_CLOSES_AT,
        review: {
          context: 'stream_fate',
          myRole: 'subject',
          recipientRole: 'student',
          subjectOutcome: 'completed_passed',
          currentText: CURRENT,
        },
      },
    },
    mentorFirst: {
      label: 'Соученику раньше ментора',
      description: 'Кнопка старого сообщения: сначала пишут о менторе.',
      params: params(PEER_A),
      data: { status: 'mentorFirst', closesAt: EXAMPLE_CLOSES_AT },
    },
    closed: {
      label: 'Закрылось по сроку',
      description: 'Срок вышел, писать поздно.',
      params: params(PEER_A),
      data: { status: 'closed', closesAt: EXAMPLE_CLOSES_AT },
    },
    returned: {
      label: 'Закрыто возвратом',
      description: 'Студент вернулся к учёбе, и школа закрыла окно об уходе.',
      params: params(PEER_A),
      data: { status: 'returned', closesAt: EXAMPLE_CLOSES_AT },
    },
    missing: {
      label: 'Старая кнопка',
      description: 'Кнопка вела в прежнее окно; у чужого окна вид тот же.',
      params: params(PEER_A),
      data: { status: 'missing' },
    },
    noRecipient: {
      label: 'Адресата нет',
      description: 'О таком человеке в этом окне не спрашивают.',
      params: params(PEER_A),
      data: { status: 'noRecipient', closesAt: EXAMPLE_CLOSES_AT },
    },
  },
});
