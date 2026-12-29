import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';
import type { LiveWorldFile, WorldService } from './full-world.types';

const SERVICES: readonly WorldService[] = ['polis', 'users', 'bus'];

/** Столько ждём ответа мира: на занятой машине он отвечает не сразу. */
const ANSWER_MS = 5000;

type Restart = (name: WorldService, pauseMs: number) => Promise<void>;

/**
 * Управление живым миром из другого терминала: адрес на `127.0.0.1` лежит в
 * файле. Живой мир на машине один — у тестового бота один токен.
 */
export class LiveControl {
  private constructor(
    private readonly file: string,
    private readonly server: Bun.Server<undefined>,
  ) {}

  static async open(file: string, restart: Restart): Promise<LiveControl> {
    const other = await LiveControl.running(file);
    if (other !== undefined) {
      throw new Error(`Живой мир уже запущен, pid ${other.pid}`);
    }
    let isRestarting = false;
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      // Простой сервиса задаёт тот, кто просит: ответ ждёт его конца
      idleTimeout: 0,
      fetch: async (req) => {
        if (req.method === 'GET') return new Response(String(process.pid));
        if (isRestarting) {
          const text = 'Перезапуск уже идёт: дождись «снова поднят» и повтори';
          return new Response(text, { status: 409 });
        }
        isRestarting = true;
        try {
          const { service, seconds } = (await req.json()) as {
            service: WorldService;
            seconds: number;
          };
          await restart(service, seconds * 1000);
          return new Response(`${service} поднят`);
        } catch (error) {
          const text = error instanceof Error ? error.message : String(error);
          return new Response(text, { status: 500 });
        } finally {
          isRestarting = false;
        }
      },
    });
    mkdirSync(dirname(file), { recursive: true });
    const own: LiveWorldFile = { url: server.url.href, pid: process.pid };
    writeFileSync(file, JSON.stringify(own));
    return new LiveControl(file, server);
  }

  /** Просит живой мир перезапустить сервис с простоем в `seconds`. */
  static async ask(
    file: string,
    service: string,
    seconds: number,
  ): Promise<string> {
    if (!SERVICES.some((it) => it === service)) {
      throw new Error(`Перезапуск: что — ${SERVICES.join(', ')}`);
    }
    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new Error('Перезапуск: простой — секунды числом');
    }
    const world = await LiveControl.running(file);
    if (world === undefined) {
      throw new Error('Живой мир не запущен: bun run world:live');
    }
    const res = await fetch(world.url, {
      method: 'POST',
      body: JSON.stringify({ service, seconds }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(text);
    return text;
  }

  close(): void {
    void this.server.stop(true);
    rmSync(this.file, { force: true });
  }

  /** Мир из файла, если он отвечает: pid мог достаться другому процессу. */
  private static async running(
    file: string,
  ): Promise<LiveWorldFile | undefined> {
    if (!existsSync(file)) return undefined;
    const world: LiveWorldFile = JSON.parse(readFileSync(file, 'utf8'));
    try {
      const res = await fetch(world.url, {
        signal: AbortSignal.timeout(ANSWER_MS),
      });
      return (await res.text()) === String(world.pid) ? world : undefined;
    } catch {
      return undefined;
    }
  }
}
