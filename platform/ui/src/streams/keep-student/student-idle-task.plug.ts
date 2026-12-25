import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  STREAM_TASK_KINDS,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { IDLE_MENTOR_ADVICE, IDLE_PAUSE_TEXTS } from '../shared/idle-data';
import { KeepTermScreenDef } from './keep-term.screen';

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/**
 * Вклад потоков в «Мои задачи» (место «вид задачи», ключ — вид задачи ментора
 * о простое): студент не занимается с 7-го дня, задача ждёт решения ментора
 * потока. Читает простой одним чтением с политикой (`getStudentIdle` — сам
 * студент или ментор потока), название потока и имя студента. Сведения —
 * совет связаться и совет о паузе (пауза осталась — подсказать её студенту;
 * не осталось — сказать это), прогресс, с какого дня у студента задача «Учёба
 * стоит» и дата прежнего «Напомнить позже», даты предупреждения студенту и
 * записи «перестал учиться», если учёба так и будет стоять (даты — только на
 * экране, по зоне человека). Была пауза в нынешнем простое — строка «⏸ Была
 * пауза по …», задача студента — «Пауза закончилась», «Новая задача» — «была
 * пауза по …»; паузы в потоке были — строка «⏸ Паузы в потоке». «⏰ Напомнить
 * позже» — переход на экран срока (сторис `keepStudent`), дату записи он не
 * сдвигает; строка «Новой задачи» после истёкшего срока «Напомнить позже» —
 * «всё ещё не занимается».
 */
export const StudentIdleTaskPlugDef = PlugDef.define({
  name: 'studentIdleTask',
  label: 'Студент не занимается',
  description:
    'Задача «Моих задач»: студент потока не занимается с 7-го дня — ментору совет связаться, совет о паузе студента и «⏰ Напомнить позже» со сроком напоминания или без; дата записи «перестал учиться» не сдвигается.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.studentIdle,
  reads: [GetStudentIdleUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес экрана «Напомнить позже»'),
    studentId: F.uuid('записи студента — адрес экрана «Напомнить позже»'),
    name: v.pipe(
      v.string(),
      v.description('Имя студента; профиля нет — «Студент»'),
    ),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    days: count('Полных дней без занятий на момент чтения'),
    completed: count('Пройдено шагов программы'),
    total: count('Всего шагов программы'),
    pausesLine: v.pipe(
      v.string(),
      v.description(
        'Строка «⏸ Паузы в потоке: N, использ. M дн. из S» — слова общие с хабом учёбы и сообщением о паузе (`PausesInStream`); пауз в потоке не было — пусто',
      ),
    ),
    afterPause: v.optional(
      v.pipe(
        v.object({
          day: v.pipe(
            v.string(),
            v.description('Последний день паузы: «23 дек.», «27 мая»'),
          ),
          dayEnd: v.pipe(
            v.string(),
            v.description(
              'Тот же день в конце фразы — с точкой: «23 дек.», «27 мая.»',
            ),
          ),
        }),
        v.description(
          'Пауза в нынешнем простое кончилась: «⏸ Была пауза по …», «Новая задача» — с её днём; не было — нет',
        ),
      ),
    ),
    pauseAdvice: v.optional(
      v.pipe(
        v.picklist(['take', 'noneLeft']),
        v.description(
          'Совет о паузе под советом связаться: пауза осталась — подсказать её студенту; не осталось — сказать это; взять нельзя по другой причине — нет',
        ),
      ),
    ),
    studentCase: v.optional(
      v.pipe(
        v.object({
          kind: v.pipe(
            v.picklist(['stalled', 'pauseEnded']),
            v.description(
              'Задача студента: «Учёба стоит» или после паузы — «Пауза закончилась»',
            ),
          ),
          since: v.pipe(
            v.string(),
            v.description('День отметки студенту по зоне человека: «10 дек.»'),
          ),
        }),
        v.description(
          'Строка «📨 Задача … у студента с …»; отметки студенту нет или не экран — нет',
        ),
      ),
    ),
    keepOn: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'День прежнего «Напомнить позже» по зоне человека: «13 дек.»; решения нет или не экран — нет',
        ),
      ),
    ),
    lapse: v.optional(
      v.pipe(
        v.object({
          warned: v.pipe(
            v.boolean(),
            v.description('Предупреждение студенту уже было'),
          ),
          warnOn: v.pipe(
            v.string(),
            v.description('День предупреждения по зоне человека'),
          ),
          recordOn: v.pipe(
            v.string(),
            v.description('День записи «перестал учиться» по зоне человека'),
          ),
        }),
        v.description(
          'Строка «📅 …» — прогноз цепочки срока, если учёба так и будет стоять; прогноза нет или не экран — нет',
        ),
      ),
    ),
    noticeKind: v.pipe(
      v.picklist([
        'first',
        'firstAfterPause',
        'reminder',
        'reminderAfterPause',
      ]),
      v.description(
        'Строка «Новой задачи»: первая — «не занимается N дн.», после истёкшего «Напомнить позже» — «всё ещё не занимается … Напоминаю»; после паузы — с её днём',
      ),
    ),
  }),
  texts: {
    title: '🛑 {name} не занимается {days} дн. в потоке «{streamTitle}»',
    lines: [
      {
        when: 'afterPause',
        text: '⏸ Была пауза по {afterPause.day} — её дни не в счёт.',
      },
      IDLE_MENTOR_ADVICE,
      {
        by: 'pauseAdvice',
        cases: {
          take: IDLE_PAUSE_TEXTS.advice,
          noneLeft: IDLE_PAUSE_TEXTS.noneLeftTask,
        },
      },
    ],
    facts: [
      '📊 Пройдено шагов: {completed} из {total}',
      '{pausesLine}',
      {
        by: 'studentCase.kind',
        cases: {
          stalled: '📨 Задача «Учёба стоит» у студента с {studentCase.since}',
          pauseEnded:
            '📨 Задача «Пауза закончилась» у студента с {studentCase.since}',
        },
      },
      { when: 'keepOn', text: '⏰ Напомнить позже: {keepOn}' },
      // Дата не стоит перед точкой.
      {
        by: 'lapse.warned',
        cases: {
          false:
            '📅 Если учёба так и будет стоять: {lapse.warnOn} — предупреждение студенту, {lapse.recordOn} — запишем «перестал учиться»',
          true: '📅 Предупреждение студенту было {lapse.warnOn}; если учёба так и будет стоять, {lapse.recordOn} — запишем «перестал учиться»',
        },
      },
    ],
    // Без точки в конце: её ставит «Новая задача»; день паузы перед «Напоминаю» — с точкой.
    notice: {
      by: 'noticeKind',
      cases: {
        first: '{name} не занимается {days} дн. в потоке «{streamTitle}»',
        firstAfterPause:
          '{name} не занимается {days} дн. в потоке «{streamTitle}» — была пауза по {afterPause.day}',
        reminder:
          '{name} всё ещё не занимается в потоке «{streamTitle}» — {days} дн. Напоминаю в выбранный тобой срок',
        reminderAfterPause:
          '{name} всё ещё не занимается в потоке «{streamTitle}» — {days} дн., была пауза по {afterPause.dayEnd} Напоминаю в выбранный тобой срок',
      },
    },
  },
  variants: {
    keep: {
      label: '⏰ Напомнить позже',
      description:
        'Открывает экран срока «⏰ Напомнить позже»: когда напомнить ментору, если учёба так и будет стоять, или не напоминать; дата записи «перестал учиться» не сдвигается; студенту придёт «👤 Ментор знает, что учёба стоит».',
      hint: 'Выбрать, когда напомнить тебе о студенте',
      effect:
        'выберешь, когда напомнить тебе; дата записи не сдвигается; студент получит сообщение, что ты знаешь о простое',
      // Переход в свой модуль — на экран `start` сторис `keepStudent`.
      to: (): readonly AnyScreenDef[] => [KeepTermScreenDef],
    },
  },
});
