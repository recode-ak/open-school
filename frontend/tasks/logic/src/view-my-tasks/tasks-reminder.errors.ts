import { ErrorDef } from 'dmg-core';

/**
 * Отказы кода утренней сводки. Отказ `load` — единственный способ
 * `NotificationCode` не отправить сообщение: доставщик пишет `refused` и
 * `warn` с кодом.
 */
export const TasksReminderErrors = ErrorDef.define('TASKS_REMINDER', {
  EMPTY: {
    kind: 'not_found',
    label: 'Напоминать не о чем',
    description:
      'Ни одна задача сводки не показана: вида нет среди вкладов или вклад ответил «задачи нет» — задачи решили между прогоном и доставкой. Сводка не уходит.',
  },
});
