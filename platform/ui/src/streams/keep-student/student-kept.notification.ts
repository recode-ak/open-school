import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../../learning/my-study/study-hub.screen';
import { StudyStepScreenDef } from '../../learning/shared/study-step.screen';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';

/** Подпись ссылки к учёбе: шаг занятия или, без текущего шага, «Моя учёба». */
const TO_STUDY = '▶️ К учёбе';

/** Payload примеров: по нему код уведомления строит переход (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
};

/** Текущий шаг примеров — адрес шага занятия. */
const EXAMPLE_STEP = {
  projectId: '00000000-0000-4000-8000-0000000f1001',
  lessonId: '00000000-0000-4000-8000-0000000f2001',
  stepId: '00000000-0000-4000-8000-0000000f3001',
};

/**
 * Студент узнаёт, что ментор оставил его в потоке, хотя учёба стоит.
 * Получатель — сам студент из события. Название потока читается от его
 * имени (не прочиталось — текст без него). Ссылка «▶️ К учёбе» — шаг занятия
 * текущего шага (чтение простоя от имени студента); шага нет или чтение не
 * удалось — «Моя учёба» с записью этого потока.
 */
export const StudentKeptNotificationDef = NotificationDef.define({
  name: 'studentKept',
  label: 'Ментор оставил в потоке',
  description:
    'Студенту сообщают, что ментор оставил его в потоке, хотя учёба стоит: название потока (не прочиталось — без него) и «если что-то мешает — скажи ему»; ссылка «▶️ К учёбе» — шаг занятия текущего шага, без него — «Моя учёба».',
  event: StudentEvents.mentorKept,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef, GetStudentIdleUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    next: v.pipe(
      v.optional(
        v.object({
          projectId: F.uuid('проекта шага'),
          lessonId: F.uuid('урока шага'),
          stepId: F.uuid('шага'),
        }),
      ),
      v.description(
        'Адрес текущего шага — ссылка на шаг занятия; нет — ссылка на «Моя учёба»',
      ),
    ),
  }),
  links: () => [
    { screen: StudyStepScreenDef, label: TO_STUDY },
    { screen: StudyHubScreenDef, label: TO_STUDY },
  ],
  examples: {
    withStep: {
      label: 'К текущему шагу',
      description:
        'Текущий шаг есть: ссылка «▶️ К учёбе» открывает шаг занятия.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: 'JS Core — Поток 2', next: EXAMPLE_STEP },
    },
    toHub: {
      label: 'К «Моей учёбе»',
      description:
        'Текущего шага нет или простой не прочитан: ссылка «▶️ К учёбе» открывает «Моя учёба».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: 'JS Core — Поток 2' },
    },
    long: {
      label: 'Длинное название',
      description: 'Длинное название потока — проверка лимитов сообщения.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: LONG_STREAM_TITLE, next: EXAMPLE_STEP },
    },
  },
});
