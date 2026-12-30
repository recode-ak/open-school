import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { InProcEventBus } from 'dmg-core/app';
import {
  expectIdempotentReaction,
  expectOk,
  SettlingBus,
} from 'dmg-core/testing';
import { HANDLE, refused } from '../../topics/stream-topics.fixture';
import { created, makeTopicEnv } from '../stream-topics-uc.fixture';
import { STREAM, state, T0 } from '../uc/stream-uc.fixture';
import { CreateStreamTopicEr } from './create-stream-topic.er';

// ER «тема нового потока»: на `stream.created` просит порт создать
// тему с названием потока и записывает её ссылку в поток; привязка публикует
// `topicAttached` — повод приветствия в теме. Название строит
// `StreamTopicTitle` (его ветки — в домене); здесь — что и когда уходит в
// порт и что пишется.
// Сбой порта — поток без темы: реакция `ok`, запись не нужна.

let env: ReturnType<typeof makeTopicEnv>;
const er = () => new CreateStreamTopicEr(env.deps, StreamModuleDef);
const warnings = () => env.ctx.logs.filter((l) => l.level === 'warn');
const stored = () => env.streams.restoredOrThrow(STREAM).snapshot();

beforeEach(() => {
  env = makeTopicEnv();
});

describe('CreateStreamTopicEr', () => {
  it('поток в наборе без темы: тема с названием потока без даты, ссылка записана, событие topicAttached', async () => {
    env.streams.seed(state('enrollment'));

    expectOk(await er().handle(created()));

    expect(env.topics.calls).toEqual([{ op: 'create', title: 'Поток JS-1' }]);
    expect(stored().topic).toEqual({ handle: HANDLE });
    expect(env.ctx.published).toMatchObject([
      { name: 'stream.stream.topicAttached', payload: { streamId: STREAM } },
    ]);
  });

  it.each([
    ['тема уже привязана', state('active', { topic: { handle: HANDLE } })],
    ['тему уже удалили', state('active', { topicRemovedAt: T0 })],
    ['поток к доставке уже завершён', state('completed')],
  ])('%s — порт не зовётся, запись не нужна', async (_, seeded) => {
    env.streams.seed(seeded);

    expectOk(await er().handle(created()));

    expect(env.topics.calls).toEqual([]);
    expect(env.streams.saved).toEqual([]);
  });

  it('потока нет в базе — реакция ok без вызовов и без предупреждения', async () => {
    expectOk(await er().handle(created()));

    expect(env.topics.calls).toEqual([]);
    expect(warnings()).toEqual([]);
  });

  // Причина (`rejected` / `unavailable`) только пишется в лог — один обработчик.
  it('порт отказал — ok, поток остаётся без темы, предупреждение в лог', async () => {
    env.streams.seed(state('enrollment'));
    env.topics.createOutcome = () => refused('rejected');

    expectOk(await er().handle(created()));

    expect(env.streams.saved).toEqual([]);
    expect(warnings()).toEqual([
      expect.objectContaining({ source: 'createStreamTopic' }),
    ]);
  });

  it('повторное stream.created с новым eventId: тема не создаётся второй раз, запись не меняется', async () => {
    env.streams.seed(state('enrollment'));
    const reaction = er();

    await expectIdempotentReaction({
      event: created(),
      deliver: (event) => reaction.handle(event),
      published: env.ctx.published,
      state: () => structuredClone(env.streams.saved),
    });

    expect(env.topics.calls).toHaveLength(1);
  });

  it('тему привязали, позже удалили: повторное stream.created её второй раз не удаляет', async () => {
    env.streams.seed(state('enrollment'));
    const reaction = er();
    expectOk(await reaction.handle(created()));
    env.streams.seed(state('active', { topicRemovedAt: T0, version: 2 }));

    expectOk(await reaction.handle(created()));

    expect(env.topics.calls).toEqual([{ op: 'create', title: 'Поток JS-1' }]);
  });

  // Тема создаётся секунды, и поток за это время меняют: запись сталкивается, и
  // подписка повторяет реакцию.
  describe('поток изменили, пока порт создаёт тему', () => {
    const deliver = async () => {
      const bus = new SettlingBus(new InProcEventBus(env.ctx.app.logger));
      er().subscribe(bus);
      bus.publish(created());
      await bus.delivered();
    };
    const changedMeanwhile = (changed: ReturnType<typeof state>) => {
      env.streams.seed(state('enrollment'));
      env.topics.createOutcome = () => {
        env.streams.seed(changed);
        return ok(HANDLE);
      };
    };

    it('поток в работе — та же тема привязана, второй не создано', async () => {
      changedMeanwhile(state('active', { title: 'Поток JS-2', version: 1 }));

      await deliver();

      expect(env.topics.calls).toEqual([{ op: 'create', title: 'Поток JS-1' }]);
      expect(stored()).toMatchObject({
        title: 'Поток JS-2',
        status: 'active',
        topic: { handle: HANDLE },
      });
      expect(env.ctx.published).toHaveLength(1);
    });

    it('поток завершён — созданная тема удалена, у потока её нет', async () => {
      changedMeanwhile(state('completed', { version: 1 }));

      await deliver();

      expect(env.topics.calls).toEqual([
        { op: 'create', title: 'Поток JS-1' },
        { op: 'remove', topic: HANDLE },
      ]);
      expect(stored().topic).toBeUndefined();
    });

    it('ненужную тему удалить не вышло — предупреждение без ссылки на тему', async () => {
      changedMeanwhile(state('completed', { version: 1 }));
      env.topics.removeOutcome = () => refused('unavailable');

      await deliver();

      expect(warnings()).toContainEqual(
        expect.objectContaining({
          source: 'createStreamTopic',
          meta: { streamId: STREAM, reason: 'unavailable' },
        }),
      );
      expect(JSON.stringify(env.ctx.logs)).not.toContain(HANDLE);
    });

    it('запись прошла, а ответ на неё потерян — тема остаётся у потока', async () => {
      env.streams.seed(state('enrollment'));
      const save = env.streams.save.bind(env.streams);
      let isLost = false;
      env.streams.save = async (...args) => {
        const res = await save(...args);
        if (isLost) return res;
        isLost = true;
        throw new Error('ответ потерян');
      };

      await deliver();

      expect(env.topics.calls).toHaveLength(1);
      expect(stored().topic).toEqual({ handle: HANDLE });
    });
  });
});
