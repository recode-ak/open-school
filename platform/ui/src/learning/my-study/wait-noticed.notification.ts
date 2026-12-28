import {
  GetStreamUcDef,
  GetStudentWaitUcDef,
  ListCaseWaitersUcDef,
  STREAM_TASK_KINDS,
  WaitWhatVo,
} from '@o-scl/domain/stream/contract';
import { TaskMarkEvents } from '@o-scl/domain/task/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  LONG_STREAM_TITLE,
  StreamTitle,
} from '../../streams/shared/inactivity-data';

/** Payload примеров: ментору напомнили о задаче записи (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  kind: STREAM_TASK_KINDS.enrollmentRequest,
  key: '00000000-0000-4000-8000-0000000e0301',
  refs: {
    studentId: '00000000-0000-4000-8000-0000000e0301',
    userId: '00000000-0000-4000-8000-0000000e0302',
    streamId: '00000000-0000-4000-8000-0000000e0303',
  },
  executorId: '00000000-0000-4000-8000-0000000e0304',
  first: true,
};

/** Payload примеров по виду задачи и первому ли напоминанию. */
const payloadOf = (kind: keyof typeof STREAM_TASK_KINDS, first: boolean) => ({
  ...EXAMPLE_PAYLOAD,
  kind: STREAM_TASK_KINDS[kind],
  first,
});

const TITLE = 'Fullstack JavaScript — осень';

/**
 * Весть ждущему (SC-4): утренняя сводка напомнила ментору о его заявке в
 * поток, просьбе вернуться или итоге (`task.task-mark.reminded`), а он всё ещё
 * ждёт. Получатель — человек записи, если она ждёт (`listCaseWaiters`;
 * запись не пишется — гонки с обходом той же минуты нет); сутки —
 * `getStudentWait` от его имени. Первое напоминание
 * — «ещё ждёт — бот напомнил ментору»; каждое следующее — «ждёт N дн. — бот
 * снова напомнил» (N — полные сутки от «ждёт с»). Название потока
 * читается от имени человека (не прочиталось — без него). Кнопок нет:
 * сделать нечего, ответ придёт сам.
 */
export const WaitNoticedNotificationDef = NotificationDef.define({
  name: 'waitNoticed',
  label: 'Ментору напомнили о твоей задаче',
  description:
    'Человеку, который ждёт решения ментора — по заявке в поток, просьбе вернуться или итогу за пройденную программу, — сообщают, что задача не забыта: бот напомнил ментору, и сколько дней она ждёт, если напоминание не первое. Ответ придёт сюда же; кнопок нет.',
  event: TaskMarkEvents.reminded,
  recipients: {
    from: 'query',
    uc: ListCaseWaitersUcDef,
    input: { kind: 'kind', refs: 'refs' },
    fields: ['userId'],
  },
  reads: [GetStudentWaitUcDef, GetStreamUcDef],
  data: v.object({
    what: WaitWhatVo,
    first: F.boolean('первое напоминание ментору по этой задаче'),
    days: F.int('полных суток от «ждёт с»'),
    streamTitle: v.optional(StreamTitle),
  }),
  examples: {
    enrollmentFirst: {
      label: 'Заявка в поток, первое',
      description: 'Ментору впервые напомнили о заявке в поток.',
      payload: payloadOf('enrollmentRequest', true),
      data: { what: 'enrollment', first: true, days: 4, streamTitle: TITLE },
    },
    returnFirst: {
      label: 'Просьба вернуться, первое',
      description: 'Ментору впервые напомнили о просьбе вернуться.',
      payload: payloadOf('returnRequest', true),
      data: { what: 'return', first: true, days: 3, streamTitle: TITLE },
    },
    outcomeFirst: {
      label: 'Итог, первое',
      description: 'Ментору впервые напомнили поставить итог.',
      payload: payloadOf('outcomeDue', true),
      data: { what: 'outcome', first: true, days: 3, streamTitle: TITLE },
    },
    enrollmentAgain: {
      label: 'Заявка в поток, снова',
      description: 'Ментору снова напомнили о заявке: она ждёт 10 дней.',
      payload: payloadOf('enrollmentRequest', false),
      data: { what: 'enrollment', first: false, days: 10, streamTitle: TITLE },
    },
    returnAgain: {
      label: 'Просьба вернуться, снова',
      description: 'Ментору снова напомнили о просьбе: она ждёт 10 дней.',
      payload: payloadOf('returnRequest', false),
      data: { what: 'return', first: false, days: 10, streamTitle: TITLE },
    },
    outcomeAgain: {
      label: 'Итог, снова',
      description: 'Ментору снова напомнили об итоге: он не поставлен 10 дней.',
      payload: payloadOf('outcomeDue', false),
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
      payload: payloadOf('outcomeDue', false),
      data: { what: 'outcome', first: false, days: 10 },
    },
  },
});
