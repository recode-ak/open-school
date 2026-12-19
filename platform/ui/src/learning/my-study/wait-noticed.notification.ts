import {
  GetStreamUcDef,
  StudentEvents,
  WaitWhatVo,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';

/** Payload примеров: получатель и поток (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: '00000000-0000-4000-8000-0000000e0301',
  userId: '00000000-0000-4000-8000-0000000e0302',
  streamId: '00000000-0000-4000-8000-0000000e0303',
  what: 'enrollment',
  first: true,
  days: 4,
} as const;

const TITLE = 'Fullstack JavaScript — осень';

/**
 * Весть ждущему (SC-4): утренняя сводка напомнила ментору о его заявке в
 * поток, просьбе вернуться или итоге, а он всё ещё ждёт. Первое напоминание
 * — «ещё ждёт — бот напомнил ментору»; каждое следующее — «ждёт N дн. — бот
 * снова напомнил» (N — полные сутки от «ждёт с», из события). Название потока
 * читается от имени человека (не прочиталось — без него). Кнопок нет:
 * сделать нечего, ответ придёт сам.
 */
export const WaitNoticedNotificationDef = NotificationDef.define({
  name: 'waitNoticed',
  label: 'Ментору напомнили о твоём деле',
  description:
    'Человеку, который ждёт решения ментора — по заявке в поток, просьбе вернуться или итогу за пройденную программу, — сообщают, что дело не забыто: бот напомнил ментору, и сколько дней оно ждёт, если напоминание не первое. Ответ придёт сюда же; кнопок нет.',
  event: StudentEvents.waitNoticed,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef],
  data: v.object({
    what: WaitWhatVo,
    first: F.boolean('первое напоминание ментору по этому делу'),
    days: F.int('полных суток от «ждёт с»'),
    streamTitle: v.optional(StreamTitle),
  }),
  examples: {
    enrollmentFirst: {
      label: 'Заявка в поток, первое',
      description: 'Ментору впервые напомнили о заявке в поток.',
      payload: EXAMPLE_PAYLOAD,
      data: { what: 'enrollment', first: true, days: 4, streamTitle: TITLE },
    },
    returnFirst: {
      label: 'Просьба вернуться, первое',
      description: 'Ментору впервые напомнили о просьбе вернуться.',
      payload: { ...EXAMPLE_PAYLOAD, what: 'return' },
      data: { what: 'return', first: true, days: 3, streamTitle: TITLE },
    },
    outcomeFirst: {
      label: 'Итог, первое',
      description: 'Ментору впервые напомнили поставить итог.',
      payload: { ...EXAMPLE_PAYLOAD, what: 'outcome' },
      data: { what: 'outcome', first: true, days: 3, streamTitle: TITLE },
    },
    enrollmentAgain: {
      label: 'Заявка в поток, снова',
      description: 'Ментору снова напомнили о заявке: она ждёт 10 дней.',
      payload: { ...EXAMPLE_PAYLOAD, first: false, days: 10 },
      data: { what: 'enrollment', first: false, days: 10, streamTitle: TITLE },
    },
    returnAgain: {
      label: 'Просьба вернуться, снова',
      description: 'Ментору снова напомнили о просьбе: она ждёт 10 дней.',
      payload: { ...EXAMPLE_PAYLOAD, what: 'return', first: false, days: 10 },
      data: { what: 'return', first: false, days: 10, streamTitle: TITLE },
    },
    outcomeAgain: {
      label: 'Итог, снова',
      description: 'Ментору снова напомнили об итоге: он не поставлен 10 дней.',
      payload: { ...EXAMPLE_PAYLOAD, what: 'outcome', first: false, days: 10 },
      data: { what: 'outcome', first: false, days: 10, streamTitle: TITLE },
    },
    long: {
      label: 'Длинное название потока',
      description: 'Название потока предельной длины — проверка лимитов.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        what: 'enrollment',
        first: true,
        days: 4,
        streamTitle: LONG_STREAM_TITLE,
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description: 'Название не прочиталось: весть без него.',
      payload: { ...EXAMPLE_PAYLOAD, what: 'outcome', first: false, days: 10 },
      data: { what: 'outcome', first: false, days: 10 },
    },
  },
});
