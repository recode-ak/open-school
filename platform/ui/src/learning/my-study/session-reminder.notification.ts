import {
  ContinueSessionUcDef,
  EndSessionUcDef,
  StudentErrors,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../shared/study-hub.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: '00000000-0000-4000-8000-0000000e0201',
  userId: '00000000-0000-4000-8000-0000000e0202',
  streamId: '00000000-0000-4000-8000-0000000e0203',
  minutesLeft: 20,
};

/**
 * Студент узнаёт, что занятие скоро закроется по таймеру: напоминания за 20 и
 * за 10 минут — одно определение, число минут — в данных. Кнопки «Продолжаю» и
 * «Завершить занятие» — действия уведомления: вход UC собирается из payload
 * события, ответ на нажатие — `reply`.
 */
export const SessionReminderNotificationDef = NotificationDef.define({
  name: 'sessionReminder',
  label: 'Занятие скоро закроется',
  description:
    'Студенту напоминают, что занятие закроется через столько-то минут без действий.',
  event: StudentEvents.sessionReminder,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [],
  data: v.object({ minutesLeft: F.int('Минут до автозакрытия занятия') }),
  links: () => [StudyHubScreenDef],
  actions: {
    continue: {
      label: '▶️ Продолжаю',
      description:
        'Студент подтверждает, что занимается: занятие продолжается, таймер начинается заново.',
      uc: ContinueSessionUcDef,
      input: { studentId: 'studentId', streamId: 'streamId' },
      catches: [StudentErrors.SESSION_NOT_OPEN, StudentErrors.STUDY_CLOSED],
      reply: '▶️ Занятие продолжается. Таймер начался заново.',
    },
    end: {
      label: '⏹ Завершить занятие',
      description: 'Студент закрывает занятие сам и получает его итог.',
      uc: EndSessionUcDef,
      input: { studentId: 'studentId', streamId: 'streamId' },
      catches: [StudentErrors.SESSION_NOT_OPEN, StudentErrors.STUDY_CLOSED],
      reply: '⏹ Занятие завершено. Итог — в «🎓 Моя учёба».',
    },
  },
  examples: {
    at20: {
      label: 'За 20 минут',
      description: 'Первое напоминание: до закрытия занятия 20 минут.',
      payload: EXAMPLE_PAYLOAD,
      data: { minutesLeft: 20 },
    },
    at10: {
      label: 'За 10 минут',
      description: 'Второе напоминание: до закрытия занятия 10 минут.',
      payload: { ...EXAMPLE_PAYLOAD, minutesLeft: 10 },
      data: { minutesLeft: 10 },
    },
  },
});
