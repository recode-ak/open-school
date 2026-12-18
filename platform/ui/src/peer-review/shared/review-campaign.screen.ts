import {
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewHubScreenDef } from '../write-reviews/review-hub.screen';
import {
  ReviewCampaignFields,
  ReviewProgressFields,
  ReviewRecipientRole,
  ReviewWindowStatus,
} from './review-data';
import {
  CAMPAIGN_A,
  MENTOR,
  PEER_A,
  PEER_B,
  STREAM_TITLE,
  STUDENT,
} from './review-examples';
import { ReviewInputScreenDef } from './review-input.screen';

const recipient = v.object({
  userId: F.uuid('адресата'),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
  name: v.optional(
    v.pipe(v.string(), v.description('Имя адресата; нет — не найдено')),
  ),
  role: ReviewRecipientRole,
  hasMyReview: v.pipe(
    v.boolean(),
    v.description('Мой отзыв адресату уже написан'),
  ),
});

const campaignData = v.object({
  ...ReviewCampaignFields,
  ...ReviewProgressFields,
  recipients: v.pipe(
    v.array(recipient),
    v.description('Адресаты автора в порядке показа'),
  ),
});

const BASE = {
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  subjectOutcome: 'completed_passed',
  done: 1,
  total: 3,
  daysLeft: 5,
} as const;

const MENTOR_ROW = {
  userId: MENTOR,
  label: 'Алексей Ментор',
  name: 'Алексей Ментор',
  role: 'mentor',
  hasMyReview: false,
} as const;

/** Строка подопечного в кампании ментора. */
const SUBJECT_ROW = {
  userId: STUDENT,
  label: 'Иван Студент',
  name: 'Иван Студент',
  role: 'student',
  hasMyReview: false,
} as const;

/**
 * Кампания отзывов: окно, прогресс и адресаты автора. Чужая и несуществующая
 * кампании — `missing`: факт существования не раскрывается.
 */
export const ReviewCampaignScreenDef = ScreenDef.define({
  name: 'reviewCampaign',
  label: 'Окно отзывов',
  description:
    'Кампания отзывов: прогресс автора и список адресатов, о ком можно написать.',
  hint: 'Выбери, о ком расскажешь, пока окно открыто',
  params: v.strictObject({ campaignId: F.uuid('кампании') }),
  reads: [
    GetCampaignRecipientsUcDef,
    GetMyCampaignsUcDef,
    GetStreamUcDef,
    GetUsersByIdsUcDef,
  ],
  data: v.object({
    status: ReviewWindowStatus,
    campaign: v.optional(campaignData),
  }),
  actions: {
    open: {
      label: 'Написать отзыв',
      description: 'Ввод отзыва адресату из строки списка.',
      hint: 'Откроется ввод отзыва выбранному человеку',
      input: v.object({ userId: F.uuid('адресата') }),
      row: { list: 'campaign.recipients', key: 'userId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewInputScreenDef],
    },
    hub: {
      label: '↩️ Мои отзывы',
      description:
        'Хаб отзывов с первой страницы: выход из тупика, когда пути «Назад» нет.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewHubScreenDef],
    },
  },
  examples: {
    student: {
      label: 'Студент',
      description: 'Ментор и два одногруппника, об одном отзыв уже есть.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          recipients: [
            MENTOR_ROW,
            {
              userId: PEER_A,
              label: 'Пётр Одногруппников',
              name: 'Пётр Одногруппников',
              role: 'student',
              hasMyReview: true,
            },
            {
              userId: PEER_B,
              label: 'Мария Одногруппникова',
              name: 'Мария Одногруппникова',
              role: 'student',
              hasMyReview: false,
            },
          ],
        },
      },
    },
    unnamed: {
      label: 'Адресат без имени',
      description: 'Профиль одногруппника не найден: строка без имени.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          recipients: [
            MENTOR_ROW,
            {
              userId: PEER_A,
              label: 'Адресат',
              role: 'student',
              hasMyReview: false,
            },
          ],
        },
      },
    },
    dropped: {
      label: 'Выбывший',
      description: 'Выбывший студент: единственный адресат — ментор.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          subjectOutcome: 'dropped',
          done: 0,
          total: 1,
          recipients: [MENTOR_ROW],
        },
      },
    },
    neverStarted: {
      label: 'Не начал',
      description:
        'Студент записался, но не начал: единственный адресат — ментор.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          subjectOutcome: 'never_started',
          done: 0,
          total: 1,
          recipients: [MENTOR_ROW],
        },
      },
    },
    mentor: {
      label: 'Ментор',
      description: 'Ментор пишет о подопечном, завершившем обучение.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          myRole: 'mentor',
          subjectName: 'Иван Студент',
          done: 0,
          total: 1,
          recipients: [SUBJECT_ROW],
        },
      },
    },
    mentorDropped: {
      label: 'Ментор, подопечный выбыл',
      description: 'Ментор пишет о подопечном, покинувшем обучение.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          myRole: 'mentor',
          subjectOutcome: 'dropped',
          subjectName: 'Иван Студент',
          done: 0,
          total: 1,
          recipients: [SUBJECT_ROW],
        },
      },
    },
    stopped: {
      label: 'Перестал учиться',
      description:
        'Студент записан платформой «перестал учиться»: единственный адресат — ментор.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          subjectOutcome: 'dropped',
          leftBy: 'stopped',
          done: 0,
          total: 1,
          recipients: [MENTOR_ROW],
        },
      },
    },
    neverStartedStopped: {
      label: 'Не начинал, перестал учиться',
      description:
        'Студент не начинал заниматься и записан платформой «перестал учиться»: единственный адресат — ментор.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          subjectOutcome: 'never_started',
          leftBy: 'stopped',
          done: 0,
          total: 1,
          recipients: [MENTOR_ROW],
        },
      },
    },
    mentorStopped: {
      label: 'Ментор, подопечный перестал учиться',
      description:
        'Подопечный записан платформой «перестал учиться»: ментор пишет о нём.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'open',
        campaign: {
          ...BASE,
          myRole: 'mentor',
          subjectOutcome: 'dropped',
          leftBy: 'stopped',
          subjectName: 'Иван Студент',
          done: 0,
          total: 1,
          recipients: [SUBJECT_ROW],
        },
      },
    },
    closed: {
      label: 'Окно закрыто',
      description: 'Остаток окна — 0 дней: показываем только отметку.',
      params: { campaignId: CAMPAIGN_A },
      data: {
        status: 'closed',
      },
    },
    missing: {
      label: 'Кампании нет',
      description: 'Кампания не найдена или недоступна.',
      params: { campaignId: CAMPAIGN_A },
      data: { status: 'missing' },
    },
  },
});
