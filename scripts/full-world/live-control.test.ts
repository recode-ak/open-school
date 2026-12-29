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
    control = LiveControl.open(file, async (name, pauseMs) => {
      asked.push([name, pauseMs]);
    });
    expect(await LiveControl.ask(file, 'polis', 20)).toBe('polis поднят');
    expect(asked).toEqual([['polis', 20_000]]);
  });

  test('сервис не поднялся — причина доходит до того, кто просил', async () => {
    const file = tmp().file('live.json');
    control = LiveControl.open(file, () => Promise.reject(new Error('занят')));
    expect(LiveControl.ask(file, 'bus', 0)).rejects.toThrow('занят');
  });

  test('чужое имя и мир, которого нет, — понятный отказ', async () => {
    const file = tmp().file('live.json');
    expect(LiveControl.ask(file, 'polis', 0)).rejects.toThrow('не запущен');
    expect(LiveControl.ask(file, 'postgres', 0)).rejects.toThrow(
      'polis, users, bus',
    );
  });

  test('второй живой мир не открывается; после закрытия первого — можно', () => {
    const file = tmp().file('live.json');
    const restart = async () => {};
    control = LiveControl.open(file, restart);
    expect(() => LiveControl.open(file, restart)).toThrow('уже запущен');
    control.close();
    control = LiveControl.open(file, restart);
  });

  test('файл остался от упавшего мира — не мешает', async () => {
    const file = tmp().file('live.json');
    const dead = Bun.spawn(['true']);
    await dead.exited;
    await Bun.write(file, JSON.stringify({ url: 'http://x', pid: dead.pid }));
    control = LiveControl.open(file, async () => {});
    expect(await LiveControl.ask(file, 'users', 0)).toBe('users поднят');
  });
});
