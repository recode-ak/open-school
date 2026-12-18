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
      'Ни одно дело сводки не показано: вида нет среди вкладов или вклад ответил «дела нет» — дела решили между прогоном и доставкой. Сводка не уходит.',
  },
});
