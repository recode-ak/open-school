import { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamMembersUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { EventReactionDef } from 'dmg-core';

/**
 * Студент закончил учёбу или ушёл — открыть в polis круг отзывов. Вид судьбы — из
 * имени события; кого и о ком спросить — `ReviewRound`. Агрегатов модуля не
 * меняет: круг и задачи людей держит polis. Он промолчал — весть повторят, а
 * дальше круг откроет `openMissedRounds`.
 */
export const OpenReviewRoundErDef = EventReactionDef.define({
  name: 'openReviewRound',
  label: 'Спросить отзывы, когда учёба кончилась',
  description:
    'Когда студент закончил модуль потока или ушёл из него, открывает в polis круг отзывов: спрашивает студента и ментора, задачи им ставит polis. О том же исходе того же студента в потоке круг один, повтор второго не заводит. Ушедший уже вернулся или записался снова — круга нет. Поток завершён или его больше нет — круга не будет, об этом строка в журнале.',
  on: [StudentEvents.completed, StudentEvents.abandoned],
  calls: [GetStreamMembersUcDef, OpenRoundUcDef],
});
