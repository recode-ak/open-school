import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StreamEvents } from '../stream.events';

/** Поток запущен — дело «пора запустить» уходит как решённое. */
export const CloseStartDueTaskErDef = EventReactionDef.define({
  name: 'closeStartDueTask',
  label: 'Закрыть дело «пора запустить»',
  description:
    'Когда поток запущен — с карточки, из дела или администратором, — дело «пора запустить» у ментора закрывается как решённое.',
  on: [StreamEvents.launched],
  touches: [],
  calls: [CloseTasksUcDef],
  emits: [],
});
