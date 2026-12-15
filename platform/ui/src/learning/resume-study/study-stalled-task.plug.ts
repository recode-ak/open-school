import {
  DropStudentUcDef,
  GetStreamUcDef,
  GetStudentIdleUcDef,
  STREAM_TASK_KINDS,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { DROP_STUDY_CONFIRM } from '../../streams/shared/idle-data';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { StudyStepScreenDef } from '../shared/study-step.screen';

/** Учёба в потоке уже закончилась — решать дело «Учёба стоит» не нужно. */
const STUDY_ENDED =
  'ℹ️ Решать уже не нужно: учёба в этом потоке уже закончилась.';

/**
 * Вклад учёбы в «Мои задачи» (место «вид дела», ключ — вид дела студента о
 * простое): учёба стоит с 5-го дня, дело о себе — без «о ком» и «Ждёт».
 * Читает простой одним чтением с политикой (`getStudentIdle` — сам студент
 * или ментор потока) и название потока. Сведения — «можно покинуть учёбу и
 * вернуться потом», знает ли ментор о простое и следующий шаг. «▶️ К учёбе» —
 * шаг занятия текущего шага (сторис `resumeStudy`; шага нет — варианта нет),
 * «🚪 Покинуть учёбу» — с тем же подтверждением, что на карточке потока.
 * Дело уходит, когда студент начал занятие или отметил шаг, а не от нажатия.
 */
export const StudyStalledTaskPlugDef = PlugDef.define({
  name: 'studyStalledTask',
  label: 'Учёба стоит',
  description:
    'Дело «Моих задач»: учёба студента в потоке стоит с 5-го дня — вернуться к учёбе с текущего шага или покинуть учёбу.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.studyStalled,
  reads: [GetStudentIdleUcDef, GetStreamUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес шага и «Покинуть учёбу»'),
    studentId: F.uuid('записи студента — вход «Покинуть учёбу»'),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    days: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Полных дней без занятий на момент чтения'),
    ),
    mentorLine: v.pipe(
      v.string(),
      v.description(
        'Строка о менторе: знает ли он уже о простое (отметка обхода ментору)',
      ),
    ),
    nextLine: v.pipe(
      v.string(),
      v.description(
        'Строка «📍 Следующий шаг: «…» (урок N)»; текущего шага нет — пусто',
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
      v.description('Адрес текущего шага — «▶️ К учёбе»; нет — варианта нет'),
    ),
  }),
  texts: {
    title: '⏸ Учёба в потоке «{streamTitle}» стоит {days} дн.',
    lines: [
      'Если сейчас не до неё — это нормально: можно покинуть учёбу и вернуться потом в другой поток.',
      '{mentorLine}',
      '{nextLine}',
    ],
    // Без точки сокращения: «Новое дело» ставит свою точку в конце строки.
    notice: 'учёба в потоке «{streamTitle}» стоит {days} дн',
  },
  variants: {
    study: {
      label: '▶️ К учёбе',
      description:
        'Открывает шаг занятия текущего шага (сторис `resumeStudy`); текущего шага нет — варианта нет. Дело остаётся, пока студент не начнёт занятие или не отметит шаг.',
      hint: 'Вернуться к учёбе с того шага, где остановился',
      effect: 'откроется твой шаг, продолжишь с того же места',
      // Переход в свой модуль — на экран `start` сторис `resumeStudy`.
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    drop: {
      label: '🚪 Покинуть учёбу',
      description:
        'Снимает студента с учёбы в этом потоке по его решению (`dropStudent`); подтверждение — как на карточке потока; прогресс сохраняется, ментору приходит уведомление; на месте карточки — следующее дело с заметкой итога.',
      hint: 'Выйти из потока — прогресс останется',
      effect:
        'учёба в этом потоке закончится, прогресс сохранится; ментор узнает об этом от тебя',
      uc: DropStudentUcDef,
      confirm: DROP_STUDY_CONFIRM,
      done: '🚪 Ты покинул учёбу в потоке «{streamTitle}». Прогресс сохранён, ментору придёт уведомление. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.',
      catches: [
        { error: StudentErrors.NOT_STUDYING, note: STUDY_ENDED },
        { error: StudentErrors.NOT_FOUND, note: STUDY_ENDED },
      ],
    },
  },
});
