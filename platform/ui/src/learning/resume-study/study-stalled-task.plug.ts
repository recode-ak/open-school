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
import {
  DROP_STUDY_AFTER,
  DROP_STUDY_CONFIRM,
} from '../../streams/shared/idle-data';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { PAUSE_TERM_TEXTS, PAUSE_TEXTS } from '../shared/pause-data';
import { StudyStepScreenDef } from '../shared/study-step.screen';
import { PauseTermScreenDef } from '../take-pause/pause-term.screen';
import { STALLED_TEXTS } from './stalled-data';

/** Учёба в потоке уже закончилась — решать задачу «Учёба стоит» не нужно. */
const STUDY_ENDED =
  'ℹ️ Решать уже не нужно: учёба в этом потоке уже закончилась.';

/**
 * Вклад учёбы в «Мои задачи» (место «вид задачи», ключ — вид задачи студента о
 * простое): учёба стоит с 3-го дня, задача о себе — без «о ком» и «Ждёт».
 * Читает простой одним чтением с политикой (`getStudentIdle` — сам студент
 * или ментор потока) и название потока. Сведения — «можно взять паузу или
 * покинуть учёбу» (паузы не осталось — без паузы), знает ли ментор о
 * простое, следующий шаг, остаток паузы и «📅» — даты предупреждения и
 * записи тем же прогнозом, что у ментора. «⏸ Пауза» (`take`) — экран срока
 * паузы, пока она осталась в потоке. «▶️ К учёбе» —
 * шаг занятия текущего шага (сторис `resumeStudy`; шага нет — варианта нет),
 * «🚪 Покинуть учёбу» — с тем же подтверждением, что на карточке потока.
 * Задача уходит, когда студент начал занятие или отметил шаг, а не от нажатия.
 * Вид «не начинал» — записан до запуска и с запуска ни одного занятия: задача
 * на 2-й день, «поток идёт N дн., а учёба ещё не начата» (SC-8).
 * Вид конца паузы — та же задача, её открыл конец паузы: дата паузы, когда
 * узнает ментор, остаток, «📅» и варианты паузы по `offer` — экран срока.
 */
export const StudyStalledTaskPlugDef = PlugDef.define({
  name: 'studyStalledTask',
  label: 'Учёба стоит',
  description:
    'Задача «Моих задач»: учёба студента в потоке стоит с 3-го дня (записан до запуска и не начинал — со 2-го, вид «не начинал») или пауза кончилась сроком, а студент не вернулся (вид конца паузы) — вернуться к учёбе с текущего шага, взять, продлить или снова взять паузу, покинуть учёбу.',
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
      v.description(
        'Полных дней без занятий на момент чтения; вид «не начинал» — сутки от запуска потока, вверх',
      ),
    ),
    view: v.optional(
      v.pipe(
        v.picklist(['pauseEnded', 'notStarted']),
        v.description(
          'Вид задачи — заголовок и «Новая задача»: конец паузы (важнее) или «не начинал» (записан до запуска, с запуска ни одного занятия); нет — обычный вид',
        ),
      ),
    ),
    pauseEndedOn: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Вид конца паузы: последний день паузы для людей — «23 дек.»; нет — обычный вид («что случилось» и «Новая задача» по виду)',
        ),
      ),
    ),
    calm: v.pipe(
      v.picklist([
        'takePause',
        'noPause',
        'extendPause',
        'newPause',
        'noneLeft',
      ]),
      v.description(
        'Первая строка пояснения — что можно сделать: обычный вид — с паузой (`offer: new`) или без; конец паузы — продлить (`extend`), снова взять (`new`) или паузы не осталось',
      ),
    ),
    mentor: v.optional(
      v.pipe(
        v.picklist(['soon', 'knows', 'on']),
        v.description(
          'Строка о менторе: узнает на 7-й день, уже знает (отметка обхода ментору); у конца паузы — узнает в день `mentorOn`; у конца паузы без дня или без зоны — нет',
        ),
      ),
    ),
    mentorOn: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Конец паузы: день, когда узнает ментор, по зоне человека — «25 дек.»',
        ),
      ),
    ),
    nextLesson: v.optional(
      v.pipe(
        v.object({
          title: v.pipe(v.string(), v.description('Название урока')),
          index: v.pipe(
            v.number(),
            v.integer(),
            v.minValue(1),
            v.description('Номер урока'),
          ),
        }),
        v.description(
          'Урок текущего шага — строка «📍 Следующий шаг»; шага нет — нет',
        ),
      ),
    ),
    left: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Осталось дней паузы в потоке; 0 — «не осталось»'),
    ),
    term: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Срок паузы за поток, дней'),
    ),
    lapseWarned: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          'Строка «📅» (прогноз `getStudentIdle.lapse`): предупреждение уже было; прогноза или зоны нет — нет строки',
        ),
      ),
    ),
    warnAt: v.optional(
      v.pipe(
        v.string(),
        v.description('«📅»: день предупреждения по зоне человека'),
      ),
    ),
    recordAt: v.optional(
      v.pipe(
        v.string(),
        v.description('«📅»: день записи «перестал учиться» по зоне человека'),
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
    offer: v.pipe(
      v.picklist(['new', 'extend', 'none']),
      v.description(
        'Что можно с паузой сейчас (`pause.offer`): взять новую, продлить кончившуюся сегодня или ничего',
      ),
    ),
    pauseLastDay: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'Вид конца паузы: последний день паузы, кончившейся сроком в этом простое — ГГГГ-ММ-ДД; нет — обычный вид',
        ),
      ),
    ),
  }),
  // Виды задачи — ветками по данным (слова — `STALLED_TEXTS`): вид — по
  // `view`, пояснение — по `calm`, о менторе — по `mentor`.
  texts: {
    title: {
      by: 'view',
      cases: {
        pauseEnded: STALLED_TEXTS.pauseTitle,
        notStarted: STALLED_TEXTS.notStartedTitle,
      },
      else: STALLED_TEXTS.title,
    },
    lines: [
      {
        by: 'calm',
        cases: {
          takePause: STALLED_TEXTS.calmPause,
          noPause: STALLED_TEXTS.calm,
          extendPause: STALLED_TEXTS.calmExtend,
          newPause: STALLED_TEXTS.calmNew,
          noneLeft: PAUSE_TERM_TEXTS.noneLeftNext,
        },
      },
      {
        by: 'mentor',
        cases: {
          soon: STALLED_TEXTS.mentorSoon,
          knows: STALLED_TEXTS.mentorKnows,
          on: STALLED_TEXTS.mentorOn,
        },
      },
    ],
    facts: [
      {
        when: 'nextLesson',
        text: '📍 Следующий шаг: «{nextLesson.title}» (урок {nextLesson.index})',
      },
      {
        by: 'left',
        cases: { 0: PAUSE_TEXTS.noneLeft },
        else: PAUSE_TEXTS.left,
      },
      {
        by: 'lapseWarned',
        cases: {
          false: STALLED_TEXTS.lapseAhead,
          true: STALLED_TEXTS.lapseWarned,
        },
      },
    ],
    notice: {
      by: 'view',
      cases: {
        pauseEnded: STALLED_TEXTS.pauseNotice,
        notStarted: STALLED_TEXTS.notStartedNotice,
      },
      else: STALLED_TEXTS.notice,
    },
  },
  variants: {
    study: {
      label: '▶️ К учёбе',
      description:
        'Открывает шаг занятия текущего шага (сторис `resumeStudy`); текущего шага нет — варианта нет. Задача остаётся, пока студент не начнёт занятие или не отметит шаг.',
      hint: 'Вернуться к учёбе с того шага, где остановился',
      effect: 'откроется твой шаг, продолжишь с того же места',
      // Переход в свой модуль — на экран `start` сторис `resumeStudy`.
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    take: {
      label: '⏸ Пауза',
      description:
        'Обычный вид, пока пауза осталась в потоке (`offer: new`): экран срока паузы (сторис `takePause`); задача уходит, когда пауза взята.',
      hint: 'Скажи, что какое-то время учиться не сможешь',
      effect: 'выберешь срок; пока она идёт, не напишем, что учёба стоит',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    extend: {
      label: '⏸ Продлить паузу',
      description:
        'Задача конца паузы, в день после неё: экран срока паузы видом продления (сторис `takePause`); задача уходит, когда пауза продлена.',
      hint: 'Пауза нужна дольше — продли её',
      effect: 'выберешь срок; сегодня это та же пауза',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    pause: {
      label: '⏸ Пауза',
      description:
        'Задача конца паузы, со следующего дня после неё: экран срока паузы — новая пауза (сторис `takePause`); задача уходит, когда пауза взята.',
      hint: 'Скажи, что какое-то время учиться не сможешь',
      effect: 'выберешь срок; это будет новая пауза',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    drop: {
      label: '🚪 Покинуть учёбу',
      description:
        'Студент сам покидает учёбу в этом потоке (`dropStudent`); подтверждение — как на карточке потока; прогресс сохраняется, ментору приходит уведомление; на месте карточки — следующая задача с заметкой итога.',
      hint: 'Выйти из потока — прогресс останется',
      effect:
        'учёба в этом потоке закончится, прогресс сохранится, ментору придёт уведомление',
      uc: DropStudentUcDef,
      confirm: DROP_STUDY_CONFIRM,
      done: `🚪 Ты покинул учёбу в потоке «{streamTitle}». ${DROP_STUDY_AFTER.kept} ${DROP_STUDY_AFTER.back}`,
      catches: [
        { error: StudentErrors.NOT_STUDYING, note: STUDY_ENDED },
        { error: StudentErrors.NOT_FOUND, note: STUDY_ENDED },
      ],
    },
  },
});
