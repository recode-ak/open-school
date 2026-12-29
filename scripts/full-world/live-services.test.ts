import { describe, expect, test } from 'bun:test';
import { LiveServices, type ServiceProcess } from './live-services';

/** Процесс, который выходит по просьбе теста. */
const service = () => {
  const { promise, resolve } = Promise.withResolvers<number>();
  let isStopped = false;
  const process: ServiceProcess = {
    died: () => promise,
    stop: async () => {
      isStopped = true;
      return 0;
    },
  };
  return { process, die: resolve, isStopped: () => isStopped };
};

const setup = () => {
  const deaths: string[] = [];
  const services = new LiveServices<ServiceProcess>((name, _, code) =>
    deaths.push(`${name} ${code}`),
  );
  return { services, deaths };
};

describe('LiveServices', () => {
  test('вышел сам — в живых его нет, о смерти сказано', async () => {
    const { services, deaths } = setup();
    const polis = service();
    services.put('polis', polis.process);
    polis.die(3);
    await Bun.sleep(0);
    expect(services.all()).toEqual([]);
    expect(deaths).toEqual(['polis 3']);
  });

  test('вышел прежний — новый на его месте остаётся, и остановить его можно', async () => {
    const { services } = setup();
    const [first, second] = [service(), service()];
    services.put('polis', first.process);
    services.put('polis', second.process);
    first.die(3);
    await Bun.sleep(0);
    expect(services.all()).toEqual([second.process]);
    await services.stop('polis');
    expect(second.isStopped()).toBe(true);
    expect(services.all()).toEqual([]);
  });

  test('второй перезапуск того же сервиса отклонён, пока идёт первый; другой — можно', async () => {
    const { services } = setup();
    const { promise, resolve } = Promise.withResolvers<void>();
    const first = services.restarting('polis', () => promise);
    await expect(services.restarting('polis', async () => {})).rejects.toThrow(
      'polis уже перезапускают',
    );
    await services.restarting('bus', async () => {});
    resolve();
    await first;
    await services.restarting('polis', async () => {});
  });

  test('сорвавшийся перезапуск следующему не мешает', async () => {
    const { services } = setup();
    const failed = services.restarting('polis', async () => {
      throw new Error('порт занят');
    });
    await expect(failed).rejects.toThrow('порт занят');
    await services.restarting('polis', async () => {});
  });
});
