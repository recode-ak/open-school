import {
  EraseStreamRecordUcDef,
  GetStreamUcDef,
  ListStreamRecordsUcDef,
  ReportLineVo,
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

/** Id записи примера по номеру. */
const id = (n: number) => `00000000-0000-4000-8000-0000000c000${n}`;

/** Итог дня школы, который можно стереть. */
const TOTAL = {
  id: id(1),
  day: '2026-12-28',
  state: 'shown',
  text: 'Занимались двое. Закончено три урока.',
} as const;

/** Кнопка строки у итога дня. */
const ERASE_TOTAL = { day: TOTAL.day, label: '🗑 Стереть: 28 дек.' } as const;

/**
 * «📒 Записи в polis»: итоги потока в polis за последний год, свежие сверху, и
 * стирание итогов дней школы. Записей о студентах нет. Видит и стирает только ментор потока.
 * Кнопка ставит просьбу, стирает ночное задание.
 */
export const StreamRecordsScreenDef = ScreenDef.define({
  name: 'streamRecords',
  label: '📒 Записи в polis',
  description:
    'Итоги потока в polis за год, по пять на странице, свежие сверху: день, кто записал (итог дня — школа), слова; стёртые — словами. Записей о студентах нет: их видит и стирает сам студент. У итога дня школы — «Стереть» с подтверждением: после него запись «ждёт стирания». Записи видят все, и гости, — это сказано на экране. Только ментору потока.',
  hint: 'Что школа записала о потоке — и что стереть',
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
  reads: [GetStreamUcDef, ListStreamRecordsUcDef],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    records: v.pipe(
      v.array(ReportLineVo),
      v.description('Записи показанной страницы, свежие сверху'),
    ),
    erasable: v.pipe(
      v.array(
        v.object({
          day: F.day('День записи'),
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
        'Просит стереть итог дня из polis: слова стирает ночное задание, до тех пор запись «ждёт стирания».',
      hint: 'Стереть слова записи из polis',
      uc: EraseStreamRecordUcDef,
      input: v.object({ day: F.day('День записи') }),
      row: { list: 'erasable', key: 'day', label: 'label' },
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
  notes: {
    asked: {
      label: POLIS_RECORD_TEXTS.asked,
      description: 'После «Стереть»: просьба принята, список перечитан.',
    },
  },
  examples: {
    list: {
      label: 'Итоги потока',
      description:
        'Итог дня школы с кнопкой «Стереть» и общая запись другого приложения без кнопки.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        records: [
          { ...TOTAL, canErase: true },
          {
            id: id(2),
            day: '2026-12-27',
            author: 'u7-hub',
            state: 'shown',
            text: 'Группа разобрала задачи недели.',
            canErase: false,
          },
        ],
        erasable: [ERASE_TOTAL],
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
        records: [
          { ...TOTAL, state: 'erasing', canErase: false },
          {
            id: id(5),
            day: '2026-12-26',
            state: 'erased',
            canErase: false,
          },
        ],
        erasable: [],
        page: 0,
        pages: 1,
      },
    },
    empty: {
      label: 'Записей нет',
      description: 'За год о потоке ничего не записано.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        records: [],
        erasable: [],
        page: 0,
        pages: 1,
      },
    },
  },
});
