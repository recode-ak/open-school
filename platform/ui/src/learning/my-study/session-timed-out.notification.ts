import {
  ReturnSessionUcDef,
  StudentErrors,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { PAUSE_TEXTS } from '../shared/pause-data';
import { StudyHubScreenDef } from '../shared/study-hub.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: '00000000-0000-4000-8000-0000000e0201',
  userId: '00000000-0000-4000-8000-0000000e0202',
  streamId: '00000000-0000-4000-8000-0000000e0203',
  startedAt: Date.UTC(2026, 11, 2, 9, 0),
  endedAt: Date.UTC(2026, 11, 2, 10, 25),
  durationMinutes: 85,
  steps: 4,
  idleMinutes: 60,
  returnableUntil: Date.UTC(2026, 11, 2, 13, 25),
  returnWindowMinutes: 180,
};

/**
 * Студент узнаёт, что занятие закрыто по таймеру, с итогом занятия и сроком, в
 * течение которого его можно вернуть. Кнопка «Я занимался — вернуть» —
 * действие уведомления: вход UC собирается из payload события, ответ на
 * нажатие — `reply`; возврат кончил паузу — ещё заметка «пауза закончилась».
 */
export const SessionTimedOutNotificationDef = NotificationDef.define({
  name: 'sessionTimedOut',
  label: 'Занятие закрыто по таймеру',
  description:
    'Студенту сообщают, что занятие закрыто по бездействию, и сколько времени его можно вернуть.',
  event: StudentEvents.sessionTimedOut,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [],
  data: v.object({
    durationMinutes: F.int('Полных минут занятия'),
    steps: F.int('Шагов, отмеченных студентом в занятии'),
    idleMinutes: F.int('Минут без действий до автозакрытия'),
    returnMinutes: F.int(
      'Минут после автозакрытия, в течение которых занятие можно вернуть',
    ),
  }),
  links: () => [StudyHubScreenDef],
  actions: {
    return: {
      label: '↩️ Я занимался — вернуть',
      description:
        'Студент возвращает занятие, закрытое по таймеру, пока не прошёл срок возврата.',
      uc: ReturnSessionUcDef,
      input: { studentId: 'studentId', streamId: 'streamId' },
      catches: [
        StudentErrors.NOTHING_TO_RETURN,
        StudentErrors.RETURN_EXPIRED,
        StudentErrors.SESSION_SUPERSEDED,
        StudentErrors.STUDY_CLOSED,
      ],
      reply: '↩️ Занятие возвращено: перерыв засчитан. Таймер начался заново.',
    },
  },
  notes: {
    pauseEnded: {
      label: PAUSE_TEXTS.ended,
      description:
        'Возврат занятия кончил паузу: заметка после ответа действия.',
    },
  },
  examples: {
    default: {
      label: 'Занятие закрыто',
      description:
        'Занятие в 1 ч 25 мин и четыре шага закрыто после часа без действий; вернуть можно в течение трёх часов.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        durationMinutes: 85,
        steps: 4,
        idleMinutes: 60,
        returnMinutes: 180,
      },
    },
  },
});
