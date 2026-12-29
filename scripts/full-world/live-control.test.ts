import { afterEach, describe, expect, test } from 'bun:test';
import { useTempDir } from 'dmg-core/testing';
import { LiveControl } from './live-control';

const tmp = useTempDir('live-control-');
let control: LiveControl | undefined;
afterEach(() => control?.close());

describe('LiveControl', () => {
  test('перезапуск — из другого процесса, по файлу с адресом', async () => {
    const file = tmp().file('live.json');
    const asked: unknown[] = [];
    control = await LiveControl.open(file, async (name, pauseMs) => {
      asked.push([name, pauseMs]);
    });
    expect(await LiveControl.ask(file, 'polis', 20)).toBe('polis поднят');
    expect(asked).toEqual([['polis', 20_000]]);
  });

  test('сервис не поднялся — причина доходит до того, кто просил', async () => {
    const file = tmp().file('live.json');
    control = await LiveControl.open(file, () =>
      Promise.reject(new Error('занят')),
    );
    expect(LiveControl.ask(file, 'bus', 0)).rejects.toThrow('занят');
  });

  test('чужое имя и мир, которого нет, — понятный отказ', async () => {
    const file = tmp().file('live.json');
    expect(LiveControl.ask(file, 'polis', 0)).rejects.toThrow('не запущен');
    expect(LiveControl.ask(file, 'postgres', 0)).rejects.toThrow(
      'polis, users, bus',
    );
  });

  test('перезапуск внахлёст отклонён; после первого, и сорвавшегося, — можно', async () => {
    const file = tmp().file('live.json');
    const { promise, reject } = Promise.withResolvers<void>();
    let runs = 0;
    control = await LiveControl.open(file, () => {
      runs += 1;
      return runs === 1 ? promise : Promise.resolve();
    });
    const first = LiveControl.ask(file, 'polis', 0);
    while (runs === 0) await Bun.sleep(1);
    await expect(LiveControl.ask(file, 'polis', 0)).rejects.toThrow('уже идёт');
    reject(new Error('порт занят'));
    await expect(first).rejects.toThrow('порт занят');
    expect(await LiveControl.ask(file, 'polis', 0)).toBe('polis поднят');
  });

  test('второй живой мир не открывается; после закрытия первого — можно', async () => {
    const file = tmp().file('live.json');
    const restart = async () => {};
    control = await LiveControl.open(file, restart);
    await expect(LiveControl.open(file, restart)).rejects.toThrow(
      'уже запущен',
    );
    control.close();
    control = await LiveControl.open(file, restart);
  });

  test('файл остался от упавшего мира, а его pid достался другому, — не мешает', async () => {
    const file = tmp().file('live.json');
    const gone = Bun.serve({ port: 0, fetch: () => new Response() });
    const url = `http://127.0.0.1:${gone.port}/`;
    await gone.stop(true);
    await Bun.write(file, JSON.stringify({ url, pid: process.pid }));
    await expect(LiveControl.ask(file, 'users', 0)).rejects.toThrow(
      'не запущен',
    );
    control = await LiveControl.open(file, async () => {});
    expect(await LiveControl.ask(file, 'users', 0)).toBe('users поднят');
  });

  test('порт упавшего мира занял чужой сервер — тоже не живой мир', async () => {
    const file = tmp().file('live.json');
    const alien = Bun.serve({ port: 0, fetch: () => new Response('чужой') });
    const url = `http://127.0.0.1:${alien.port}/`;
    await Bun.write(file, JSON.stringify({ url, pid: process.pid }));
    control = await LiveControl.open(file, async () => {});
    await alien.stop(true);
  });
});
