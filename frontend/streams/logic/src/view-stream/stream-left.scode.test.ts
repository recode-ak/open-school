import { describe, expect, test } from 'bun:test';
import {
  GetGroupStandingUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamLeftScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  refuse,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Код прощания «🚪 Ты покинул учёбу» после самовыхода: запись и событие
// `abandoned` уже в домене; экран читает название потока и признак набора
// (`getStream`): в наборе хвост прощания свой (SC-9, О-1); основание остаться
// в группе студентов (`getGroupStanding`, после ухода): нет — строка о
// выводе из группы (SC-1, К-13). Поток не прочитан — данных нет, экран всё
// равно открыт: уход уже записан. Действия — карточка потока и главное меню.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    StreamLeftScreenDef.at({ streamId: STREAM }),
    RuntimeKit.options(subjectContext()),
  );

describe('прощание «🚪 Ты покинул учёбу» — данные', () => {
  test('поток в наборе прочитан — название и признак набора в данных', async () => {
    const screen = await open(
      new StreamsWorld().withStream(streamOf(1)).withGroupStanding(true).kit(),
    );

    expect(screen.view().data).toEqual({
      streamTitle: 'Поток 1',
      isEnrolling: true,
      leavesGroup: false,
    });
  });

  test('поток идёт, основания остаться в группе нет — признак набора ложь, строка о группе', async () => {
    const screen = await open(
      new StreamsWorld()
        .withStream(streamOf(1, { status: 'active', isEnrolling: false }))
        .withGroupStanding(false)
        .kit(),
    );

    expect(screen.view().data).toEqual({
      streamTitle: 'Поток 1',
      isEnrolling: false,
      leavesGroup: true,
    });
  });

  test('основание не прочитано — поля строки о группе нет: о выводе не говорим наугад', async () => {
    const screen = await open(
      new StreamsWorld()
        .withStream(streamOf(1, { status: 'active', isEnrolling: false }))
        .kit(),
    );

    expect(screen.view().data).toEqual({
      streamTitle: 'Поток 1',
      isEnrolling: false,
    });
  });

  test('поток не прочитан — данных нет, экран открыт, обе двери на месте', async () => {
    const screen = await open(new StreamsWorld().kit());

    expect(screen.view().data).toEqual({});
    expect(screen.view().actions.map((action) => action.name)).toEqual([
      'toStream',
      'mainMenu',
    ]);
  });
});

describe('прощание «🚪 Ты покинул учёбу» — polis молчит', () => {
  test.each([
    ['о потоке', GetStreamUcDef, { streamSilent: true, leavesGroup: true }],
    [
      'о группе',
      GetGroupStandingUcDef,
      { streamTitle: 'Поток 1', isEnrolling: true, groupSilent: true },
    ],
  ] as const)('%s: экран открыт, неполученное названо', async (_, uc, data) => {
    const kit = new StreamsWorld()
      .withStream(streamOf(1))
      .withGroupStanding(false)
      .kit();
    kit.ucs.answer(
      uc,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toEqual(data);
  });
});

describe('прощание «🚪 Ты покинул учёбу» — двери', () => {
  test('«К потоку» и «Главное меню» — оба доступны', async () => {
    const screen = await open(new StreamsWorld().kit());

    expect(screen.view().actions.map((action) => action.name)).toEqual([
      'toStream',
      'mainMenu',
    ]);
  });

  test.each([['mainMenu', { kind: 'exited', exit: 'mainMenu' }]] as const)(
    'дверь «%s» → выход',
    async (action, expected) => {
      const screen = await open(new StreamsWorld().kit());

      expect(await screen.act({ action, revision: 1, trace })).toEqual(
        expected,
      );
    },
  );

  test('«К потоку» — переход на карточку этого потока', async () => {
    const screen = await open(new StreamsWorld().kit());

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });
});
