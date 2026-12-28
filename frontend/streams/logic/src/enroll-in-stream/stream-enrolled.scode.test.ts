import { describe, expect, test } from 'bun:test';
import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamEnrolledScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  refuse,
  START,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../streams-world.test-kit';

// Код экрана «Вы записаны»: адрес открывается по ссылке, из снимка беседы и
// руками у любого. Запись человека в этом потоке читает `getStudentInStream`.
// Запись `inProgress` — название, дата и ссылка школы
// в группу студентов (`getGroupInvite`: её отдают только при основании); состояние
// записи (`enrolled` или `active`) задаёт заголовок и строку даты, а не часы.
// Заявка (`requested`) — только название потока: без даты, группы и «Моей
// учёбы». Прочее (записи нет, чужая, отклонённая, ушедшая, завершённая) —
// данных нет вовсе. Ссылку отдаёт `getGroupInvite` — экран основание не
// пересчитывает: пришла ссылка — она в данных.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const INVITE = 'https://t.me/+schoolStudentsInvite';

const open = (kit: RuntimeKit, id = STREAM, subject = VIEWER) =>
  kit.runtime.open(
    StreamEnrolledScreenDef.at({ streamId: id }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Поток 1 и ссылка школы в группу; запись зрителя — по `withRecord`. */
const world = () =>
  new StreamsWorld().withStream(streamOf(1)).withGroupInvite(INVITE);

describe('«Вы записаны» — данные', () => {
  test('запись enrolled этого потока и ссылка школы пришла — состояние, название, начало и groupInviteUrl в записи; читается запись потока, а не живая', async () => {
    const kit = world().withRecord(STREAM, 'enrolled').kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      enrolled: {
        state: 'enrolled',
        title: 'Поток 1',
        startDate: START,
        groupInviteUrl: INVITE,
      },
    });
    expect(callsOf(kit, 'getGroupInvite').map((call) => call.input)).toEqual([
      {},
    ]);
    expect(
      callsOf(kit, 'getStudentInStream').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
  });

  test('запись active (принят в идущий поток) — состояние active, дата старта потока в прошлом остаётся в данных, ссылка школы пришла', async () => {
    const kit = world().withRecord(STREAM, 'active').kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      enrolled: {
        state: 'active',
        title: 'Поток 1',
        startDate: START,
        groupInviteUrl: INVITE,
      },
    });
  });

  test('ссылка не пришла (основания нет или школа её не задала) — groupInviteUrl в данных нет', async () => {
    const kit = new StreamsWorld()
      .withStream(streamOf(1))
      .withRecord(STREAM, 'enrolled')
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      enrolled: { state: 'enrolled', title: 'Поток 1', startDate: START },
    });
  });

  test('заявка requested — только название и состояние: без даты старта, места и группы; ссылка школы не читается', async () => {
    const kit = world().withRecord(STREAM, 'requested').kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      enrolled: { state: 'requested', title: 'Поток 1' },
    });
    expect(callsOf(kit, 'getGroupInvite')).toEqual([]);
  });

  test('записи нет (адрес открыт по ссылке посторонним) — данных нет', async () => {
    const screen = await open(world().kit());

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toStrictEqual({});
  });

  test.each([
    'abandoned',
    'advanced',
    'not_advanced',
    'unfinished',
    'declined',
  ] as const)(
    'запись %s (ушёл, завершил или отклонена) — данных нет, ссылка школы не раскрыта',
    async (status) => {
      const kit = world().withRecord(STREAM, status).kit();

      const screen = await open(kit);

      expect(screen.view().data).toStrictEqual({});
      expect(callsOf(kit, 'getGroupInvite')).toEqual([]);
    },
  );

  test('отказ чтения своей записи — данных нет, экран открыт', async () => {
    const kit = world().withRecord(STREAM, 'active').kit();
    kit.ucs.answer(
      GetStudentInStreamUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toStrictEqual({});
  });

  test.each([
    ['поток', GetStreamUcDef],
    ['своя запись', GetStudentInStreamUcDef],
  ] as const)(
    'polis молчит: не прочиталось (%s) — отказ, а не «записи нет» записанному',
    async (_title, uc) => {
      const kit = world().withRecord(STREAM, 'enrolled').kit();
      kit.ucs.answer(
        uc,
        refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
      );

      const screen = await open(kit);

      expect(screen.view()).toMatchObject({
        status: 'refused',
        refusal: { code: 'SERVICE_UNAVAILABLE' },
      });
    },
  );

  test('polis замолчал на ссылке в группу — запись подтверждена, ссылка названа неполученной, кнопки входа нет', async () => {
    const kit = world().withRecord(STREAM, 'enrolled').kit();
    kit.ucs.answer(
      GetGroupInviteUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      enrolled: {
        state: 'enrolled',
        title: 'Поток 1',
        startDate: START,
        groupSilent: true,
      },
    });
    expect(actionNames(screen)).toEqual(['toStudy', 'toStream', 'mainMenu']);
  });

  test('прочий отказ ссылки в группу — ни кнопки, ни слов о неполученном', async () => {
    const kit = world().withRecord(STREAM, 'enrolled').kit();
    kit.ucs.answer(
      GetGroupInviteUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      enrolled: { state: 'enrolled', title: 'Поток 1', startDate: START },
    });
  });
});

describe('«Вы записаны» — после записи', () => {});

describe('«Вы записаны» — действия', () => {
  test('своя запись: «🎓 Моя учёба», «Войти в группу» (ссылка школы пришла), «К потоку», «Главное меню» — в этом порядке', async () => {
    const own = await open(world().withRecord(STREAM, 'enrolled').kit());

    expect(actionNames(own)).toEqual([
      'toStudy',
      'joinGroup',
      'toStream',
      'mainMenu',
    ]);
  });

  test('заявка: «🎓 Моя учёба» скрыта, «К потоку» и «Главное меню» остаются', async () => {
    const own = await open(world().withRecord(STREAM, 'requested').kit());

    expect(actionNames(own)).toEqual(['toStream', 'mainMenu']);
  });

  test('записи нет (адрес открыт посторонним): «🎓 Моя учёба» скрыта, «К потоку» и «Главное меню» остаются', async () => {
    const none = await open(world().kit());

    expect(actionNames(none)).toEqual(['toStream', 'mainMenu']);
  });

  test.each([
    ['toStudy', { kind: 'exited', exit: 'study' }],
    ['mainMenu', { kind: 'exited', exit: 'mainMenu' }],
  ] as const)('дверь «%s» → выход', async (action, expected) => {
    const screen = await open(world().withRecord(STREAM, 'enrolled').kit());

    expect(await screen.act({ action, revision: 1, trace })).toEqual(expected);
  });

  test('«К потоку» — переход на карточку этого потока', async () => {
    const screen = await open(world().withRecord(STREAM, 'enrolled').kit());

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });
});
