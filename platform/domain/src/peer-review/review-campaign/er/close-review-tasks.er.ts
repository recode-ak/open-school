import { StudentEvents } from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { ReviewEvents } from '../../review/review.events';

/**
 * Задачи окна отзывов уходят по событиям: отзыв ментора окна — его задача
 * «решено»; отзыв субъекта — его задача «решено», когда написано всем
 * адресатам; возврат студента или повторная запись ушедшего в наборе
 * (`enrolled` той же записи; у новой записи окна «ушёл» нет) — обе задачи окна
 * «ушёл» «отменено». Окно закрылось по времени — задачи закрывает утренняя
 * сводка задач (`remindTasks`) исходом «истекло».
 */
export const CloseReviewTasksErDef = EventReactionDef.define({
  name: 'closeReviewTasks',
  label: 'Закрыть задачи окна отзывов',
  description:
    'Когда ментор написал отзыв о подопечном, его задача закрывается как решённая; когда студент написал отзывы всем адресатам окна — его задача тоже; когда ушедший студент вернулся в поток или снова записался в него в наборе, обе задачи окна об уходе снимаются.',
  on: [ReviewEvents.created, StudentEvents.reinstated, StudentEvents.enrolled],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
