import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StreamEvents } from '../stream.events';

/** Поток запущен — задача «пора запустить» уходит как решённая. */
export const CloseStartDueTaskErDef = EventReactionDef.define({
  name: 'closeStartDueTask',
  label: 'Закрыть задачу «пора запустить»',
  description:
    'Когда поток запущен — с карточки, из задачи или модератором, — задача «пора запустить» у ментора закрывается как решённая.',
  on: [StreamEvents.launched],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
