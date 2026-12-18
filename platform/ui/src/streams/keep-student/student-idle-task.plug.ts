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
import { IDLE_MENTOR_ADVICE } from '../shared/idle-data';
import { KeepTermScreenDef } from './keep-term.screen';

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/**
 * Вклад потоков в «Мои задачи» (место «вид дела», ключ — вид дела ментора
 * о простое): студент не занимается с 7-го дня, дело ждёт решения ментора
 * потока. Читает простой одним чтением с политикой (`getStudentIdle` — сам
 * студент или ментор потока), название потока и имя студента. Сведения —
 * совет связаться, прогресс, с какого дня у студента дело «Учёба стоит» и
 * дата прежнего «Оставить», даты предупреждения студенту и записи «перестал
 * учиться», если учёба так и будет стоять (даты — только на экране, по зоне
 * человека). Была пауза в нынешнем простое — строка «⏸ Была пауза по …»,
 * дело студента — «Пауза закончилась», «Новое дело» — «была пауза по …»;
 * паузы в потоке были — строка «⏸ Паузы в потоке». «🤝 Оставить» — переход
 * на экран срока (сторис `keepStudent`), дату записи он не сдвигает;
 * строка «Нового дела» после истёкшего срока «Оставить» — «всё ещё не
 * занимается».
 */
export const StudentIdleTaskPlugDef = PlugDef.define({
  name: 'studentIdleTask',
  label: 'Студент не занимается',
  description:
    'Дело «Моих задач»: студент потока не занимается с 7-го дня — ментору совет связаться и «Оставить» со сроком напоминания или без.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.studentIdle,
  reads: [GetStudentIdleUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес экрана «Оставить»'),
    studentId: F.uuid('записи студента — адрес экрана «Оставить»'),
    name: v.pipe(
      v.string(),
      v.description('Имя студента; профиля нет — «Студент»'),
    ),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    days: count('Полных дней без занятий на момент чтения'),
    completed: count('Пройдено шагов программы'),
    total: count('Всего шагов программы'),
    pauseLine: v.pipe(
      v.string(),
      v.description(
        'Строка «⏸ Была пауза по … — её дни не в счёт.»; паузы в нынешнем простое не было — пусто',
      ),
    ),
    pausesLine: v.pipe(
      v.string(),
      v.description(
        'Строка «⏸ Паузы в потоке: N, всего M дн. из S»; пауз в потоке не было — пусто',
      ),
    ),
    stalledLine: v.pipe(
      v.string(),
      v.description(
        'Строка «📨 Дело «Учёба стоит» у студента с …» (после паузы — «Пауза закончилась»); отметки нет или не экран — пусто',
      ),
    ),
    keepLine: v.pipe(
      v.string(),
      v.description(
        'Строка «🤝 Решение «Оставить»: …»; решения нет или не экран — пусто',
      ),
    ),
    lapseLine: v.pipe(
      v.string(),
      v.description(
        'Строка «📅 …» с датами предупреждения студенту и записи «перестал учиться»; прогноза нет или не экран — пусто',
      ),
    ),
    noticeLine: v.pipe(
      v.string(),
      v.description(
        'Строка «Нового дела»: первый раз — «не занимается N дн.», после «Оставить» — «всё ещё не занимается»; после паузы — «была пауза по …»',
      ),
    ),
  }),
  texts: {
    title: '🛑 {name} не занимается {days} дн. в потоке «{streamTitle}»',
    lines: ['{pauseLine}', IDLE_MENTOR_ADVICE],
    facts: [
      '📊 Пройдено шагов: {completed} из {total}',
      '{pausesLine}',
      '{stalledLine}',
      '{keepLine}',
      '{lapseLine}',
    ],
    notice: '{noticeLine}',
  },
  variants: {
    keep: {
      label: '🤝 Оставить',
      description:
        'Открывает экран срока «Оставить»: когда напомнить, если учёба так и будет стоять, или не напоминать; студенту придёт «Ментор оставил тебя».',
      hint: 'Оставить студента в потоке и выбрать, когда напомнить',
      effect:
        'выберешь, когда напомнить; студент узнает, что остаётся в потоке; дата записи не сдвигается',
      // Переход в свой модуль — на экран `start` сторис `keepStudent`.
      to: (): readonly AnyScreenDef[] => [KeepTermScreenDef],
    },
  },
});
