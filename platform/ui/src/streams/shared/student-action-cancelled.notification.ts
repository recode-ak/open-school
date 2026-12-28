import { StudentEvents } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import { CANCELLED_EXAMPLE, CancelledNoticeData } from './cancelled-data';
import { MARKDOWN_DECLINE_REASON } from './enrollment-request-data';
import { NOTICE_EXAMPLE_IDS } from './notice-example-ids';

type Action = 'enroll' | 'approve' | 'reinstate' | 'drop' | 'advance';

/** Пример: действие над записью и причина. */
const example = (
  label: string,
  action: Action,
  reason: string = CANCELLED_EXAMPLE.data.reason,
) => {
  const data = { ...CANCELLED_EXAMPLE.data, action, reason };
  const { student: studentId } = NOTICE_EXAMPLE_IDS;
  return {
    label,
    description: `Снято действие ${action}.`,
    payload: { ...CANCELLED_EXAMPLE.payload, ...data, studentId },
    data,
  };
};

/**
 * Нажавший — студент или ментор — узнаёт, что его действие с записью не
 * состоялось: polis сначала промолчал, а позже отказал. Места сторис нет —
 * `shared/`.
 */
export const StudentActionCancelledNotificationDef = NotificationDef.define({
  name: 'studentActionCancelled',
  label: 'Действие с записью не состоялось',
  description:
    'Нажавшему сообщают, что запись, выход, приём, возврат или итог не состоялись: polis сначала не ответил, а потом отказал. Что нажал, в каком потоке и почему нет; всё осталось как было.',
  event: StudentEvents.actionCancelled,
  recipients: { from: 'payload', fields: ['by'] },
  reads: [],
  data: CancelledNoticeData,
  examples: {
    enroll: example('Запись в поток', 'enroll'),
    approve: example('Приём по заявке', 'approve'),
    reinstate: example('Возврат', 'reinstate'),
    drop: example('Выход из потока', 'drop'),
    outcome: example('Итог студента', 'advance', 'Сбой на нашей стороне'),
    markdown: example(
      'Спецсимволы MarkdownV2',
      'enroll',
      MARKDOWN_DECLINE_REASON,
    ),
  },
});
