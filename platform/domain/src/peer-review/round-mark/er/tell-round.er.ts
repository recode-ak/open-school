import {
  GetRoundUcDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import { EventReactionDef } from 'dmg-core';
import { RoundMarkArDef } from '../round-mark.ar';
import { RoundMarkEvents } from '../round-mark.events';

/** Polis закрыл круг отзывов — сказать тем, о ком в нём написали, один раз. */
export const TellRoundErDef = EventReactionDef.define({
  name: 'tellRound',
  label: 'Сказать о закрытом круге отзывов',
  description:
    'На весть polis «круг закрыт» читает круг; повод — судьба студента — ставит отметку и на каждого, о ком написали, выпускает одно событие. Круг другого приложения или с другим поводом и повтор вести ничего не меняют.',
  on: [RoundNoticeEvents.closed],
  touches: [RoundMarkArDef],
  calls: [GetRoundUcDef],
  emits: [RoundMarkEvents.told],
});
