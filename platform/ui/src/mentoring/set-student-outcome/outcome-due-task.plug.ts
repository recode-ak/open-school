import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  STREAM_TASK_KINDS,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { StudentOutcomeScreenDef } from './student-outcome.screen';

/**
 * Вклад менторинга в «Мои задачи» (место «вид задачи», ключ — вид задачи ментора
 * «Пора поставить итог»): студент прошёл программу модуля и ждёт итога.
 * Читает прогресс записи (`getStudentProgress` — признак «ждёт итога» и с
 * какого момента), название потока и имя студента. О ком — студент, с какого
 * момента — поздняя отметка шага. «🏁 Поставить итог» — экран итога (сторис
 * `setStudentOutcome`); после итога — назад в «Мои задачи». Задача уходит с
 * итогом, уходом студента или когда запись больше не ждёт итога.
 */
export const OutcomeDueTaskPlugDef = PlugDef.define({
  name: 'outcomeDueTask',
  label: 'Пора поставить итог',
  description:
    'Задача «Моих задач»: студент прошёл программу модуля и ждёт итога — ментору перейти на экран итога.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.outcomeDue,
  reads: [GetStudentProgressUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес экрана итога'),
    studentId: F.uuid('записи студента — адрес экрана итога'),
    name: v.pipe(
      v.string(),
      v.description('Имя студента; профиля нет — «Студент»'),
    ),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
  }),
  texts: {
    title:
      '🏁 {name} ждёт итога: программа модуля в потоке «{streamTitle}» пройдена',
    lines: [
      'Пора поставить итог: от него зависит, позовут ли человека на следующий модуль.',
    ],
    // Без точки: «Новая задача» ставит свою точку в конце строки.
    notice: '{name} ждёт итога — программа пройдена',
  },
  variants: {
    outcome: {
      label: '🏁 Поставить итог',
      description:
        'Открывает экран итога этого студента (сторис `setStudentOutcome`): три итога с подтверждением; после итога — назад в «Мои задачи» с заметкой.',
      hint: 'Поставить студенту итог по модулю',
      effect:
        'откроется экран итога: выберешь один из трёх, студент получит сообщение',
      // Переход в свой модуль — на экран `start` сторис `setStudentOutcome`.
      to: (): readonly AnyScreenDef[] => [StudentOutcomeScreenDef],
    },
  },
});
