import {
  EraseStudentReportUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  ListStudentReportsUcDef,
  StudentErrors,
  StudentReportLineVo,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  POLIS_RECORD_ERASE_CONFIRM,
  POLIS_RECORD_TEXTS,
} from '../shared/polis-record-data';
import { StreamCardScreenDef } from './stream-card.screen';

const STREAM = 'e1a2b3c4-2222-4a5b-8c6d-7e8f90a1b202';
const TITLE = 'Fullstack JavaScript — осень';

/** Id примера по виду и номеру. */
const id = (kind: 'c' | 'd', n: number) =>
  `00000000-0000-4000-8000-0000000${kind}000${n}`;

const FINISHED = {
  id: id('c', 1),
  goalId: id('d', 1),
  day: '2026-12-28',
  project: 'Основы',
  state: 'shown',
  text: 'Закончен урок «Массивы», начат «Объекты»: 14 шагов за день.',
} as const;
const GOING = {
  id: id('c', 2),
  goalId: id('d', 1),
  day: '2026-12-26',
  project: 'Основы',
  state: 'shown',
  text: '6 шагов урока «Функции», урок ещё не закончен.',
} as const;

/**
 * «📒 Мои записи в polis»: что школа записала о днях студента в цели его
 * учебных проектов, свежие сверху, и стирание. Видит и стирает только он сам:
 * кнопка ставит просьбу, стирает задание.
 */
export const StudentReportsScreenDef = ScreenDef.define({
  name: 'studentReports',
  label: '📒 Мои записи в polis',
  description:
    'Записи школы о днях студента на этом потоке за год, по пять на странице, свежие сверху: день, учебный проект, что пройдено; стёртые — словами. У каждой лежащей записи — «Стереть» с подтверждением: после него запись «ждёт стирания». Записи видят все, и гости, — это сказано на экране. Только самому студенту.',
  hint: 'Что школа записала о твоих днях — и что стереть',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    page: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description('Номер страницы, с нуля; нет — первая'),
      ),
    ),
  }),
  reads: [GetStreamUcDef, GetStudentInStreamUcDef, ListStudentReportsUcDef],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    studentId: F.uuid('своей записи в потоке'),
    records: v.pipe(
      v.array(StudentReportLineVo),
      v.description('Записи показанной страницы, свежие сверху'),
    ),
    erasable: v.pipe(
      v.array(
        v.object({
          id: F.uuid('записи в polis'),
          label: v.pipe(v.string(), v.description('Подпись кнопки «Стереть»')),
        }),
      ),
      v.description('Записи страницы, которые можно стереть'),
    ),
    page: F.int('Номер страницы, с нуля'),
    pages: F.int('Число страниц, не меньше одной'),
  }),
  actions: {
    erase: {
      label: '🗑 Стереть',
      description:
        'Просит стереть запись о своём дне из polis: слова стирает задание, до тех пор запись «ждёт стирания».',
      hint: 'Стереть слова записи из polis',
      uc: EraseStudentReportUcDef,
      input: v.object({ id: F.uuid('записи в polis') }),
      row: { list: 'erasable', key: 'id', label: 'label' },
      confirm: POLIS_RECORD_ERASE_CONFIRM,
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущая страница: записи новее.',
      hint: 'Вернуться к более новым записям',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующая страница: записи старше.',
      hint: 'Показать более ранние записи',
    },
    toStream: {
      label: '⬅️ К потоку',
      description: 'Возврат в карточку потока.',
      hint: 'Вернуться к карточке потока',
      // Карточка ведёт сюда — ссылка на неё лениво, иначе цикл модулей
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  catches: [StudentErrors.REPORT_NOT_FOUND],
  notes: {
    asked: {
      label: POLIS_RECORD_TEXTS.asked,
      description: 'После «Стереть»: просьба принята, список перечитан.',
    },
  },
  examples: {
    list: {
      label: 'Записи о днях',
      description: 'Два дня, у каждой записи — «Стереть».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        studentId: id('d', 9),
        records: [FINISHED, GOING],
        erasable: [
          { id: FINISHED.id, label: '🗑 Стереть: 28 дек., «Основы»' },
          { id: GOING.id, label: '🗑 Стереть: 26 дек., «Основы»' },
        ],
        page: 0,
        pages: 2,
      },
    },
    erasing: {
      label: 'Ждёт стирания и стёртая',
      description:
        'Просьба принята — «ждёт стирания»; у стёртой слов нет; кнопок «Стереть» нет.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        studentId: id('d', 9),
        records: [
          { ...FINISHED, state: 'erasing' },
          {
            id: GOING.id,
            goalId: GOING.goalId,
            day: GOING.day,
            project: GOING.project,
            state: 'erased',
          },
        ],
        erasable: [],
        page: 0,
        pages: 1,
      },
    },
    empty: {
      label: 'Записей нет',
      description: 'Школа ещё ничего не записала о днях студента.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        studentId: id('d', 9),
        records: [],
        erasable: [],
        page: 0,
        pages: 1,
      },
    },
  },
});
