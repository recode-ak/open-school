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
import { StudyStepScreenDef } from '../shared/study-step.screen';
import { PauseTermScreenDef } from '../take-pause/pause-term.screen';

/** Учёба в потоке уже закончилась — решать дело «Учёба стоит» не нужно. */
const STUDY_ENDED =
  'ℹ️ Решать уже не нужно: учёба в этом потоке уже закончилась.';

/**
 * Вклад учёбы в «Мои задачи» (место «вид дела», ключ — вид дела студента о
 * простое): учёба стоит с 3-го дня, дело о себе — без «о ком» и «Ждёт».
 * Читает простой одним чтением с политикой (`getStudentIdle` — сам студент
 * или ментор потока) и название потока. Сведения — «можно взять паузу или
 * покинуть учёбу» (паузы не осталось — без паузы), знает ли ментор о
 * простое, следующий шаг, остаток паузы и «📅» — даты предупреждения и
 * записи тем же прогнозом, что у ментора. «⏸ Пауза» (`take`) — экран срока
 * паузы, пока она осталась в потоке. «▶️ К учёбе» —
 * шаг занятия текущего шага (сторис `resumeStudy`; шага нет — варианта нет),
 * «🚪 Покинуть учёбу» — с тем же подтверждением, что на карточке потока.
 * Дело уходит, когда студент начал занятие или отметил шаг, а не от нажатия.
 * Вид конца паузы — то же дело, его открыл конец паузы: дата паузы, когда
 * узнает ментор, остаток, «📅» и варианты паузы по `offer` — экран срока.
 */
export const StudyStalledTaskPlugDef = PlugDef.define({
  name: 'studyStalledTask',
  label: 'Учёба стоит',
  description:
    'Дело «Моих задач»: учёба студента в потоке стоит с 3-го дня или пауза кончилась сроком, а студент не вернулся (вид конца паузы) — вернуться к учёбе с текущего шага, взять, продлить или снова взять паузу, покинуть учёбу.',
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
    title: v.pipe(
      v.string(),
      v.description(
        '«Что случилось» по виду дела: учёба стоит N дн. или пауза закончилась',
      ),
    ),
    notice: v.pipe(
      v.string(),
      v.description('Строка «📋 Новое дело» по виду дела, без точки'),
    ),
    calmLine: v.pipe(
      v.string(),
      v.description(
        'Первая строка пояснения: что можно сделать — по тому, можно ли взять или продлить паузу (`offer`)',
      ),
    ),
    mentorLine: v.pipe(
      v.string(),
      v.description(
        'Строка о менторе: знает ли он уже о простое (отметка обхода ментору); у конца паузы — когда узнает, датой',
      ),
    ),
    nextLine: v.pipe(
      v.string(),
      v.description(
        'Строка «📍 Следующий шаг: «…» (урок N)»; текущего шага нет — пусто',
      ),
    ),
    leftLine: v.pipe(
      v.string(),
      v.description(
        'Строка остатка паузы в потоке: осталось N дн. или «не осталось»',
      ),
    ),
    lapseLine: v.pipe(
      v.string(),
      v.description(
        'Строка «📅» — даты предупреждения и записи «перестал учиться» по зоне человека (прогноз `getStudentIdle.lapse`); прогноза или зоны нет — пусто',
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
  // Тексты вида — строками данных: шаблон один на вид дела, а видов два
  // (слова — `STALLED_TEXTS`, выбор — код вклада).
  texts: {
    title: '{title}',
    lines: ['{calmLine}', '{mentorLine}'],
    facts: ['{nextLine}', '{leftLine}', '{lapseLine}'],
    notice: '{notice}',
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
    take: {
      label: '⏸ Пауза',
      description:
        'Обычный вид, пока пауза осталась в потоке (`offer: new`): экран срока паузы (сторис `takePause`); дело уходит, когда пауза взята.',
      hint: 'Скажи, что какое-то время учиться не сможешь',
      effect: 'выберешь срок; пока она идёт, не напишем, что учёба стоит',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    extend: {
      label: '⏸ Продлить паузу',
      description:
        'Дело конца паузы, в день после неё: экран срока паузы видом продления (сторис `takePause`); дело уходит, когда пауза продлена.',
      hint: 'Пауза нужна дольше — продли её',
      effect: 'выберешь срок; сегодня это та же пауза',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    pause: {
      label: '⏸ Пауза',
      description:
        'Дело конца паузы, со следующего дня после неё: экран срока паузы — новая пауза (сторис `takePause`); дело уходит, когда пауза взята.',
      hint: 'Скажи, что какое-то время учиться не сможешь',
      effect: 'выберешь срок; это будет новая пауза',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    drop: {
      label: '🚪 Покинуть учёбу',
      description:
        'Студент сам покидает учёбу в этом потоке (`dropStudent`); подтверждение — как на карточке потока; прогресс сохраняется, ментору приходит уведомление; на месте карточки — следующее дело с заметкой итога.',
      hint: 'Выйти из потока — прогресс останется',
      effect:
        'учёба в этом потоке закончится, прогресс сохранится; ментор узнает об этом от тебя',
      uc: DropStudentUcDef,
      confirm: DROP_STUDY_CONFIRM,
      done: `🚪 Ты покинул учёбу в потоке «{streamTitle}». ${DROP_STUDY_AFTER}`,
      catches: [
        { error: StudentErrors.NOT_STUDYING, note: STUDY_ENDED },
        { error: StudentErrors.NOT_FOUND, note: STUDY_ENDED },
      ],
    },
  },
});
