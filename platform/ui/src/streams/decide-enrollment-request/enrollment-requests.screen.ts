import {
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ReturnRequestScreenDef } from '../decide-return-request/return-request.screen';
import { LONG_STUDENT_NAME } from '../shared/inactivity-data';
import { RETURN_REQUEST_EXAMPLE } from '../shared/return-request-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { EnrollmentRequestScreenDef } from './enrollment-request.screen';

/** Поток примеров. */
const STREAM = '00000000-0000-4000-8000-0000000b0001';

/** Название потока примеров. */
const TITLE = 'Fullstack JavaScript — осень';

/** Запись-заявка примеров по номеру. */
const record = (i: number): string =>
  `00000000-0000-4000-8000-0000000e${String(i).padStart(4, '0')}`;

/** Момент подачи примера: 5 октября 2026, 09:00 UTC плюс `i` минут. */
const at = (i: number): number => Date.UTC(2026, 9, 5, 9, i);

/** Имена заявителей первой страницы примеров. */
const NAMES = [
  'Алия Студентова',
  'Бауыржан Ахметов',
  'Динара Сейтова',
  'Ерлан Маратов',
  'Жанна Ибраева',
  'Закир Омаров',
  'Айдос Нурлан',
  'Мадина Касым',
] as const;

/** Строка заявки примера: номер записи и подпись-имя. */
const row = (i: number, label: string) => ({
  studentId: record(i),
  label,
  requestedAt: at(i),
});

/** Целое от нуля. */
const count = (about: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(about));

/**
 * «Заявки» с карточки потока: ждущие заявки в идущий поток и просьбы ушедших
 * вернуться (строка «↩️ имя — дата», экран просьбы), давние первыми,
 * по 8 на странице. Список и порядок отдаёт `ListEnrollmentRequestsUcDef`,
 * имена — одно чтение `GetUsersByIdsUcDef` на показанную страницу; экран их
 * не пересчитывает (DOM-18). Не-ментору чтение заявок отказывает — экран
 * закрыт отказом домена. Параметры адреса недоверены.
 */
export const EnrollmentRequestsScreenDef = ScreenDef.define({
  name: 'enrollmentRequests',
  label: '📨 Заявки',
  description:
    'Ждущие заявки в идущий поток: название потока, число заявок и по 8 строк «имя — дата подачи», давние первыми. Строка открывает заявку, «⬅️ К потоку» — карточку; пустой список — слова «Заявок нет» без автоперехода.',
  hint: 'Кто просится в идущий поток',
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
  reads: [GetStreamUcDef, ListEnrollmentRequestsUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    total: count('Всего ждущих заявок в потоке'),
    requests: v.pipe(
      v.array(
        v.object({
          studentId: F.uuid('записи-заявки строки'),
          label: v.pipe(
            v.string(),
            v.description('Имя заявителя; профиля нет — «Студент»'),
          ),
          requestedAt: F.timestamp('подачи заявки'),
          return: v.optional(
            F.boolean(
              'Просьба ушедшего вернуться, а не заявка: строка ведёт на экран просьбы',
            ),
          ),
        }),
      ),
      v.description(
        'Строки показанной страницы в порядке домена; заявок нет — пусто',
      ),
    ),
    page: count('Фактический номер страницы, с нуля'),
    pages: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(1),
      v.description('Число страниц списка; не меньше одной'),
    ),
  }),
  actions: {
    open: {
      label: 'Открыть заявку',
      description:
        'Заявка или просьба вернуться из строки списка: принять или отклонить с причиной; просьба — экран просьбы (сторис `decideReturnRequest`).',
      hint: 'Реши, принять ли заявку',
      input: v.object({ studentId: F.uuid('записи-заявки из строки') }),
      row: { list: 'requests', key: 'studentId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [
        EnrollmentRequestScreenDef,
        ReturnRequestScreenDef,
      ],
    },
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущая страница списка.',
      hint: 'Вернуться к предыдущим заявкам',
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующая страница списка.',
      hint: 'Показать следующие заявки',
    },
    toStream: {
      label: '⬅️ К потоку',
      description: 'Возврат на карточку потока.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  examples: {
    page1: {
      label: 'Первая страница',
      description:
        'Заявок больше восьми: первая страница из двух, доступно «След. ▶️».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        total: 11,
        requests: NAMES.map((name, i) => row(i + 1, name)),
        page: 0,
        pages: 2,
      },
    },
    last: {
      label: 'Последняя страница',
      description: 'Вторая страница из двух: остаток списка, доступно «Пред.».',
      params: { streamId: STREAM, page: 1 },
      data: {
        streamTitle: TITLE,
        total: 11,
        requests: [
          row(9, 'Нурсултан Беков'),
          row(10, 'Ольга Петрова'),
          row(11, 'Руслан Жаков'),
        ],
        page: 1,
        pages: 2,
      },
    },
    single: {
      label: 'Одна заявка',
      description: 'Одна страница: листания нет.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        total: 1,
        requests: [row(1, 'Алия Студентова')],
        page: 0,
        pages: 1,
      },
    },
    withReturn: {
      label: 'Заявка и просьба вернуться',
      description:
        'Просьба ушедшего вернуться — строкой «↩️ имя — дата» среди заявок, давние первыми.',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        total: 2,
        requests: [
          {
            studentId: RETURN_REQUEST_EXAMPLE.studentId,
            label: RETURN_REQUEST_EXAMPLE.name,
            requestedAt: RETURN_REQUEST_EXAMPLE.requestedAt,
            return: true,
          },
          {
            ...row(2, 'Бауыржан Ахметов'),
            requestedAt: RETURN_REQUEST_EXAMPLE.requestedAt + 24 * 60 * 60_000,
          },
        ],
        page: 0,
        pages: 1,
      },
    },
    noName: {
      label: 'Без профиля',
      description: 'Профиля заявителя нет — подпись «Студент».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        total: 2,
        requests: [row(1, 'Студент'), row(2, 'Бауыржан Ахметов')],
        page: 0,
        pages: 1,
      },
    },
    longest: {
      label: 'Худший случай длины',
      description:
        'Восемь строк с самым длинным именем: проверка лимитов сообщения и подписи кнопки (CH-01).',
      params: { streamId: STREAM },
      data: {
        streamTitle:
          'Fullstack JavaScript — осенний поток для начинающих с нуля: вечерняя группа, разбор домашних заданий и менторские созвоны каждую неделю',
        total: 40,
        requests: Array.from({ length: 8 }, (_, i) =>
          row(i + 1, LONG_STUDENT_NAME),
        ),
        page: 0,
        pages: 5,
      },
    },
    empty: {
      label: 'Заявок нет',
      description: 'Список пуст: слова «Заявок нет» и только «⬅️ К потоку».',
      params: { streamId: STREAM },
      data: {
        streamTitle: TITLE,
        total: 0,
        requests: [],
        page: 0,
        pages: 1,
      },
    },
  },
});
