import { describe, expect, test } from 'bun:test';
import { UpdatesInFlight } from './updates-in-flight';

/** Закончилось ли ожидание: очередь микрозадач прокручена, таймеров нет. */
const finished = async (wait: Promise<void>): Promise<boolean> => {
  let done = false;
  void wait.then(() => {
    done = true;
  });
  await Bun.sleep(0);
  return done;
};

describe('UpdatesInFlight', () => {
  test('ничего не принято — idle не ждёт', async () => {
    const works = new UpdatesInFlight();

    expect(works.size).toBe(0);
    expect(await finished(works.idle())).toBe(true);
  });

  test('idle ждёт и то, что добавлено во время ожидания', async () => {
    const works = new UpdatesInFlight();
    const first = Promise.withResolvers<void>();
    const second = Promise.withResolvers<void>();
    works.add(first.promise);
    const idle = works.idle();
    works.add(second.promise);
    expect(works.size).toBe(2);

    first.resolve();
    expect(await finished(idle)).toBe(false);
    expect(works.size).toBe(1);

    second.resolve();
    expect(await finished(idle)).toBe(true);
    expect(works.size).toBe(0);
  });

  test('отказ работы снимает запись и не рвёт ожидание остальных', async () => {
    const works = new UpdatesInFlight();
    const rest = Promise.withResolvers<void>();
    works.add(Promise.reject(new Error('сбой')));
    works.add(rest.promise);
    const idle = works.idle();

    expect(await finished(idle)).toBe(false);
    expect(works.size).toBe(1);

    rest.resolve();
    expect(await finished(idle)).toBe(true);
  });
});
