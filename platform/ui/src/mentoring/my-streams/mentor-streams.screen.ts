import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import { ListStreamsUcDef } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { ReviewRoundsScreenDef } from '../../peer-review/write-round-reviews/review-rounds.screen';
import { StreamModulePickScreenDef } from '../../streams/new-stream/stream-module-pick.screen';
import { StreamCardScreenDef } from '../../streams/view-stream/stream-card.screen';

/** Идентификатор потока примеров по номеру. */
const stream = (n: number): string =>
  `00000000-0000-4000-8000-0000000b${String(n).padStart(4, '0')}`;

/** Фильтр списка: набор и идёт, завершённые, архив, все. */
const FILTERS = ['live', 'completed', 'archived', 'all'] as const;

/** Страница в данных: номер с нуля. */
const index = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/**
 * «Мои потоки»: потоки человека как ментора, один фильтр по статусу и
 * страницы по 8. Список и порядок отдаёт домен (`ListStreamsUcDef` с ментором
 * субъекта), экран их не пересчитывает (DOM-18); права на потоки не нужны —
 * чужих потоков чтение не вернёт.
 */
export const MentorStreamsScreenDef = ScreenDef.define({
  name: 'mentorStreams',
  label: '📋 Мои потоки',
  description:
    'Потоки, которые человек ведёт как ментор: значок статуса и название в строке, фильтр одним выбором («набор и идёт» по умолчанию, завершённые, архив, все) и листание по 8. Строка открывает карточку потока, «➕ Создать поток» — мастер нового потока, виден ментору школы. «✍️ Написать отзывы» — когда открыт круг отзывов, где человек ментор; сервис отзывов не ответил — двери нет, а под списком строка об этом. Чужих потоков в списке нет.',
  hint: 'Потоки, которые ты ведёшь',
  params: v.strictObject({
    filter: v.optional(
      v.pipe(
        v.picklist(FILTERS),
        v.description(
          'Фильтр списка: live — набор и идёт, completed, archived, all; нет — live',
        ),
      ),
    ),
    page: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description('Номер страницы, с нуля; нет — первая'),
      ),
    ),
  }),
  reads: [ListStreamsUcDef, ListRoundsUcDef],
  data: v.object({
    hasReviews: v.pipe(
      v.boolean(),
      v.description(
        'Открыт круг отзывов, где человек ментор, — доступна «✍️ Написать отзывы»',
      ),
    ),
    reviewsSilent: silentFlag('открыты ли отзывы'),
    filter: v.pipe(
      v.picklist(FILTERS),
      v.description('Применённый фильтр: из адреса или live'),
    ),
    streams: v.pipe(
      v.array(
        v.object({
          streamId: F.uuid('потока строки'),
          label: v.pipe(
            v.string(),
            v.description('Подпись строки: значок статуса и название потока'),
          ),
        }),
      ),
      v.description(
        'Строки показанной страницы в порядке домена; нет потоков — пусто',
      ),
    ),
    page: index('Фактический номер страницы, с нуля'),
    pages: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Число страниц списка; не меньше одной'),
    ),
  }),
  actions: {
    open: {
      label: 'Открыть поток',
      description: 'Карточка потока из строки списка.',
      hint: 'Карточка потока: студенты, управление, описание',
      input: v.object({ streamId: F.uuid('потока из строки') }),
      row: { list: 'streams', key: 'streamId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    create: {
      label: '➕ Создать поток',
      description: 'Мастер нового потока с выбора модуля.',
      hint: 'Открыть набор на новый поток',
      to: (): readonly AnyScreenDef[] => [StreamModulePickScreenDef],
    },
    writeReviews: {
      label: '✍️ Написать отзывы',
      description:
        'Хаб отзывов: открытые окна, где ментор пишет отзывы студентам потока.',
      hint: 'Открыто окно отзывов — напиши о студентах своего потока',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
    live: {
      label: '🔵 Набор и идёт',
      description:
        'Потоки в наборе и идущие; скрыто, когда этот фильтр уже выбран.',
      hint: 'Показать потоки, которые набирают или идут',
    },
    completed: {
      label: '🟢 Завершённые',
      description: 'Завершённые потоки; скрыто, когда этот фильтр уже выбран.',
      hint: 'Показать завершённые потоки',
    },
    archived: {
      label: '⚫ Архив',
      description: 'Потоки в архиве; скрыто, когда этот фильтр уже выбран.',
      hint: 'Показать потоки в архиве',
    },
    all: {
      label: 'Все',
      description:
        'Все потоки независимо от статуса; скрыто, когда этот фильтр уже выбран.',
      hint: 'Показать все потоки',
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущая страница списка с тем же фильтром.',
      hint: 'Вернуться к предыдущим потокам',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующая страница списка с тем же фильтром.',
      hint: 'Показать следующие потоки',
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню и выбрать другой раздел',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    live: {
      label: 'Набор и идёт',
      description:
        'Фильтр по умолчанию: поток в наборе и идущий, «Набор и идёт» отключено.',
      params: {},
      data: {
        hasReviews: false,
        filter: 'live',
        streams: [
          { streamId: stream(1), label: '🟡 Fullstack JavaScript — осень' },
          { streamId: stream(2), label: '🔵 React с нуля — лето' },
        ],
        page: 0,
        pages: 1,
      },
    },
    completed: {
      label: 'Завершённые',
      description: 'Выбран фильтр «Завершённые»: одна строка.',
      params: { filter: 'completed' },
      data: {
        hasReviews: false,
        filter: 'completed',
        streams: [{ streamId: stream(3), label: '🟢 Основы Node.js — весна' }],
        page: 0,
        pages: 1,
      },
    },
    all: {
      label: 'Все, вторая страница',
      description:
        'Потоков больше восьми: вторая страница из трёх, доступны оба листания.',
      params: { filter: 'all', page: 1 },
      data: {
        hasReviews: false,
        filter: 'all',
        streams: [
          { streamId: stream(9), label: '⚫ Python для начинающих — зима' },
          { streamId: stream(10), label: '🟢 SQL за выходные — осень' },
        ],
        page: 1,
        pages: 3,
      },
    },
    empty: {
      label: 'Потоков нет',
      description:
        'Своих потоков пока нет: только «Создать поток», фильтры и главное меню.',
      params: {},
      data: {
        hasReviews: false,
        filter: 'live',
        streams: [],
        page: 0,
        pages: 1,
      },
    },
    reviewsSilent: {
      label: 'Отзывы не получены',
      description:
        'Сервис отзывов не ответил: список потоков на месте, двери «Написать отзывы» нет, под списком — «Отзывы: [данные не получены]».',
      params: {},
      data: {
        hasReviews: false,
        reviewsSilent: true,
        filter: 'live',
        streams: [
          { streamId: stream(1), label: '🟡 Fullstack JavaScript — осень' },
        ],
        page: 0,
        pages: 1,
      },
    },
    withReviews: {
      label: 'Открыто окно отзывов',
      description:
        'Открыто окно отзывов с адресатами: ещё «Написать отзывы» — вход в хаб отзывов.',
      params: {},
      data: {
        hasReviews: true,
        filter: 'live',
        streams: [
          { streamId: stream(1), label: '🟡 Fullstack JavaScript — осень' },
        ],
        page: 0,
        pages: 1,
      },
    },
  },
});
