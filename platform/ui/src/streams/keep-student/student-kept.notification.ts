import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../../learning/shared/study-hub.screen';
import { StudyStepScreenDef } from '../../learning/shared/study-step.screen';
import { PauseTermScreenDef } from '../../learning/take-pause/pause-term.screen';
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

/** День школы `ГГГГ-ММ-ДД`. */
const SchoolDayField = (about: string) =>
  v.pipe(v.string(), v.description(`${about} — ГГГГ-ММ-ДД дня школы`));

/**
 * Тексты «👤 Ментор знает…» (SC-16, шаг 4, К-19); строка «📅» — та же, что
 * на деле «Учёба стоит» (`STALLED_TEXTS.lapseAhead`, `lapseWarned`).
 * `{streamTitle}` — название потока; `{leftDays}` — остаток паузы.
 */
export const STUDENT_KEPT_TEXTS = {
  knows:
    '👤 Ментор знает, что учёба в потоке «{streamTitle}» стоит, — может написать тебе и спросить, нужна ли помощь.',
  /** Название не прочиталось. */
  knowsNoTitle:
    '👤 Ментор знает, что учёба стоит, — может написать тебе и спросить, нужна ли помощь.',
  pause:
    'Если сейчас не до учёбы — можно взять паузу: пока она идёт, о простое не напишем; в потоке на неё осталось {leftDays} дн.',
} as const;

/** Даты цепочки срока примеров: предупреждение 13 янв., запись 17 янв. */
const EXAMPLE_LAPSE = {
  warned: false,
  warnDay: '2027-01-13',
  recordDay: '2027-01-17',
};

/**
 * Студент узнаёт, что ментор знает, что его учёба стоит (ментор выбрал
 * «⏰ Напомнить позже»; имени кнопки студенту не показываем): ментор может
 * написать; даты предупреждения и записи «перестал учиться», если учёба так
 * и будет стоять (после предупреждения — когда оно было); пока пауза осталась
 * в потоке — что её можно взять и сколько осталось. Получатель — сам студент
 * из события. Название потока, текущий шаг, даты и пауза читаются от его
 * имени (не прочиталось — без них). Ссылки — «▶️ К учёбе» (шаг занятия
 * текущего шага, без него — «Моя учёба») и «⏸ Пауза» (экран срока паузы,
 * пока она осталась; подпись постоянна: продлить паузу здесь нельзя).
 */
export const StudentKeptNotificationDef = NotificationDef.define({
  name: 'studentKept',
  label: 'Ментор знает о простое',
  description:
    'Студенту сообщают, что ментор знает, что учёба стоит, и может написать (название потока — не прочиталось, без него); строка «📅» — даты предупреждения и записи «перестал учиться», если учёба так и будет стоять; пока пауза осталась в потоке — «можно взять паузу» и остаток. Дата записи не сдвигается — так и сказано. Ссылки — «▶️ К учёбе» (шаг занятия текущего шага, без него — «Моя учёба») и «⏸ Пауза» (экран срока паузы, пока она осталась).',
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
    lapse: v.pipe(
      v.optional(
        v.object({
          warned: v.pipe(
            v.boolean(),
            v.description('Предупреждение студенту в этот простой было'),
          ),
          warnDay: SchoolDayField('День предупреждения: было или будет'),
          recordDay: SchoolDayField('День записи «перестал учиться»'),
        }),
      ),
      v.description(
        'Даты цепочки срока — строка «📅»; прогноза нет или простой не прочитан — строки нет',
      ),
    ),
    pause: v.pipe(
      v.optional(
        v.object({
          leftDays: v.pipe(
            v.number(),
            v.integer(),
            v.minValue(1),
            v.description('Сколько дней паузы осталось в потоке'),
          ),
        }),
      ),
      v.description(
        'Пауза в потоке осталась — строка о ней и ссылка «⏸ Пауза»; не осталось или простой не прочитан — ни строки, ни ссылки',
      ),
    ),
  }),
  links: () => [
    { screen: StudyStepScreenDef, label: TO_STUDY },
    { screen: StudyHubScreenDef, label: TO_STUDY },
    { screen: PauseTermScreenDef, label: '⏸ Пауза' },
  ],
  examples: {
    withStep: {
      label: 'К текущему шагу',
      description:
        'Текущий шаг есть, пауза осталась (30 дн.): «📅» с датами предупреждения и записи, строка о паузе; ссылки «▶️ К учёбе» (шаг занятия) и «⏸ Пауза» — по одной в ряду (SC-16, шаг 4).',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: 'JS Core — Поток 2',
        next: EXAMPLE_STEP,
        lapse: EXAMPLE_LAPSE,
        pause: { leftDays: 30 },
      },
    },
    afterWarning: {
      label: 'После предупреждения',
      description:
        'Предупреждение студенту было 13 мая: «📅» вторым видом — когда оно было и день записи 17 мая.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: 'JS Core — Поток 2',
        next: EXAMPLE_STEP,
        lapse: { warned: true, warnDay: '2027-05-13', recordDay: '2027-05-17' },
        pause: { leftDays: 12 },
      },
    },
    noPauseLeft: {
      label: 'Паузы не осталось',
      description:
        'Пауза в потоке вся использована: без строки о паузе и без «⏸ Пауза» (К-19).',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: 'JS Core — Поток 2',
        next: EXAMPLE_STEP,
        lapse: EXAMPLE_LAPSE,
      },
    },
    toHub: {
      label: 'К «Моей учёбе»',
      description:
        'Простой не прочитан: ни шага, ни дат, ни паузы — первая строка и «▶️ К учёбе» на «Моя учёба».',
      payload: EXAMPLE_PAYLOAD,
      data: { streamTitle: 'JS Core — Поток 2' },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока с «📅» и строкой о паузе — проверка лимитов сообщения.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: LONG_STREAM_TITLE,
        next: EXAMPLE_STEP,
        lapse: EXAMPLE_LAPSE,
        pause: { leftDays: 30 },
      },
    },
  },
});
