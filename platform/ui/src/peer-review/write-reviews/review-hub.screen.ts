import {
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewCampaignScreenDef } from '../shared/review-campaign.screen';
import {
  ReviewCampaignFields,
  ReviewProgressFields,
  reviewCount,
} from '../shared/review-data';
import {
  CAMPAIGN_A,
  CAMPAIGN_B,
  CAMPAIGN_C,
  CAMPAIGN_D,
  MENTOR,
  STREAM_TITLE,
  STUDENT,
} from '../shared/review-examples';
import { ReviewInputScreenDef } from '../shared/review-input.screen';

const card = v.object({
  campaignId: F.uuid('кампании'),
  no: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.description('Сквозной номер карточки, с единицы'),
  ),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
  ...ReviewCampaignFields,
  ...ReviewProgressFields,
  reviewed: v.pipe(
    v.boolean(),
    v.description('Все положенные отзывы написаны'),
  ),
  recipientId: v.optional(F.uuid('единственного адресата')),
});

/** Открытая карточка примеров: студент, поток, один адресат — ментор. */
const STUDENT_CARD = {
  campaignId: CAMPAIGN_A,
  no: 1,
  label: '1. JS Core — Поток 1',
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  subjectOutcome: 'dropped',
  done: 0,
  total: 1,
  daysLeft: 5,
  reviewed: false,
  recipientId: MENTOR,
} as const;

/** Менторская карточка примеров: завершивший студент, отзыв написан. */
const MENTOR_CARD = {
  campaignId: CAMPAIGN_B,
  no: 2,
  label: '2. JS Core — Поток 1',
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'mentor',
  subjectOutcome: 'completed_passed',
  subjectName: 'Иван Студентов',
  done: 1,
  total: 1,
  daysLeft: 3,
  reviewed: true,
  recipientId: STUDENT,
} as const;

/**
 * Хаб отзывов: открытые окна автора страницами по пять карточек. Номер
 * страницы за концом — последняя страница, фактическая — в `data.page`.
 */
export const ReviewHubScreenDef = ScreenDef.define({
  name: 'reviewHub',
  label: '💬 Мои отзывы',
  description:
    'Открытые окна отзывов автора: карточка на кампанию с прогрессом, листание страницами.',
  hint: 'Выбери окно и напиши отзыв, пока оно открыто',
  params: v.strictObject({
    page: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Номер страницы хаба, с нуля'),
    ),
  }),
  reads: [
    GetMyCampaignsUcDef,
    GetCampaignRecipientsUcDef,
    GetStreamUcDef,
    GetUsersByIdsUcDef,
  ],
  data: v.object({
    page: reviewCount('Фактический номер показанной страницы, с нуля'),
    pages: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Число страниц (пустой хаб — одна пустая страница)'),
    ),
    cards: v.pipe(v.array(card), v.description('Карточки кампаний страницы')),
  }),
  actions: {
    open: {
      label: 'Открыть окно',
      description:
        'Кампания из строки хаба; при единственном адресате — сразу ввод отзыва.',
      hint: 'Откроется окно: список адресатов или ввод отзыва',
      input: v.object({ campaignId: F.uuid('кампании') }),
      row: { list: 'cards', key: 'campaignId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [
        ReviewCampaignScreenDef,
        ReviewInputScreenDef,
      ],
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущая страница хаба.',
      hint: 'Вернуться к предыдущим окнам',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующая страница хаба.',
      hint: 'Показать следующие окна',
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    empty: {
      label: 'Окон нет',
      description: 'Открытых окон отзывов нет.',
      params: { page: 0 },
      data: { page: 0, pages: 1, cards: [] },
    },
    student: {
      label: 'Студент',
      description: 'Одна кампания студента, отзывов ещё нет.',
      params: { page: 0 },
      data: { page: 0, pages: 1, cards: [STUDENT_CARD] },
    },
    completed: {
      label: 'Студент завершил',
      description:
        'Студент завершил поток: три адресата, один отзыв написан — переход в кампанию.',
      params: { page: 0 },
      data: {
        page: 0,
        pages: 1,
        cards: [
          {
            campaignId: CAMPAIGN_A,
            no: 1,
            label: '1. JS Core — Поток 1',
            title: STREAM_TITLE,
            context: 'stream_fate',
            myRole: 'subject',
            subjectOutcome: 'completed_not_passed',
            done: 1,
            total: 3,
            daysLeft: 5,
            reviewed: false,
          },
        ],
      },
    },
    mixed: {
      label: 'Студент и ментор',
      description:
        'Студент (выбыл, не начал) и ментор (завершил, выбыл); одна карточка выполнена.',
      params: { page: 0 },
      data: {
        page: 0,
        pages: 1,
        cards: [
          STUDENT_CARD,
          {
            campaignId: CAMPAIGN_C,
            no: 2,
            label: '2. JS Core — Поток 2',
            title: 'JS Core — Поток 2',
            context: 'stream_fate',
            myRole: 'subject',
            subjectOutcome: 'never_started',
            done: 2,
            total: 2,
            daysLeft: 5,
            reviewed: true,
          },
          { ...MENTOR_CARD, no: 3, label: '3. JS Core — Поток 1' },
          {
            ...MENTOR_CARD,
            campaignId: CAMPAIGN_D,
            no: 4,
            label: '4. JS Core — Поток 1',
            subjectOutcome: 'dropped',
            subjectName: 'Ольга Студентова',
            done: 0,
            reviewed: false,
            recipientId: STUDENT,
          },
        ],
      },
    },
    stopped: {
      label: 'Перестал учиться',
      description:
        'Записан платформой «перестал учиться»: у студента и у ментора — «перестал учиться» вместо «покинул обучение».',
      params: { page: 0 },
      data: {
        page: 0,
        pages: 1,
        cards: [
          { ...STUDENT_CARD, leftBy: 'stopped' },
          {
            ...MENTOR_CARD,
            subjectOutcome: 'dropped',
            leftBy: 'stopped',
            done: 0,
            reviewed: false,
          },
        ],
      },
    },
    unnamedSubject: {
      label: 'Субъект без имени',
      description: 'Профиль подопечного не найден: подпись с запасным словом.',
      params: { page: 0 },
      data: {
        page: 0,
        pages: 1,
        cards: [
          {
            campaignId: CAMPAIGN_B,
            no: 1,
            label: '1. JS Core — Поток 1',
            title: STREAM_TITLE,
            context: 'stream_fate',
            myRole: 'mentor',
            subjectOutcome: 'completed_passed',
            done: 0,
            total: 1,
            daysLeft: 3,
            reviewed: false,
            recipientId: STUDENT,
          },
        ],
      },
    },
    paged: {
      label: 'Вторая из двух страниц',
      description: 'Последняя страница: есть «Пред.», нет «След.».',
      params: { page: 1 },
      data: {
        page: 1,
        pages: 2,
        cards: [
          { ...MENTOR_CARD, no: 6, label: '6. JS Core — Поток 1' },
          {
            ...MENTOR_CARD,
            campaignId: CAMPAIGN_D,
            no: 7,
            label: '7. JS Core — Поток 1',
            subjectName: 'Ольга Студентова',
            done: 0,
            reviewed: false,
          },
        ],
      },
    },
  },
});
