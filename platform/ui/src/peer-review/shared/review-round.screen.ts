import {
  AnswerErrors,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  RoundErrors,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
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
import {
  EXAMPLE_CLOSES_AT,
  ReviewRoundFields,
  ReviewRoundProgress,
  ReviewRoundStatus,
} from './review-round-data';
import { ReviewWordsScreenDef } from './review-words.screen';

const recipient = v.object({
  userId: F.uuid('адресата'),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
  name: v.optional(
    v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
  ),
  role: ReviewRecipientRole,
  hasMyReview: v.pipe(v.boolean(), v.description('Мой отзыв адресату записан')),
});

const params = { campaignId: CAMPAIGN_A };

/** Студент закончил учёбу и ещё никому не написал. */
const STUDENT_ROUND = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  subjectOutcome: 'completed_passed',
  closesAt: EXAMPLE_CLOSES_AT,
  ...{ done: 0, total: 3 },
  recipients: [
    {
      userId: MENTOR,
      label: 'Анна Ли',
      name: 'Анна Ли',
      role: 'mentor',
      hasMyReview: false,
    },
    {
      userId: PEER_A,
      label: 'Пётр Ким',
      name: 'Пётр Ким',
      role: 'student',
      hasMyReview: false,
    },
    {
      userId: PEER_B,
      label: 'Мария Орлова',
      name: 'Мария Орлова',
      role: 'student',
      hasMyReview: false,
    },
  ],
} as const;

/** Он же записал отзыв ментору. */
const WRITTEN_ROUND = {
  ...STUDENT_ROUND,
  done: 1,
  recipients: STUDENT_ROUND.recipients.map((one) => ({
    ...one,
    hasMyReview: one.role === 'mentor',
  })),
};

/** Студент ушёл: пишет только ментору. */
const LEFT_ROUND = {
  ...STUDENT_ROUND,
  subjectOutcome: 'dropped',
  leftBy: 'self',
  total: 1,
  recipients: STUDENT_ROUND.recipients.slice(0, 1),
} as const;

/** Ментор пишет о студенте. */
const MENTOR_ROUND = {
  ...STUDENT_ROUND,
  myRole: 'mentor',
  subjectName: 'Иван Соколов',
  total: 1,
  recipients: [
    {
      userId: STUDENT,
      label: 'Иван Соколов',
      name: 'Иван Соколов',
      role: 'student',
      hasMyReview: false,
    },
  ],
} as const;

const MENTOR_WRITTEN = {
  ...MENTOR_ROUND,
  done: 1,
  recipients: MENTOR_ROUND.recipients.map((one) => ({
    ...one,
    hasMyReview: true,
  })),
};

/**
 * Окно отзывов: кому написать, что записано и «Готово». Слова уходят людям
 * только с «Готово». Имя и ключ адреса прежние — по ним находят экран кнопки
 * старых сообщений; в ключе — строка спрошенного из polis.
 */
export const ReviewRoundScreenDef = ScreenDef.define({
  name: 'reviewCampaign',
  label: 'Окно отзывов',
  description:
    'Кому человек может написать, что уже записал и отправил ли: до «Готово» отзывы не видит никто.',
  hint: 'Напиши, кому хочешь, и нажми «Готово»',
  params: v.strictObject({
    campaignId: F.uuid('строки спрошенного — чей это ответ в круге отзывов'),
  }),
  reads: [GetMyAnswerUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    status: ReviewRoundStatus,
    campaign: v.optional(
      v.pipe(
        v.object({
          ...ReviewRoundFields,
          ...ReviewRoundProgress,
          recipients: v.pipe(
            v.array(recipient),
            v.description('О ком спрашивают, по порядку показа'),
          ),
        }),
        v.description('Окно; закрылось без «Готово» или его нет — поля нет'),
      ),
    ),
  }),
  actions: {
    open: {
      label: 'Написать отзыв',
      description: 'Ввод отзыва человеку из строки списка.',
      hint: 'Откроется ввод отзыва выбранному человеку',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.recipients', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewWordsScreenDef],
    },
    finish: {
      label: '✅ Готово',
      description:
        'Отправляет всё записанное; дальше переписать нельзя. Повтор безвреден.',
      hint: 'Отправить отзывы: без этого их никто не увидит',
      uc: FinishAnswerUcDef,
    },
    hub: {
      label: '↩️ Мои отзывы',
      description: 'Все окна человека с первой страницы.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
  },
  catches: [
    AnswerErrors.NOT_ASKED,
    RoundErrors.CLOSED,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    notFinished: {
      label:
        'Не отправлено: часть школы не отвечает. Нажми «Готово» ещё раз через пару минут.',
      description: 'polis не ответил на «Готово»; записанное цело.',
    },
  },
  examples: {
    student: {
      label: 'До первого отзыва',
      description: 'Студент закончил учёбу: ментор и двое соучеников.',
      params,
      data: { status: 'open', campaign: STUDENT_ROUND },
    },
    written: {
      label: 'Отзыв записан, не отправлен',
      description: 'Ментору написано, «Готово» ещё не нажато.',
      params,
      data: { status: 'open', campaign: WRITTEN_ROUND },
    },
    sent: {
      label: 'Отправлено, ждём второго',
      description: '«Готово» нажато, ментор ещё не ответил.',
      params,
      data: { status: 'sent', campaign: WRITTEN_ROUND },
    },
    opened: {
      label: 'Отправлено, отзывы открыты',
      description: 'Ответили оба или окно закрылось.',
      params,
      data: { status: 'opened', campaign: WRITTEN_ROUND },
    },
    left: {
      label: 'Студент ушёл',
      description: 'Единственный адресат — ментор.',
      params,
      data: { status: 'open', campaign: LEFT_ROUND },
    },
    leftStopped: {
      label: 'Перестал учиться',
      description: 'Уход записала платформа, учёба так и не началась.',
      params,
      data: {
        status: 'open',
        campaign: {
          ...LEFT_ROUND,
          subjectOutcome: 'never_started',
          leftBy: 'stopped',
        },
      },
    },
    mentor: {
      label: 'Ментор, до отзыва',
      description: 'Ментор пишет о студенте, который закончил учёбу.',
      params,
      data: { status: 'open', campaign: MENTOR_ROUND },
    },
    mentorWritten: {
      label: 'Ментор, отзыв записан',
      description: 'Отзыв о студенте записан, но не отправлен.',
      params,
      data: { status: 'open', campaign: MENTOR_WRITTEN },
    },
    mentorSent: {
      label: 'Ментор, отправлено',
      description: 'Ментор нажал «Готово», студент ещё не ответил.',
      params,
      data: { status: 'sent', campaign: MENTOR_WRITTEN },
    },
    unnamed: {
      label: 'Адресат без имени',
      description: 'Профиль не найден: в строке только роль.',
      params,
      data: {
        status: 'open',
        campaign: {
          ...LEFT_ROUND,
          recipients: [
            {
              userId: MENTOR,
              label: 'Адресат',
              role: 'mentor',
              hasMyReview: false,
            },
          ],
        },
      },
    },
    closed: {
      label: 'Закрылось по сроку',
      description: 'Срок вышел, «Готово» не нажато.',
      params,
      data: { status: 'closed' },
    },
    returned: {
      label: 'Закрыто возвратом',
      description: 'Студент вернулся к учёбе, и школа закрыла окно об уходе.',
      params,
      data: { status: 'returned' },
    },
    missing: {
      label: 'Старая кнопка',
      description: 'Кнопка вела в прежнее окно; у чужого окна вид тот же.',
      params,
      data: { status: 'missing' },
    },
  },
});
