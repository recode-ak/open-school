import { CloseRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import { EventReactionDef } from 'dmg-core';

/**
 * Ушедший вернулся (`student.reinstated`) или снова записался в наборе
 * (`student.enrolled` той же записи) — закрыть его круг «ушёл». Весть обогнала
 * открытие или polis промолчал — круг закроет `closeReturnedRounds`.
 */
export const CloseLeftRoundErDef = EventReactionDef.define({
  name: 'closeLeftRound',
  label: 'Закрыть круг отзывов об уходе вернувшегося',
  description:
    'Когда ушедший студент возвращается в поток или снова записывается в него в наборе, закрывает в polis круг отзывов о его уходе: отправленные отзывы остаются, новых в нём не будет, задачи о них polis снимает. Круга об уходе нет или он уже кончился — ничего не меняется.',
  on: [StudentEvents.reinstated, StudentEvents.enrolled],
  calls: [CloseRoundUcDef],
});
