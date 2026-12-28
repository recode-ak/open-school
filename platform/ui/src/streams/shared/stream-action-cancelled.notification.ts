import { StreamEvents } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import { CANCELLED_EXAMPLE, CancelledNoticeData } from './cancelled-data';

/** Пример: действие над потоком. */
const example = (label: string, action: 'create' | 'activate' | 'complete') => {
  const reason = 'Сбой на нашей стороне';
  const data = { ...CANCELLED_EXAMPLE.data, action, reason };
  return {
    label,
    description: `Снято действие ${action}.`,
    payload: { ...CANCELLED_EXAMPLE.payload, ...data },
    data,
  };
};

/**
 * Ментор узнаёт, что создание, запуск или завершение потока не состоялись:
 * polis сначала промолчал, а позже отказал. Места сторис нет — `shared/`.
 */
export const StreamActionCancelledNotificationDef = NotificationDef.define({
  name: 'streamActionCancelled',
  label: 'Действие с потоком не состоялось',
  description:
    'Нажавшему сообщают, что создание, запуск или завершение потока не состоялись: polis сначала не ответил, а потом отказал. Что нажал, какой поток и почему нет; всё осталось как было.',
  event: StreamEvents.actionCancelled,
  recipients: { from: 'payload', fields: ['by'] },
  reads: [],
  data: CancelledNoticeData,
  examples: {
    create: example('Создание потока', 'create'),
    activate: example('Запуск потока', 'activate'),
    complete: example('Завершение потока', 'complete'),
  },
});
