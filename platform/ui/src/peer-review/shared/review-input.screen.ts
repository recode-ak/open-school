import {
  CampaignAuthorRoleSchema,
  CampaignContextSchema,
  CreateReviewUcDef,
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
  GetMyReviewUcDef,
  REVIEW_TEXT_MAX_LENGTH,
  ReviewCampaignErrors,
  ReviewErrors,
  StudentOutcomeSchema,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewGuideScreenDef } from '../write-reviews/review-guide.screen';
import { ReviewHubScreenDef } from '../write-reviews/review-hub.screen';
import { ReviewRecipientRole } from './review-data';
import {
  CAMPAIGN_A,
  MENTOR,
  PEER_A,
  STREAM_TITLE,
  STUDENT,
} from './review-examples';

/** Состояние ввода: окно и адресат. */
const InputStatus = v.pipe(
  v.picklist(['open', 'closed', 'missing', 'noRecipient']),
  v.description(
    'Ввод: открыт, окно закрыто, кампании нет или адресата нет в списке',
  ),
);

const reviewData = v.object({
  title: v.optional(
    v.pipe(
      v.string(),
      v.description('Название потока кампании; нет — сервис не ответил'),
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
    v.pipe(v.string(), v.description('Мой текущий текст отзыва')),
  ),
});

const BASE = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  recipientRole: 'student',
  name: 'Пётр Одногруппников',
  subjectOutcome: 'completed_passed',
} as const;

/** Вымышленный текущий отзыв примеров. */
const CURRENT = 'Помогал разбираться с асинхронностью, спасибо за терпение.';

/** Ровно предельная длина текста: вымышленный, повторяется и усекается. */
const LONG_TEXT = 'Спасибо за совместную работу над проектом. '
  .repeat(100)
  .slice(0, REVIEW_TEXT_MAX_LENGTH);

const params = (recipientId: string) => ({
  campaignId: CAMPAIGN_A,
  recipientId,
});

/**
 * Ввод отзыва адресату: текст отправляют сразу. Первый отзыв — исход `sent`,
 * перезапись — `updated`, тот же текст — `unchanged`; закрытое окно — отключённое действие.
 * Сервис потоков молчит — экран ждёт текст и без названия: правка его не
 * требует, а о новом отзыве `notSent` скажет, что он не записан.
 */
export const ReviewInputScreenDef = ScreenDef.define({
  name: 'reviewInput',
  label: 'Отзыв',
  description:
    'Ввод отзыва адресату в окне кампании, в том числе перезапись прежнего текста.',
  hint: 'Напиши отзыв — его видят все в школе, с твоим именем',
  params: v.strictObject({
    campaignId: F.uuid('кампании'),
    recipientId: F.uuid('адресата отзыва'),
  }),
  reads: [
    GetCampaignRecipientsUcDef,
    GetMyCampaignsUcDef,
    GetMyReviewUcDef,
    GetStreamUcDef,
    GetUsersByIdsUcDef,
  ],
  data: v.object({
    status: InputStatus,
    review: v.optional(reviewData),
  }),
  actions: {
    write: {
      label: '✍️ Написать',
      description: 'Записывает отзыв адресату; повтор перезаписывает текст.',
      hint: 'Просто отправь текст отзыва сообщением',
      uc: CreateReviewUcDef,
      fields: ['text'],
    },
    guide: {
      label: '❔ Как писать отзыв',
      description: 'Справка по отзыву.',
      hint: 'Короткие принципы честного и полезного отзыва',
      to: (): readonly AnyScreenDef[] => [ReviewGuideScreenDef],
    },
    hub: {
      label: '↩️ Мои отзывы',
      description:
        'Хаб отзывов с первой страницы: выход из тупика, когда пути «Назад» нет.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewHubScreenDef],
    },
  },
  primary: 'write',
  catches: [
    ReviewErrors.WINDOW_CLOSED,
    ReviewErrors.RECIPIENT_NOT_ALLOWED,
    ReviewCampaignErrors.NOT_FOUND,
    CoreErrors.SERVICE_UNAVAILABLE,
  ],
  notes: {
    notSent: {
      label:
        'Отзыв не отправлен: часть школы не отвечает. Сохрани текст и отправь его ещё раз через пару минут.',
      description:
        'Последний отзыв закрывает дело в polis, а он не ответил: отзыв не записан, текст остался только у человека.',
    },
  },
  exits: {
    sent: {
      label: '✅ Отзыв отправлен',
      description: 'Адресату пришло уведомление.',
    },
    updated: {
      label: '✏️ Отзыв обновлён',
      description: 'Новый текст заменил прежний — адресату пришло уведомление.',
    },
    unchanged: {
      label: '✏️ Отзыв не изменился',
      description: 'Текст тот же — адресату ничего не пришло.',
    },
  },
  examples: {
    toPeer: {
      label: 'Одногруппнику',
      description: 'Студент пишет одногруппнику, отзыва ещё нет.',
      params: params(PEER_A),
      data: { status: 'open', review: BASE },
    },
    toMentorCompleted: {
      label: 'Ментору, завершил',
      description: 'Завершивший студент пишет ментору.',
      params: params(MENTOR),
      data: {
        status: 'open',
        review: { ...BASE, recipientRole: 'mentor', name: 'Алексей Ментор' },
      },
    },
    toMentorDropped: {
      label: 'Ментору, выбыл',
      description: 'Выбывший студент пишет ментору.',
      params: params(MENTOR),
      data: {
        status: 'open',
        review: {
          ...BASE,
          recipientRole: 'mentor',
          name: 'Алексей Ментор',
          subjectOutcome: 'dropped',
        },
      },
    },
    toMentorNeverStarted: {
      label: 'Ментору, не начал',
      description: 'Студент, не начавший учёбу, пишет ментору.',
      params: params(MENTOR),
      data: {
        status: 'open',
        review: {
          ...BASE,
          recipientRole: 'mentor',
          name: 'Алексей Ментор',
          subjectOutcome: 'never_started',
        },
      },
    },
    mentorToStudent: {
      label: 'Ментор студенту',
      description: 'Ментор пишет студенту об исходе его учёбы.',
      params: params(STUDENT),
      data: {
        status: 'open',
        review: {
          ...BASE,
          myRole: 'mentor',
          subjectOutcome: 'dropped',
          name: 'Иван Студентов',
        },
      },
    },
    rewrite: {
      label: 'Перезапись',
      description: 'Отзыв уже есть: показан текущий текст.',
      params: params(PEER_A),
      data: { status: 'open', review: { ...BASE, currentText: CURRENT } },
    },
    rewriteUnnamed: {
      label: 'Перезапись, адресат без имени',
      description: 'Профиль адресата не найден: запасное слово вместо имени.',
      params: params(PEER_A),
      data: {
        status: 'open',
        review: {
          title: STREAM_TITLE,
          context: 'stream_fate',
          myRole: 'subject',
          recipientRole: 'student',
          subjectOutcome: 'completed_passed',
          currentText: CURRENT,
        },
      },
    },
    rewriteLong: {
      label: 'Перезапись, предельный текст',
      description:
        'Текущий текст предельной длины, длинные имя и название: цитата усекается.',
      params: params(PEER_A),
      data: {
        status: 'open',
        review: {
          ...BASE,
          title: 'Очень длинное название потока курса '.repeat(3).slice(0, 80),
          name: 'Очень Длинное Имя Одногруппника '.repeat(2).slice(0, 40),
          currentText: LONG_TEXT,
        },
      },
    },
    untitled: {
      label: 'Поток не прочитан',
      description:
        'Сервис потоков не ответил: вместо названия — слова об этом.',
      params: params(PEER_A),
      data: {
        status: 'open',
        review: {
          context: 'stream_fate',
          myRole: 'subject',
          recipientRole: 'student',
          name: BASE.name,
          subjectOutcome: 'completed_passed',
        },
      },
    },
    closed: {
      label: 'Окно закрыто',
      description: 'Написать нельзя: действие отключено.',
      params: params(PEER_A),
      data: { status: 'closed' },
    },
    missing: {
      label: 'Кампании нет',
      description: 'Кампания не найдена или недоступна.',
      params: params(PEER_A),
      data: { status: 'missing' },
    },
    noRecipient: {
      label: 'Адресата нет',
      description: 'Адресата нет в списке окна.',
      params: params(PEER_A),
      data: { status: 'noRecipient' },
    },
  },
});
