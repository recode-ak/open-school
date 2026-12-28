import { describe, expect, test } from 'bun:test';
import {
  GetStudentProgressUcDef,
  ReinstateStudentUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReturnRequestScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  refuse,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Экран просьбы ушедшего вернуться — из «📨 Заявки» ментора: просьба — в
// списке `listEnrollmentRequests` (есть с `return` — ждёт; нет — решена или
// адрес чужой), попросившийся с ником — `getUsersByIds`,
// как ушёл и прогресс — `getStudentProgress`, «сколько ждёт» — полные дни по зоне места от подачи
// до часов кода. Не-ментору чтение списка отказывает — экран закрыт.
// «Принять» — `reinstateStudent` за подтверждением, «Отклонить» — причина;
// после решения — список заявок; гонка — экран перечитан.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const RECORD = '00000000-0000-4000-8000-0000000e0888';
const PERSON = '00000000-0000-4000-8000-0000000a0888';
const NAME = 'Тимур Ахметов';
const LEFT_AT = Date.UTC(2026, 10, 12, 5);
const DECLINED_AT = Date.UTC(2026, 11, 3, 5);
/** Просьба: 14.12.2026 05:00 UTC (10:00 в Asia/Oral). */
const REQUESTED_AT = Date.UTC(2026, 11, 14, 5);
/** Часы: 16.12.2026 01:00 по Asia/Oral — два дня по зоне места. */
const NOW = Date.UTC(2026, 11, 15, 20);

const world = (lastDecline?: { at: number; reason: string }) =>
  new StreamsWorld()
    .withStream(
      streamOf(1, {
        status: 'active',
        isEnrolling: false,
        canManage: true,
        canDecideRequests: true,
        canReinstate: true,
      }),
    )
    .withRequests(STREAM, [
      {
        studentId: RECORD,
        userId: PERSON,
        requestedAt: REQUESTED_AT,
        name: NAME,
        return: {
          leftAt: LEFT_AT,
          ...(lastDecline === undefined ? {} : { lastDecline }),
        },
      },
    ])
    .withOwnProgress(7, 20, 'platform')
    .withNow(NOW);

const person = () => ({ uuid: PERSON, name: NAME });

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    ReturnRequestScreenDef.at({ streamId: STREAM, studentId: RECORD }),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

describe('экран просьбы вернуться — данные', () => {
  test('ждущая просьба: поток, человек, как и когда ушёл, прогресс, сколько ждёт; «Принять», «Отклонить», «Профиль»', async () => {
    const kit = world().kit();

    const screen = await open(kit);

    expect(screen.view().data).toEqual({
      streamTitle: 'Поток 1',
      person: person(),
      left: { how: 'lapsed', at: LEFT_AT },
      progress: { completed: 7, total: 20 },
      waiting: { days: 2, since: REQUESTED_AT },
      pending: true,
    });
    expect(actionNames(screen)).toEqual(['approve', 'decline', 'profile']);
    expect(callsOf(kit, 'getStudentProgress')).toEqual([{ studentId: RECORD }]);
  });

  test('подана сегодня по зоне места — 0 дней', async () => {
    const screen = await open(
      world()
        .withNow(REQUESTED_AT + 3_600_000)
        .kit(),
    );

    expect(screen.view().data).toMatchObject({
      waiting: { days: 0, since: REQUESTED_AT },
    });
  });

  test('О-2. прошлый отказ — дата и причина', async () => {
    const screen = await open(
      world({ at: DECLINED_AT, reason: 'Поток ушёл вперёд' }).kit(),
    );

    expect(screen.view().data).toMatchObject({
      lastDecline: { at: DECLINED_AT, reason: 'Поток ушёл вперёд' },
    });
  });

  test('прогресс не прочитался — без прогресса, уход нейтрально', async () => {
    const seeded = world();
    seeded.ownProgress = undefined;

    const screen = await open(seeded.kit());

    expect(screen.view().data).toMatchObject({ left: { how: 'other' } });
    expect('progress' in (screen.view().data as object)).toBe(false);
  });

  test('профиля нет — человека нет, «Профиль» скрыт', async () => {
    const seeded = world();
    seeded.requests.set(STREAM, [
      {
        studentId: RECORD,
        userId: PERSON,
        requestedAt: REQUESTED_AT,
        return: { leftAt: LEFT_AT },
      },
    ]);

    const screen = await open(seeded.kit());

    expect('person' in (screen.view().data as object)).toBe(false);
    expect(actionNames(screen)).toEqual(['approve', 'decline']);
  });

  test('просьбы нет в списке (решена или чужой адрес): только итог, действий нет', async () => {
    const seeded = world();
    seeded.requests.set(STREAM, []);

    const screen = await open(seeded.kit());

    expect(screen.view().data).toEqual({
      streamTitle: 'Поток 1',
      pending: false,
    });
    expect(actionNames(screen)).toEqual([]);
  });

  test('заявка с тем же id, а не просьба — как решённая', async () => {
    const seeded = world();
    seeded.requests.set(STREAM, [
      { studentId: RECORD, userId: PERSON, requestedAt: REQUESTED_AT },
    ]);

    const screen = await open(seeded.kit());

    expect(screen.view().data).toMatchObject({ pending: false });
  });

  test('не ментор: чтение списка отказывает — экран закрыт', async () => {
    const seeded = new StreamsWorld().withStream(
      streamOf(1, { status: 'active', isEnrolling: false }),
    );

    const screen = await open(seeded.kit());

    expect(screen.view().status).toBe('refused');
  });

  test('polis молчит о прогрессе — отказ, а не «ушёл» без подробностей', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      GetStudentProgressUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect((await open(kit)).view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  test('прочий отказ прогресса — экран без него, уход нейтрально', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      GetStudentProgressUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const { data } = (await open(kit)).view();

    expect(data).toMatchObject({ left: { how: 'other' }, pending: true });
    expect(data).not.toHaveProperty('progress');
  });
});

describe('экран просьбы вернуться — решения', () => {
  test('«Принять» — подтверждение, затем reinstateStudent и список заявок', async () => {
    const kit = world().kit();
    const screen = await open(kit);

    const asked = await screen.act({ action: 'approve', revision: 1, trace });
    const done = await screen.act({
      action: 'approve',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'reinstateStudent')).toEqual([
      { streamId: STREAM, studentId: RECORD },
    ]);
    expect(done).toEqual(movedTo('enrollmentRequests', { streamId: STREAM }));
  });

  test('«Отклонить» с причиной — declineReturnRequest, список заявок', async () => {
    const kit = world().kit();
    const screen = await open(kit);

    const done = await screen.act({
      action: 'decline',
      input: { reason: 'Поток ушёл вперёд' },
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'declineReturnRequest')).toEqual([
      { streamId: STREAM, studentId: RECORD, reason: 'Поток ушёл вперёд' },
    ]);
    expect(done).toEqual(movedTo('enrollmentRequests', { streamId: STREAM }));
  });

  test('«Профиль» — профиль попросившегося', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({ action: 'profile', revision: 1, trace });

    expect(outcome).toEqual(movedTo('profile', { userId: PERSON }));
  });

  test.each([
    StudentErrors.NOT_ABANDONED.make(),
    StudentErrors.NOT_FOUND.make(),
    StudentErrors.RETURN_CLOSED.make(),
  ])('гонка «Принять» $code — экран перечитан', async (error) => {
    const seeded = world();
    const kit = seeded.kit();
    kit.ucs.answer(ReinstateStudentUcDef, refuse(error));
    const screen = await open(kit);
    seeded.requests.set(STREAM, []);

    const outcome = await screen.act({
      action: 'approve',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(actionNames(screen)).toEqual([]);
  });

  test('гонка «Отклонить» RETURN_NOT_PENDING — экран перечитан', async () => {
    const seeded = world();
    const kit = seeded.kit();
    const screen = await open(kit);
    seeded.requests.set(STREAM, []);

    const outcome = await screen.act({
      action: 'decline',
      input: { reason: 'Рано' },
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
  });

  test('отказ чтения профилей — экран без человека', async () => {
    const seeded = world();
    seeded.namesRefusedFor.add(PERSON);

    const screen = await open(seeded.kit());

    expect(screen.view().status).toBe('ready');
    expect('person' in (screen.view().data as object)).toBe(false);
  });
});

describe('экран просьбы вернуться — ник из Telegram', () => {
  const NICK = 'timur_a';
  const withNick = () => world().withNick(PERSON, NICK);

  test('попросившийся — с ником, одним чтением', async () => {
    const kit = withNick().kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      person: { uuid: PERSON, name: NAME, nick: 'timur_a' },
    });
    expect(callsOf(kit, 'getUsersByIds')).toEqual([{ userIds: [PERSON] }]);
  });

  test('просьба решена — людей не спрашивают', async () => {
    const seeded = withNick();
    seeded.requests.set(STREAM, []);
    const kit = seeded.kit();

    await open(kit);

    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
  });
});
