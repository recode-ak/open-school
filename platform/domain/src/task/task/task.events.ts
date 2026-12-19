import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { TaskKind, TaskRefs, TaskView } from './task.state';

/** Конверт дела в событиях: вид, ключ у владельца, его идентификаторы и исполнитель. */
const CaseFields = {
  kind: TaskKind,
  key: F.string('Ключ дела у владельца'),
  refs: TaskRefs,
  executorId: F.uuid('исполнителя'),
};

/**
 * События задач. `opened` — от `TaskAr.create` новой задачи, если открытие
 * не тихое: «тихо» решает владелец дела во входе `openTasks`, сверка
 * открывает всегда тихо. В утренней сводке (задание `remindTasks`):
 * `reminded` — от `TaskAr.remind` каждой задачи, `remindersDue` — от
 * `TaskAr.announceReminders` носителя сводки.
 */
export const TaskEvents = EventDef.define('task.task', {
  opened: {
    label: 'Дело открыто исполнителю',
    description:
      'Исполнителю открыта новая задача по делу владельца: не повтор, не обновление refs, не сверка и не дело о собственном действии. Потребитель — уведомление «Новое дело» UI-модуля tasks.',
    payload: v.object(CaseFields),
  },
  remindersDue: {
    label: 'Исполнителю пора напомнить о делах',
    description:
      'Утренняя сводка исполнителю: открытые дела, о которых пора напомнить, по давности, и сколько всего открытых дел у него. Одно событие на исполнителя за прогон. Потребитель — уведомление-сводка UI-модуля tasks.',
    payload: v.object({
      executorId: F.uuid('исполнителя'),
      tasks: v.pipe(
        v.array(TaskView),
        v.description('Дела сводки, давние первыми'),
      ),
      total: v.pipe(
        F.int('Сколько всего открытых дел у исполнителя, и не из сводки'),
        v.minValue(0),
      ),
    }),
  },
  expired: {
    label: 'Срок дела вышел',
    description:
      'Задача закрыта исходом «истекло»: срок дела, который передал владелец, наступил, а исполнитель дело не решил. Одно событие на задачу. Потребитель — сообщение о закрытии у владельца дела (окно отзывов: кто не написал).',
    payload: v.object(CaseFields),
  },
  reminded: {
    label: 'Исполнителю напомнили о деле',
    description:
      'Дело вошло в утреннюю сводку исполнителю; first — по этому делу (вид и ключ) раньше не напоминали никому. Потребитель — весть ждущему у владельца дела.',
    payload: v.object({
      ...CaseFields,
      first: F.boolean(
        'Первое напоминание по делу: раньше не напоминали ни одной задаче этого вида и ключа',
      ),
    }),
  },
});
