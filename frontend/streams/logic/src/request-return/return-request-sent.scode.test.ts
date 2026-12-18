import { describe, expect, test } from 'bun:test';
import { movedTo } from '@o-scl/fe-app/testing';
import { ReturnRequestSentScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Код «Просьба отправлена»: название потока — `getStream`, отказ чтения —
// экран без названия (просьба уже ушла, экран не закрывается); двери —
// карточка потока и выход в главное меню.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    ReturnRequestSentScreenDef.at({ streamId: STREAM }),
    RuntimeKit.options(subjectContext()),
  );

const world = () =>
  new StreamsWorld().withStream(
    streamOf(1, { status: 'active', isEnrolling: false }),
  );

describe('«Просьба отправлена»', () => {
  test('название потока — из getStream', async () => {
    const screen = await open(world().kit());

    expect(screen.view().data).toEqual({ streamTitle: 'Поток 1' });
  });

  test('отказ getStream: экран открыт без названия', async () => {
    const screen = await open(new StreamsWorld().kit());

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toEqual({});
  });

  test('«К потоку» — карточка потока', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });

  test('«Главное меню» — выход', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({
      action: 'mainMenu',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'exited', exit: 'mainMenu' });
  });
});
