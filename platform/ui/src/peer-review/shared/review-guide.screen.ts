import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReviewRoundsScreenDef } from '../write-round-reviews/review-rounds.screen';

/**
 * Справка «как писать отзыв»: текст в представлении, возврат — «Назад»
 * беседы; без пути (вход по ссылке) — «↩️ Мои отзывы».
 */
export const ReviewGuideScreenDef = ScreenDef.define({
  name: 'reviewGuide',
  label: 'Как писать отзыв',
  description: 'Справка по отзыву: что и как писать. Действий нет.',
  hint: 'Короткие принципы честного и полезного отзыва',
  params: v.strictObject({}),
  reads: [],
  data: v.object({}),
  actions: {
    hub: {
      label: '↩️ Мои отзывы',
      description:
        'Хаб отзывов с первой страницы: выход из тупика, когда пути «Назад» нет.',
      hint: 'К списку окон отзывов',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
  },
  examples: {
    default: {
      label: 'Справка',
      description: 'Единственный вид справки.',
      params: {},
      data: {},
    },
  },
});
