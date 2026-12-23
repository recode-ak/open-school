import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { EnrollmentRequestsScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  type RequestSeed,
  refuse,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Код экрана «Заявки»: ждущие заявки потока из адреса — одно чтение
// `listEnrollmentRequests` (порядок домена, давние первыми, экран не
// сортирует; DOM-18, D-72), название потока — `getStream`. Листание по 8,
// номер за концом — последняя страница. Имена подавших — одно чтение
// `getUsersByIds` на показанную страницу; нет профиля или отказ чтения имён —
// «Студент», экран открыт. Отказ чтения заявок (не ментор, в том числе модератор)
// закрывает экран кодом домена. Пустой список — «К потоку», без автоперехода.
// Подпись строки — имя; момент подачи едет полем `requestedAt`, «имя — день»
// в зоне беседы собирает вид (`enrollment-requests.view.test.ts`).

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const PAGE_SIZE = 8;

type Row = {
  studentId: string;
  label: string;
  requestedAt: number;
  return?: true;
};
type Data = {
  streamTitle: string;
  total: number;
  requests: Row[];
  page: number;
  pages: number;
};

const requestOf = (i: number, extra: { name?: string | null } = {}) => ({
  studentId: `00000000-0000-4000-8000-0000000e${String(i).padStart(4, '0')}`,
  userId: `00000000-0000-4000-8000-0000000a${String(i + 100).padStart(4, '0')}`,
  requestedAt: Date.UTC(2026, 9, 5, 9, i),
  ...(extra.name === null ? {} : { name: extra.name ?? `Заявитель ${i}` }),
});

/** Заявки `1…count` в порядке домена. */
const many = (count: number): RequestSeed[] =>
  Array.from({ length: count }, (_, i) => requestOf(i + 1));

/** Ментор потока 1 (`canDecideRequests`) и его ждущие заявки. */
const world = (seeds: readonly RequestSeed[]) =>
  new StreamsWorld()
    .withStream(
      streamOf(1, {
        status: 'active',
        canManage: true,
        canDecideRequests: true,
      }),
    )
    .withRequests(STREAM, seeds);

const open = (kit: RuntimeKit, page?: number) =>
  kit.runtime.open(
    EnrollmentRequestsScreenDef.at({
      streamId: STREAM,
      ...(page === undefined ? {} : { page }),
    }),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const act = (screen: Opened, action: string, input?: object) =>
  screen.act({
    action,
    ...(input === undefined ? {} : { input }),
    revision: 1,
    trace,
  });

const askedIds = (calls: { input: unknown }[]) =>
  calls.flatMap((call) => (call.input as { userIds: string[] }).userIds);

const idsOf = (screen: Opened) =>
  dataOf(screen).requests.map((row) => row.studentId);

describe('заявки — данные и порядок', () => {
  test('3 заявки: название потока, total, одна страница, строки в порядке домена с именами', async () => {
    const screen = await open(world(many(3)).kit());

    expect(dataOf(screen)).toMatchObject({
      streamTitle: 'Поток 1',
      total: 3,
      page: 0,
      pages: 1,
    });
    expect(idsOf(screen)).toEqual(many(3).map((seed) => seed.studentId));
    dataOf(screen).requests.forEach((row, i) => {
      expect(row.label).toBe(`Заявитель ${i + 1}`);
    });
  });

  test('порядок — как отдал домен: экран не сортирует (позднейшая подача первой — так и показана)', async () => {
    const seeds = [requestOf(3), requestOf(1), requestOf(2)];

    const screen = await open(world(seeds).kit());

    expect(idsOf(screen)).toEqual(seeds.map((seed) => seed.studentId));
  });

  test('момент подачи — полем requestedAt строки, как отдал домен', async () => {
    const screen = await open(world(many(1)).kit());

    expect(dataOf(screen).requests[0]?.requestedAt).toBe(
      many(1)[0]?.requestedAt,
    );
  });

  test('чтения: заявки потока и поток — по одному разу', async () => {
    const kit = world(many(3)).kit();

    await open(kit);

    expect(
      callsOf(kit, 'listEnrollmentRequests').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
  });
});

describe('заявки — имена', () => {
  test('профиля нет — строка «Студент», экран открыт', async () => {
    const screen = await open(
      world([requestOf(1, { name: null }), requestOf(2)]).kit(),
    );

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).requests[0]?.label).toBe('Студент');
    expect(dataOf(screen).requests[1]?.label).toBe('Заявитель 2');
  });

  test('отказ чтения имён не закрывает экран: все строки «Студент»', async () => {
    const kit = world(many(2)).kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen).requests).toHaveLength(2);
    for (const row of dataOf(screen).requests) {
      expect(row.label).toBe('Студент');
    }
  });
});

describe('заявки — листание', () => {
  test('первая страница — 8 строк; последняя — остаток; total — всех', async () => {
    const first = await open(world(many(20)).kit());
    const last = await open(world(many(20)).kit(), 2);

    expect(idsOf(first)).toEqual(
      many(20)
        .slice(0, 8)
        .map((seed) => seed.studentId),
    );
    expect(idsOf(last)).toEqual(
      many(20)
        .slice(16)
        .map((seed) => seed.studentId),
    );
    expect(dataOf(last)).toMatchObject({ total: 20, page: 2, pages: 3 });
  });

  test('имена последней страницы — одним чтением, только по её строкам', async () => {
    const kit = world(many(20)).kit();

    await open(kit, 2);

    const named = callsOf(kit, 'getUsersByIds');
    expect(named).toHaveLength(1);
    expect(askedIds(named)).toEqual(
      many(20)
        .slice(16)
        .map((seed) => seed.userId),
    );
  });

  test('«◀️ Пред.» скрыта на первой, «След. ▶️» — на последней; на средней обе; при одной странице обеих нет', async () => {
    const first = await open(world(many(20)).kit());
    const middle = await open(world(many(20)).kit(), 1);
    const last = await open(world(many(20)).kit(), 2);
    const single = await open(world(many(3)).kit());

    expect(actionNames(first)).toContain('next');
    expect(actionNames(first)).not.toContain('prev');
    expect(actionNames(middle)).toEqual(
      expect.arrayContaining(['prev', 'next']),
    );
    expect(actionNames(last)).toContain('prev');
    expect(actionNames(last)).not.toContain('next');
    expect(actionNames(single)).not.toContain('prev');
    expect(actionNames(single)).not.toContain('next');
  });

  test('«След. ▶️» и «◀️ Пред.» — соседняя страница того же потока; первая страница — без page в адресе', async () => {
    const screen = await open(world(many(20)).kit(), 1);

    const next = await act(screen, 'next');
    const prev = await act(screen, 'prev');

    expect(next).toEqual(
      movedTo('enrollmentRequests', { streamId: STREAM, page: 2 }),
    );
    expect(prev).toEqual(movedTo('enrollmentRequests', { streamId: STREAM }));
  });
});

describe('заявки — переходы', () => {
  test('строка списка — действие open с ключом записи-заявки; переход на экран заявки с потоком и записью', async () => {
    const screen = await open(world(many(3)).kit());
    const row = screen.view().actions.find((action) => action.name === 'open');

    expect(row?.rows?.map((one) => one.value)).toEqual(
      many(3).map((seed) => seed.studentId),
    );
    const outcome = await act(screen, 'open', {
      studentId: many(3)[1]?.studentId,
    });

    expect(outcome).toEqual(
      movedTo('enrollmentRequest', {
        streamId: STREAM,
        studentId: many(3)[1]?.studentId,
      }),
    );
  });

  test('SC-5 п. 5. просьба вернуться среди заявок: строка с признаком return, открывает экран просьбы', async () => {
    const back = {
      ...requestOf(9),
      return: { leftAt: Date.UTC(2026, 10, 12, 5) },
    };
    const screen = await open(world([requestOf(1), back]).kit());

    expect(dataOf(screen).requests).toEqual([
      {
        studentId: requestOf(1).studentId,
        label: 'Заявитель 1',
        requestedAt: requestOf(1).requestedAt,
      },
      {
        studentId: back.studentId,
        label: 'Заявитель 9',
        requestedAt: back.requestedAt,
        return: true,
      },
    ]);
    const outcome = await act(screen, 'open', { studentId: back.studentId });

    expect(outcome).toEqual(
      movedTo('returnRequest', { streamId: STREAM, studentId: back.studentId }),
    );
  });

  test('«⬅️ К потоку» — карточка этого потока', async () => {
    const screen = await open(world(many(3)).kit());

    expect(await act(screen, 'toStream')).toEqual(
      movedTo('streamCard', { streamId: STREAM }),
    );
  });
});

describe('заявки — пусто и отказы', () => {
  test('заявок нет: total 0, строк нет, одна страница; остаётся только «К потоку», автоперехода нет', async () => {
    const screen = await open(world([]).kit());

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).toMatchObject({
      streamTitle: 'Поток 1',
      total: 0,
      requests: [],
      page: 0,
      pages: 1,
    });
    expect(actionNames(screen)).toEqual(['toStream']);
  });
});
