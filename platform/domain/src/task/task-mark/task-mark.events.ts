import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { TaskKey, TaskKind, TaskRefs, TaskView } from './task-mark.state';

/** Конверт задачи в событиях: вид, ключ у владельца, его идентификаторы и исполнитель. */
const CaseFields = {
  kind: TaskKind,
  key: TaskKey,
  refs: TaskRefs,
  executorId: F.uuid('исполнителя'),
};

/**
 * Что пора сказать человеку о его задаче. Сами задачи — в polis; событие уходит
 * вместе с отметкой «сказано», поэтому второго о том же нет.
 */
export const TaskMarkEvents = EventDef.define('task.task-mark', {
  opened: {
    label: 'Человеку досталась новая задача',
    description:
      'Polis сообщил, что человека позвали в задачу школы, она ещё открыта, и ему о ней не говорили. О задаче, открытой тихо, события нет. Потребитель — уведомление «Новая задача» UI-модуля tasks.',
    payload: v.object(CaseFields),
  },
  remindersDue: {
    label: 'Человеку пора напомнить о задачах',
    description:
      'Утренняя сводка: открытые задачи, о которых пора напомнить, по давности, и сколько всего их ждёт человека. Одно событие на человека в день. Потребитель — уведомление-сводка UI-модуля tasks.',
    payload: v.object({
      executorId: F.uuid('исполнителя'),
      tasks: v.pipe(
        v.array(TaskView),
        v.description('Задачи сводки, давние первыми'),
      ),
      total: v.pipe(
        F.int('Сколько всего открытых задач у исполнителя, и не из сводки'),
        v.minValue(0),
      ),
    }),
  },
  expired: {
    label: 'Срок задачи вышел',
    description:
      'Задача закрыта исходом «истекло», а человек её не решил. Одно событие на задачу и человека. Потребителя нет: о конце окна отзывов говорит сам круг. Событие снимет уборка D-DEBT-82.',
    payload: v.object(CaseFields),
  },
  reminded: {
    label: 'Человеку напомнили о задаче',
    description:
      'Задача вошла в утреннюю сводку; first — об этой задаче раньше не напоминали никому. Потребитель — весть ждущему у владельца задачи.',
    payload: v.object({
      ...CaseFields,
      first: F.boolean(
        'Первое напоминание: раньше об этой задаче не напоминали никому',
      ),
    }),
  },
});
