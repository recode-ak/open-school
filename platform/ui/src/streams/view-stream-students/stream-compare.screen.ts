import {
  GetStreamProgressUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudentCardScreenDef } from './student-card.screen';

/** Поток примеров. */
const STREAM = '00000000-0000-4000-8000-0000000b0001';

/** Название потока примеров. */
const TITLE = 'Fullstack JavaScript — осень';

/** Сводка примеров: сколько студентов и сколько выбыли. */
const summary = (total: number, left = 0) => ({ total, left });

/** Значок легенды примеров: положение и его значок. */
const mark = (standing: string, symbol: string) => ({ mark: symbol, standing });

const CRITICAL = mark('critical', '🛑');
const AWAITING = mark('awaiting_outcome', '⏳');
const LAGGING = mark('lagging', '⚠️');
const ON_TRACK = mark('on_track', '🏃');
const PAUSED = mark('paused', '⏸');
const PASSED = mark('passed', '✅');
const NOT_MASTERED = mark('not_mastered', '🟡');
const UNFINISHED = mark('unfinished', '❌');
const LEFT = mark('left', '🚫');

/** Имя в подписи строки примеров длиной 44 знака — худший случай. */
const LONGEST_LABEL = '🏃 Константин Александрович Вымышленн… — 100%';

/** Сортировки таблицы: по состоянию, по прогрессу, по последнему занятию. */
const SORTS = ['standing', 'progress', 'activity'] as const;

/**
 * Заметка к строке: без занятий — дни и пометка, что в простое была пауза;
 * на паузе — её последний день; или «ждёт итога».
 */
const idle = (days: number, afterPause?: true) => ({
  kind: 'idle',
  days,
  ...(afterPause === undefined ? {} : { afterPause }),
});
const paused = (lastDay: string) => ({ kind: 'paused', lastDay });
const AWAITS = { kind: 'awaitsOutcome' };

/** Строка таблицы: значок, подпись до 44 знаков и необязательная заметка. */
const row = (
  label: string,
  note?: { kind: string; days?: number; afterPause?: true; lastDay?: string },
) => ({
  label,
  ...(note === undefined ? {} : { note }),
});

/** Полная страница примера «вторая страница»: двадцать строк, все значки и заметки. */
const PAGED_ROWS = [
  row('🛑 Константин Александрович Вымышленн… — 12%', idle(14)),
  row('🛑 Анастасия Владимировна Образцова — 8%', idle(11)),
  row('⏳ Мухамедкали Нурсултанович Примеров — 100%', AWAITS),
  row('⏳ Гульнара Бахытжановна Условная — 100%', AWAITS),
  row('⚠️ Жансая Темиртасовна Вымышленная — 35%', idle(4)),
  row('⚠️ Ерболат Кайратович Студентов — 41%', idle(5)),
  row('⚠️ Айгерим Сериковна Примерова — 29%'),
  row('🏃 Данияр Маратович Сеитов — 55%'),
  row('🏃 Алия Нурлановна Сеитова — 54%'),
  row('🏃 Берик Асетович Студентов — 53%'),
  row('🏃 Дана Ержановна Вымышленная — 52%'),
  row('🏃 Мирас Талгатович Условный — 51%'),
  row('🏃 Жанар Касымовна Образцова — 50%'),
  row('🏃 Арман Болатович Примеров — 49%'),
  row('✅ Айдана Мейрамовна Тестова — 100%'),
  row('✅ Нурлан Бекович Проверкин — 100%'),
  row('🟡 Томирис Алмасовна Примерная — 100%'),
  row('❌ Руслан Эдуардович Образцов — 64%'),
  row('🚫 Ержан Сагынтаевич Вымышленный — 40%'),
  row('🚫 Камила Дастановна Условная — 22%'),
];

/**
 * Сравнение студентов потока: таблица текстом, строка — студент со значком
 * положения и процентом, у кого без занятий, на паузе или ждёт итога —
 * заметка. Сортировка
 * (`sort`: по состоянию, по прогрессу, по последнему занятию) и фильтр
 * выбывших — в адресе; сортирует код по полям ответа домена, до страниц.
 * Кнопок на студента нет.
 */
export const StreamCompareScreenDef = ScreenDef.define({
  name: 'streamCompare',
  label: '📋 Сравнение студентов',
  description:
    'Таблица студентов потока: значок положения, имя и процент прогресса, заметка — дни без занятий (после паузы в простое — «не считая паузы»), последний день паузы у студента на паузе или ожидание итога; три сортировки (по состоянию, по прогрессу, по последнему занятию), легенда значков показанной страницы, листание по 20 и переключатель выбывших. Кнопок на студента нет, «К студентам» ведёт на карточку. Видят все.',
  hint: 'Сравни студентов потока в одной таблице',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    sort: v.optional(
      v.pipe(
        v.picklist(SORTS),
        v.description(
          'Сортировка: по состоянию (порядок домена), по прогрессу, по последнему занятию; нет — по состоянию',
        ),
      ),
    ),
    showLeft: v.optional(
      v.pipe(
        v.boolean(),
        v.description('Показать выбывших студентов; нет — скрыты'),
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
  reads: [GetStreamUcDef, GetStreamProgressUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    summary: v.pipe(
      v.object({
        total: v.pipe(
          v.number(),
          v.integer(),
          v.minValue(0),
          v.description('Студентов в потоке'),
        ),
        left: v.pipe(
          v.number(),
          v.integer(),
          v.minValue(0),
          v.description('Выбыли'),
        ),
      }),
      v.description(
        'Сколько студентов в потоке и сколько выбыли, не по фильтру',
      ),
    ),
    sort: v.pipe(v.picklist(SORTS), v.description('Применённая сортировка')),
    students: v.pipe(
      v.array(
        v.object({
          label: v.pipe(
            v.string(),
            v.description(
              'Готовая подпись: значок положения, имя и процент, до 44 знаков',
            ),
          ),
          note: v.optional(
            v.pipe(
              v.object({
                kind: v.pipe(
                  v.picklist(['idle', 'paused', 'awaitsOutcome']),
                  v.description(
                    'Заметка: без занятий, на паузе или ждёт итога',
                  ),
                ),
                days: v.optional(F.int('Дней без занятий; есть у idle')),
                afterPause: v.pipe(
                  v.optional(v.literal(true)),
                  v.description(
                    'В нынешнем простое была пауза — дни без неё; есть только у idle',
                  ),
                ),
                lastDay: v.optional(
                  F.string(
                    'Последний день паузы — ГГГГ-ММ-ДД дня школы; есть только у paused',
                  ),
                ),
              }),
              v.description('Заметка к строке; нет — внимания не требуется'),
            ),
          ),
        }),
      ),
      v.description(
        'Строки показанной страницы в порядке сортировки; пусто — студентов нет или все выбывшие скрыты',
      ),
    ),
    legend: v.pipe(
      v.array(
        v.object({
          mark: v.pipe(v.string(), v.description('Значок строки')),
          standing: v.pipe(
            v.picklist([
              'critical',
              'awaiting_outcome',
              'lagging',
              'on_track',
              'paused',
              'passed',
              'not_mastered',
              'unfinished',
              'left',
            ]),
            v.description('Положение, которое обозначает значок'),
          ),
        }),
      ),
      v.description(
        'Значки показанной страницы без повторов, в порядке таблицы; слова к ним — представление; строк нет — пусто',
      ),
    ),
    page: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Фактический номер страницы, с нуля'),
    ),
    pages: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Число страниц показанного списка; не меньше одной'),
    ),
  }),
  actions: {
    sortStanding: {
      label: '↕️ По состоянию',
      description: 'Порядок домена; текущая сортировка скрыта.',
      hint: 'Сначала тем, кому внимание нужнее',
    },
    sortProgress: {
      label: '📈 По прогрессу',
      description: 'Процент прогресса по убыванию; текущая сортировка скрыта.',
      hint: 'Сначала продвинувшиеся дальше всех',
    },
    sortActivity: {
      label: '📅 По последнему занятию',
      description:
        'Не начавшие и давно не занимавшиеся выше; итоги и выбывшие в конце; текущая сортировка скрыта.',
      hint: 'Сначала те, кто давно не занимался',
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущая страница с той же сортировкой и фильтром.',
      hint: 'Вернуться к предыдущим студентам',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующая страница с той же сортировкой и фильтром.',
      hint: 'Показать следующих студентов',
    },
    showLeft: {
      label: '🚪 Показать выбывших',
      description: 'Таблица вместе с выбывшими; страница сбрасывается.',
      hint: 'Посмотреть и тех, кто выбыл из потока',
    },
    hideLeft: {
      label: '🙈 Скрыть выбывших',
      description: 'Таблица без выбывших; страница сбрасывается.',
      hint: 'Убрать выбывших из таблицы',
    },
    toStudents: {
      label: '⬅️ К студентам',
      description: 'Возврат к карточке студентов с тем же фильтром.',
      hint: 'Вернуться к карточке студента',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
  },
  examples: {
    standing: {
      label: 'По состоянию',
      description:
        'Порядок домена: заметки у долго без занятий (в простое была пауза — «не считая паузы»), без занятий, на паузе (по 27 мая) и ожидающих итога; на паузе — после идущих в темпе; выбывших нет.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        summary: summary(6),
        sort: 'standing',
        students: [
          { label: '🛑 Берик Студентов — 12%', note: idle(10, true) },
          { label: '⏳ Ерлан Примеров — 100%', note: AWAITS },
          { label: '⚠️ Дана Вымышленная — 35%', note: idle(4) },
          { label: '🏃 Алия Сеитова — 70%' },
          { label: '⏸ Марина Ким — 40%', note: paused('2026-05-27') },
          { label: '✅ Жанар Образцова — 100%' },
        ],
        legend: [CRITICAL, AWAITING, LAGGING, ON_TRACK, PAUSED, PASSED],
        page: 0,
        pages: 1,
      },
    },
    progress: {
      label: 'По прогрессу',
      description: 'Процент по убыванию, равные — в порядке домена.',
      params: { streamId: STREAM, sort: 'progress' },
      data: {
        streamTitle: TITLE,
        summary: summary(4),
        sort: 'progress',
        students: [
          { label: '✅ Жанар Образцова — 100%' },
          { label: '🏃 Алия Сеитова — 70%' },
          { label: '⚠️ Дана Вымышленная — 35%', note: idle(4) },
          { label: '🛑 Берик Студентов — 12%', note: idle(10) },
        ],
        legend: [CRITICAL, LAGGING, ON_TRACK, PASSED],
        page: 0,
        pages: 1,
      },
    },
    activity: {
      label: 'По последнему занятию',
      description:
        'Не начавшие и давно не занимавшиеся — выше; итоги и выбывшие — в конце.',
      params: { streamId: STREAM, sort: 'activity', showLeft: true },
      data: {
        streamTitle: TITLE,
        summary: summary(5, 1),
        sort: 'activity',
        students: [
          { label: '🏃 Мирас Условный — 0%' },
          { label: '🛑 Берик Студентов — 12%', note: idle(10) },
          { label: '🏃 Алия Сеитова — 70%' },
          { label: '✅ Жанар Образцова — 100%' },
          { label: '🚫 Ерлан Примеров — 40%' },
        ],
        legend: [CRITICAL, ON_TRACK, PASSED, LEFT],
        page: 0,
        pages: 1,
      },
    },
    paged: {
      label: 'Вторая страница',
      description:
        'Студентов больше сорока: средняя страница из трёх полна — двадцать строк с длинными именами, заметками и легендой всех значков; доступны оба листания.',
      params: { streamId: STREAM, page: 1, showLeft: true },
      data: {
        streamTitle: TITLE,
        summary: summary(45, 2),
        sort: 'standing',
        students: PAGED_ROWS,
        legend: [
          CRITICAL,
          AWAITING,
          LAGGING,
          ON_TRACK,
          PASSED,
          NOT_MASTERED,
          UNFINISHED,
          LEFT,
        ],
        page: 1,
        pages: 3,
      },
    },
    leftShown: {
      label: 'Выбывшие показаны',
      description:
        'Фильтр включён: выбывшие в таблице со значком 🚫, доступно «Скрыть выбывших».',
      params: { streamId: STREAM, showLeft: true },
      data: {
        streamTitle: TITLE,
        summary: summary(4, 1),
        sort: 'standing',
        students: [
          { label: '🛑 Берик Студентов — 12%', note: idle(10) },
          { label: '🏃 Алия Сеитова — 70%' },
          { label: '🏃 Дана Вымышленная — 65%' },
          { label: '🚫 Ерлан Примеров — 40%' },
        ],
        legend: [CRITICAL, ON_TRACK, LEFT],
        page: 0,
        pages: 1,
      },
    },
    longest: {
      label: 'Самое длинное',
      description:
        'Длинное имя усечено так, чтобы подпись уложилась в 44 знака и процент остался.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        summary: summary(1),
        sort: 'standing',
        students: [{ label: LONGEST_LABEL }],
        legend: [ON_TRACK],
        page: 0,
        pages: 1,
      },
    },
    allLeft: {
      label: 'Все выбыли',
      description:
        'Все студенты выбыли и скрыты: строк нет, доступно «Показать выбывших».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        summary: summary(3, 3),
        sort: 'standing',
        students: [],
        legend: [],
        page: 0,
        pages: 1,
      },
    },
    empty: {
      label: 'Студентов нет',
      description: 'В потоке пока нет студентов: только «К студентам».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        summary: summary(0),
        sort: 'standing',
        students: [],
        legend: [],
        page: 0,
        pages: 1,
      },
    },
  },
});
