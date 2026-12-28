import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReturnRequestConfirmScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  RETURN_AT,
  refuse,
  STUDENT_RECORD,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Код подтверждения просьбы вернуться: своя запись — `getStudentInStream`;
// кнопка просьбы — только у ушедшей записи без ждущей просьбы (адрес — id
// записи). «Попроситься обратно» шлёт `requestReturn` и ведёт на «Просьба
// отправлена»; отказы гонки (уже ждёт, поток не идёт, уже вернули) —
// заметкой текстом отказа домена, экран перечитан. Правила просьбы — домен.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

const running = () =>
  new StreamsWorld().withStream(
    streamOf(1, { status: 'active', isEnrolling: false }),
  );

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    ReturnRequestConfirmScreenDef.at({ streamId: STREAM }),
    RuntimeKit.options(subjectContext()),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const press = (screen: Opened) =>
  screen.act({ action: 'request', revision: 1, trace });

describe('подтверждение просьбы вернуться — данные', () => {
  test('ушедшая запись без просьбы: id записи в данных, «Попроситься обратно» и «К потоку»', async () => {
    const screen = await open(running().withLeftRecord(STREAM, 'self').kit());

    expect(screen.view().data).toEqual({ studentId: STUDENT_RECORD });
    expect(actionNames(screen)).toEqual(['request', 'toStream']);
  });

  test('после отказа по прошлой просьбе — кнопка есть', async () => {
    const screen = await open(
      running()
        .withLeftRecord(STREAM, 'platform', {
          lastDecline: { at: RETURN_AT, reason: 'Рано' },
        })
        .kit(),
    );

    expect(actionNames(screen)).toContain('request');
  });

  // Вход по старой кнопке сообщения (V2 ревью Ф2): просить не о чем —
  // состояние строкой карточки, только «К потоку».
  test('просьба уже ждёт: дата подачи, кнопки просьбы нет', async () => {
    const screen = await open(
      running().withLeftRecord(STREAM, 'self', { pendingAt: RETURN_AT }).kit(),
    );

    expect(screen.view().data).toEqual({ pendingAt: RETURN_AT });
    expect(actionNames(screen)).toEqual(['toStream']);
  });

  test.each(['completed', 'archived'] as const)(
    'поток %s: как ушёл — для строки «вернуться нельзя», кнопки нет',
    async (status) => {
      const screen = await open(
        new StreamsWorld()
          .withStream(streamOf(1, { status, isEnrolling: false }))
          .withLeftRecord(STREAM, 'platform')
          .kit(),
      );

      expect(screen.view().data).toEqual({ closed: { how: 'lapsed' } });
      expect(actionNames(screen)).toEqual(['toStream']);
    },
  );

  test('запись снова учится: признак, кнопки нет', async () => {
    const screen = await open(running().withRecord(STREAM, 'active').kit());

    expect(screen.view().data).toEqual({ studying: true });
    expect(actionNames(screen)).toEqual(['toStream']);
  });

  test.each([
    [
      'выпускник',
      (world: StreamsWorld) => world.withRecord(STREAM, 'advanced'),
    ],
    ['записи нет', (world: StreamsWorld) => world],
  ])('%s: данных нет, кнопки просьбы нет', async (_, seed) => {
    const screen = await open(seed(running()).kit());

    expect(screen.view().data).toEqual({});
    expect(actionNames(screen)).toEqual(['toStream']);
  });

  test('отказ чтения потока: просьба доступна — поток проверит домен', async () => {
    const kit = running().withLeftRecord(STREAM, 'self').kit();
    kit.ucs.answer(
      GetStreamUcDef,
      refuse(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    const screen = await open(kit);

    expect(screen.view().data).toEqual({ studentId: STUDENT_RECORD });
  });

  test('polis молчит о потоке — отказ: просьба всё равно не дойдёт', async () => {
    const kit = running().withLeftRecord(STREAM, 'self').kit();
    kit.ucs.answer(
      GetStreamUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect((await open(kit)).view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });
});

describe('подтверждение просьбы вернуться — действия', () => {
  test('«Попроситься обратно» — requestReturn с потоком и своей записью, переход на «Просьба отправлена»', async () => {
    const kit = running().withLeftRecord(STREAM, 'self').kit();
    const screen = await open(kit);

    const outcome = await press(screen);

    expect(
      kit.ucs.calls
        .filter((call) => call.uc === 'requestReturn')
        .map((call) => call.input),
    ).toEqual([{ streamId: STREAM, studentId: STUDENT_RECORD }]);
    expect(outcome).toEqual(movedTo('returnRequestSent', { streamId: STREAM }));
  });

  test('«К потоку» — карточка потока', async () => {
    const screen = await open(running().withLeftRecord(STREAM, 'self').kit());

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });

  test('отказ RETURN_PENDING: заметка текстом отказа, экран перечитан — кнопки нет', async () => {
    const world = running().withLeftRecord(STREAM, 'self');
    const kit = world
      .withReturnRefusal(StudentErrors.RETURN_PENDING.make())
      .kit();
    const screen = await open(kit);
    world.withLeftRecord(STREAM, 'self', { pendingAt: RETURN_AT });

    const outcome = await press(screen);

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: StudentErrors.RETURN_PENDING.label,
    });
    expect(actionNames(screen)).toEqual(['toStream']);
  });

  test('отказ STUDYING_THIS_STREAM: заметка «уже учишься», кнопки нет', async () => {
    const world = running().withLeftRecord(STREAM, 'self');
    const kit = world
      .withReturnRefusal(StudentErrors.STUDYING_THIS_STREAM.make())
      .kit();
    const screen = await open(kit);
    world.withRecord(STREAM, 'active');

    const outcome = await press(screen);

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: StudentErrors.STUDYING_THIS_STREAM.label,
    });
    expect(actionNames(screen)).toEqual(['toStream']);
  });

  test('отказ RETURN_REQUEST_CLOSED: заметка «поток не идёт»', async () => {
    const kit = running()
      .withLeftRecord(STREAM, 'self')
      .withReturnRefusal(StudentErrors.RETURN_REQUEST_CLOSED.make())
      .kit();
    const screen = await open(kit);

    const outcome = await press(screen);

    expect(outcome).toMatchObject({
      kind: 'stayed',
      note: StudentErrors.RETURN_REQUEST_CLOSED.label,
    });
  });

  test('отказ NOT_ABANDONED (запись уже не ушедшая): экран перечитан без заметки', async () => {
    const world = running().withLeftRecord(STREAM, 'self');
    const kit = world
      .withReturnRefusal(StudentErrors.NOT_ABANDONED.make())
      .kit();
    const screen = await open(kit);
    world.withRecord(STREAM, 'advanced');

    const outcome = await press(screen);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(actionNames(screen)).toEqual(['toStream']);
  });
});
