import { describe, expect, test } from 'bun:test';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamLeftScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Код прощания «🚪 Ты покинул учёбу» после самовыхода: запись и событие
// `abandoned` уже в домене; экран читает только название потока (`getStream`).
// Поток не прочитан — данных нет, экран всё равно открыт: уход уже записан.
// Действия — карточка потока и главное меню.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    StreamLeftScreenDef.at({ streamId: STREAM }),
    RuntimeKit.options(subjectContext()),
  );

describe('прощание «🚪 Ты покинул учёбу» — данные', () => {
  test('поток прочитан — его название в данных', async () => {
    const screen = await open(new StreamsWorld().withStream(streamOf(1)).kit());

    expect(screen.view().data).toEqual({ streamTitle: 'Поток 1' });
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
