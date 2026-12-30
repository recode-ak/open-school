import {
  GetRoundUcDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import { EventReactionDef } from 'dmg-core';
import { WishArDef } from '../wish.ar';
import { WishEvents } from '../wish.events';

/**
 * Polis закрыл круг анкеты. Обычно желание уже решила сама операция — «Готово»
 * или «Прервать»; весть доделывает, если та не успела.
 */
export const SettleCourseWishErDef = EventReactionDef.define({
  name: 'settleCourseWish',
  label: 'Решить желание по концу анкеты',
  description:
    'На весть polis «круг закрыт» читает круг; анкета курса закончена — ждущее её желание подтверждено, прервана — снято. Чужой круг, другой повод, прошлая попытка и повтор вести ничего не меняют.',
  on: [RoundNoticeEvents.closed],
  touches: [WishArDef],
  calls: [GetRoundUcDef],
  emits: [WishEvents.confirmed],
});
