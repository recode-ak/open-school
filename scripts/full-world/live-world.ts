import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { FullWorld } from './full-world';
import type { FullWorldSpec } from './full-world.types';
import { LiveControl } from './live-control';

/**
 * Живой мир: поднят, пока его не остановят (Ctrl+C) или пока жив бот. Сервисы
 * перезапускают из другого терминала — через файл `control`.
 */
export class LiveWorld {
  constructor(
    private readonly spec: FullWorldSpec,
    private readonly control: string,
  ) {}

  /** Держит мир до остановки; в конце гасит процессы и убирает каталог. */
  async hold(): Promise<void> {
    const { root, say } = this.spec;
    const stopped = LiveWorld.signal();
    let world: FullWorld | undefined;
    let control: LiveControl | undefined;
    try {
      control = LiveControl.open(this.control, async (name, pauseMs) => {
        if (world === undefined) throw new Error('Мир ещё поднимается');
        await world.restart(name, pauseMs);
      });
      world = await FullWorld.up(this.spec);
      await world.startBot();
      const { bot } = world;
      say(`бот поднят, его лог: ${join(root, 'bot/bot.log')}`);
      say('перезапуск сервиса: bun run world:restart polis 20; стоп: Ctrl+C');
      const died = bot.died().then((code) => {
        throw new Error(`Бот вышел сам, код ${code}\n${bot.tail()}`);
      });
      await Promise.race([stopped, died]);
    } finally {
      control?.close();
      if (world !== undefined) {
        say(`остановлены, коды: ${JSON.stringify(await world.down())}`);
      }
      rmSync(root, { recursive: true });
    }
  }

  private static signal(): Promise<void> {
    return new Promise((resolve) => {
      for (const it of ['SIGINT', 'SIGTERM'] as const) {
        process.on(it, () => resolve());
      }
    });
  }
}
