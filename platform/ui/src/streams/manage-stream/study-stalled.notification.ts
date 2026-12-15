import { GetStreamUcDef, StudentEvents } from '@o-scl/domain/stream/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  INACTIVITY_EXAMPLE,
  InactiveDays,
  StreamTitle,
} from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  days: 5,
};

/**
 * Студент узнаёт, что не занимается, и что при бездействии ментор может его
 * снять. Сообщение без кнопок: путь ухода — карточка потока, куда ведёт
 * ссылка (D-OS-8). Дни — из payload события: они посчитаны на момент
 * прогона Job.
 */
export const StudyStalledNotificationDef = NotificationDef.define({
  name: 'studyStalled',
  label: 'Учёба стоит',
  description:
    'Студенту сообщают, сколько дней он не занимается в потоке, и что при бездействии ментор может снять его с учёбы.',
  event: StudentEvents.inactivityWarning,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef],
  data: v.object({ days: InactiveDays, streamTitle: StreamTitle }),
  links: () => [StreamCardScreenDef],
  examples: {
    first: {
      label: 'Первое предупреждение',
      description: 'Пятый день без активности: предупреждение впервые.',
      payload: EXAMPLE_PAYLOAD,
      data: { days: 5, streamTitle: INACTIVITY_EXAMPLE.streamTitle },
    },
    repeat: {
      label: 'Повторное предупреждение',
      description: 'Седьмой день без активности: предупреждение повторяется.',
      payload: { ...EXAMPLE_PAYLOAD, days: 7 },
      data: { days: 7, streamTitle: INACTIVITY_EXAMPLE.streamTitle },
    },
  },
});
