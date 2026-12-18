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
import { PauseTermScreenDef } from '../../learning/take-pause/pause-term.screen';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { LapseDays, PauseLastDay } from '../shared/lapse-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';

/** Подпись ссылки к учёбе: шаг занятия или, без текущего шага, «Моя учёба». */
const TO_STUDY = '▶️ К учёбе';

/** Payload примеров: по нему код уведомления строит переходы (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  days: 30,
};

/** Текущий шаг примеров — адрес шага занятия. */
const EXAMPLE_STEP = {
  projectId: '00000000-0000-4000-8000-0000000f1001',
  lessonId: '00000000-0000-4000-8000-0000000f2001',
  stepId: '00000000-0000-4000-8000-0000000f3001',
};

/**
 * Студент не занимается срок без занятий потока: предупреждение, что через
 * 2 дня узнает ментор, а ещё через 2 — платформа запишет «перестал учиться».
 * Получатель — сам студент из события. Название потока и текущий шаг
 * читаются от его имени (не прочиталось — без названия, ссылка на «Моя
 * учёба»). Пауза в потоке осталась — строка о ней и ссылка «⏸ Пауза» на
 * экран срока (подпись одна и в день после паузы — долг кода). «🚪 Покинуть
 * учёбу» — ссылка на карточку потока: подтверждение ухода — там (у ссылки
 * уведомления подтверждения действия нет).
 */
export const LapseWarningNotificationDef = NotificationDef.define({
  name: 'lapseWarning',
  label: 'Скоро запишем «перестал учиться»',
  description:
    'Студенту сообщают, что он не занимается в потоке срок без занятий (после паузы в простое — «не считая паузы по …»): через 2 дня узнает ментор, ещё через 2 — запишем, что он перестал учиться; пока пауза осталась в потоке — «можно взять паузу» (в день после паузы — «можно продлить паузу») и остаток; отдельным абзацем — продолжить можно в новом потоке. Ссылки — «▶️ К учёбе» (шаг занятия текущего шага, без него — «Моя учёба»), «⏸ Пауза» (экран срока паузы, пока она осталась; в день после паузы он открывается продлением) и «🚪 Покинуть учёбу» (карточка потока с подтверждением ухода).',
  event: StudentEvents.lapseWarning,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef, GetStudentIdleUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    days: LapseDays,
    pauseLastDay: v.optional(PauseLastDay),
    pause: v.pipe(
      v.optional(
        v.object({
          offer: v.pipe(
            v.picklist(['new', 'extend']),
            v.description(
              'Что можно с паузой (`pause.offer`): взять новую или продлить кончившуюся вчера',
            ),
          ),
          leftDays: v.pipe(
            v.number(),
            v.integer(),
            v.minValue(1),
            v.description('Сколько дней паузы осталось в потоке'),
          ),
        }),
      ),
      v.description(
        'Пауза в потоке осталась — строка о ней и ссылка «⏸ Пауза»; нет или простой не прочитан — ни строки, ни ссылки',
      ),
    ),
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
    { screen: PauseTermScreenDef, label: '⏸ Пауза' },
    { screen: StreamCardScreenDef, label: '🚪 Покинуть учёбу' },
  ],
  examples: {
    withStep: {
      label: 'К текущему шагу',
      description:
        'Текущий шаг есть: «▶️ К учёбе» открывает шаг занятия, «🚪 Покинуть учёбу» — карточку потока.',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: 'JS Core — Поток 2', days: 30, next: EXAMPLE_STEP },
    },
    afterPause: {
      label: 'После паузы',
      description:
        'В этом простое была пауза по 23 дек.: дни — без неё, в первой строке «не считая паузы по 23 дек.».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: 'JS Core — Поток 2',
        days: 30,
        pauseLastDay: '2026-12-23',
        next: EXAMPLE_STEP,
      },
    },
    pause: {
      label: 'Можно взять паузу',
      description:
        'Пауза в потоке осталась: строка «можно взять паузу» с остатком и ссылка «⏸ Пауза» между «К учёбе» и «Покинуть учёбу».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: 'JS Core — Поток 2',
        days: 30,
        pause: { offer: 'new', leftDays: 30 },
        next: EXAMPLE_STEP,
      },
    },
    pauseExtend: {
      label: 'День после паузы',
      description:
        'Пауза по 1 янв. кончилась сроком вчера: «можно продлить паузу», ссылка — та же «⏸ Пауза»: подпись ссылки одна на экран.',
      payload: { ...EXAMPLE_PAYLOAD, days: 32 },
      data: {
        streamTitle: 'JS Core — Поток 2',
        days: 32,
        pauseLastDay: '2027-01-01',
        pause: { offer: 'extend', leftDays: 16 },
        next: EXAMPLE_STEP,
      },
    },
    toHub: {
      label: 'К «Моей учёбе»',
      description:
        'Текущего шага нет или простой не прочитан: «▶️ К учёбе» открывает «Моя учёба».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: 'JS Core — Поток 2', days: 30 },
    },
    long: {
      label: 'Длинное название',
      description: 'Длинное название потока — проверка лимитов сообщения.',
      payload: { ...EXAMPLE_PAYLOAD, days: 90 },
      data: { streamTitle: LONG_STREAM_TITLE, days: 90, next: EXAMPLE_STEP },
    },
  },
});
