import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { reviewCount } from '../shared/review-data';
import {
  CAMPAIGN_A,
  CAMPAIGN_B,
  CAMPAIGN_C,
  CAMPAIGN_D,
  STREAM_TITLE,
} from '../shared/review-examples';
import { ReviewRoundScreenDef } from '../shared/review-round.screen';
import {
  EXAMPLE_CLOSES_AT,
  ReviewRoundFields,
} from '../shared/review-round-data';

const card = v.object({
  campaignId: F.uuid('строки спрошенного — адрес окна'),
  no: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.description('Сквозной номер карточки, с единицы'),
  ),
  label: v.pipe(v.string(), v.description('Нейтральная подпись строки')),
  ...ReviewRoundFields,
  sent: v.pipe(v.boolean(), v.description('«Готово» нажато')),
});

const STUDENT_CARD = {
  campaignId: CAMPAIGN_A,
  no: 1,
  label: `1. ${STREAM_TITLE}`,
  title: STREAM_TITLE,
  context: 'stream_fate',
  myRole: 'subject',
  subjectOutcome: 'completed_passed',
  closesAt: EXAMPLE_CLOSES_AT,
  sent: false,
} as const;

const MENTOR_CARD = {
  ...STUDENT_CARD,
  campaignId: CAMPAIGN_B,
  no: 2,
  label: `2. ${STREAM_TITLE}`,
  myRole: 'mentor',
  subjectName: 'Иван Соколов',
} as const;

const one = (cards: readonly unknown[]) => ({ page: 0, pages: 1, cards });

/**
 * «Мои отзывы»: открытые окна человека по пять на странице. Имя и адрес
 * прежние. Страница за концом — последняя, какая показана — в `data.page`.
 */
export const ReviewRoundsScreenDef = ScreenDef.define({
  name: 'reviewHub',
  label: '💬 Мои отзывы',
  description:
    'Открытые окна отзывов человека: о чьей учёбе, до какого часа и отправлено ли.',
  hint: 'Выбери окно, напиши отзыв и нажми «Готово»',
  params: v.strictObject({
    page: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Номер страницы, с нуля'),
    ),
  }),
  reads: [ListRoundsUcDef, ListStreamsUcDef, GetUsersByIdsUcDef],
  data: v.object({
    page: reviewCount('Номер показанной страницы, с нуля'),
    pages: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Число страниц; окон нет — одна пустая'),
    ),
    cards: v.pipe(v.array(card), v.description('Окна страницы')),
  }),
  actions: {
    open: {
      label: 'Открыть окно',
      description: 'Окно из строки: адресаты и «Готово».',
      hint: 'Откроется окно отзывов',
      input: v.object({ campaignId: F.uuid('строки спрошенного') }),
      row: { list: 'cards', key: 'campaignId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ReviewRoundScreenDef],
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущая страница.',
      hint: 'Вернуться к предыдущим окнам',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующая страница.',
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
      data: one([]),
    },
    student: {
      label: 'Студент',
      description: 'Одно окно, «Готово» ещё не нажато.',
      params: { page: 0 },
      data: one([STUDENT_CARD]),
    },
    mixed: {
      label: 'Студент и ментор',
      description:
        'Своё окно отправлено; у ментора — отправленное, не отправленное и студент без имени.',
      params: { page: 0 },
      data: one([
        { ...STUDENT_CARD, sent: true },
        { ...MENTOR_CARD, sent: true },
        {
          ...MENTOR_CARD,
          campaignId: CAMPAIGN_C,
          no: 3,
          label: `3. ${STREAM_TITLE}`,
          subjectOutcome: 'dropped',
          leftBy: 'self',
          subjectName: 'Ольга Белова',
        },
        {
          ...MENTOR_CARD,
          campaignId: CAMPAIGN_D,
          no: 4,
          label: `4. ${STREAM_TITLE}`,
          subjectName: undefined,
        },
      ]),
    },
    paged: {
      label: 'Вторая из двух страниц',
      description: 'Последняя страница: есть «Пред.», нет «След.».',
      params: { page: 1 },
      data: {
        ...{ page: 1, pages: 2 },
        cards: [{ ...MENTOR_CARD, no: 6, label: `6. ${STREAM_TITLE}` }],
      },
    },
  },
});
