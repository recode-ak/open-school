import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { U7_SCHOOL_STATIC } from '@o-scl/assembly';
import type { FullWorldSpec, WorldService } from './full-world.types';
import { PolisEyes } from './polis-eyes';
import { WorldClock } from './world-clock';
import { WorldProcess } from './world-process';
import { WorldSeed } from './world-seed';

const REPO = join(import.meta.dir, '../..');
const DMG = join(REPO, 'node_modules/dmg-core/src/cli/main.ts');
const BOT = join(REPO, 'runners/bot/src/main.ts');

/** Как запустить сервис и по какой строке он поднят; адрес — в ней. */
type ServiceSpec = {
  readonly command: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly up: RegExp;
};

/**
 * Полный мир: open-users, open-polis, шина и бот своими точками входа, как на
 * сервере, — каждый процессом, на своём порту и в своём каталоге внутри `root`.
 * Сервисы поднимает `up`, бота — `startBot`: у мира со сценарием им владеет узел.
 */
export class FullWorld {
  readonly clock: WorldClock;
  private readonly live = new Map<WorldService, WorldProcess>();
  private readonly urls = new Map<WorldService, string>();
  private eyes: PolisEyes | undefined;
  private node: WorldProcess | undefined;

  private constructor(private readonly spec: FullWorldSpec) {
    // Dev-режим хранит сдвиг `/clock` в `world.json`: его и слушают сервисы
    const file = this.isDev
      ? join(this.dir('bot'), 'world.json')
      : join(spec.root, 'clock.json');
    this.clock = new WorldClock(file, U7_SCHOOL_STATIC.timeZone);
  }

  /** Поднимает сервисы с посевом; сбой — гасит поднятое. */
  static async up(spec: FullWorldSpec): Promise<FullWorld> {
    const world = new FullWorld(spec);
    try {
      await world.start();
      return world;
    } catch (error) {
      await world.down();
      throw error;
    }
  }

  get polis(): PolisEyes {
    if (this.eyes === undefined) throw new Error('Мир: polis ещё не поднят');
    return this.eyes;
  }

  get bot(): WorldProcess {
    if (this.node === undefined) throw new Error('Мир: бот не запущен');
    return this.node;
  }

  async startBot(): Promise<void> {
    const { bot, staff } = this.spec;
    this.node = this.spawn(
      'bot',
      [BOT],
      {
        NODE_ENV: bot.mode,
        DB_DIR: this.dir('bot'),
        USERS_URL: this.url('users'),
        POLIS_URL: this.url('polis'),
        FEED_URL: this.url('bus'),
        // В production списки школы — из кода бота
        ...(this.isDev && {
          SCHOOL_MENTOR_IDS: staff.mentors.join(','),
          SCHOOL_ORGANIZER_IDS: staff.organizers.join(','),
        }),
        ...bot.env,
      },
      { isShifted: !this.isDev, isOnline: bot.isOnline },
    );
    await this.node.said(/Бот запущен в режиме polling/, 40_000);
  }

  async stopBot(): Promise<number> {
    const code = await this.bot.stop();
    this.node = undefined;
    return code;
  }

  /** Останавливает сервис и через `pauseMs` поднимает на том же порту и данных. */
  async restart(name: WorldService, pauseMs = 0): Promise<void> {
    await this.stopService(name);
    this.spec.say(`${name}: остановлен`);
    await Bun.sleep(pauseMs);
    await this.startService(name, new URL(this.url(name)).port);
    this.spec.say(`${name}: снова поднят`);
  }

  async stopService(name: WorldService): Promise<void> {
    await this.live.get(name)?.stop();
    this.live.delete(name);
  }

  /** Гасит всё: бота первым, чтобы он не писал в закрытые сервисы. */
  async down(): Promise<Record<string, number>> {
    const codes: Record<string, number> = {};
    if (this.node !== undefined) codes.bot = await this.stopBot();
    for (const name of ['polis', 'users', 'bus'] as const) {
      const process = this.live.get(name);
      if (process === undefined) continue;
      codes[name] = await process.stop();
      this.live.delete(name);
    }
    return codes;
  }

  /** Процессы мира, живые сейчас. */
  processes(): readonly WorldProcess[] {
    return [...this.live.values(), ...(this.node ? [this.node] : [])];
  }

  /** Сохраняет логи живых процессов в каталог мира — разбирать упавший прогон. */
  writeLogs(): void {
    for (const it of this.processes()) {
      writeFileSync(join(this.spec.root, `${it.name}.log`), it.text());
    }
  }

  private async start(): Promise<void> {
    const { world, staff, root, sources, start, say } = this.spec;
    if (start !== undefined) {
      this.clock.by(this.clock.until(start.days, start.time));
    }
    const seed = new WorldSeed(this.dir('bot'), world, staff);
    const people = join(root, 'people.json');
    await seed.files(this.clock.now(), people, this.isDev);

    const users = join(sources.users, 'src/runners/service/main.ts');
    await this.once('users-import', [users, 'import', people, '--write'], {
      APP_MODE: 'production',
      APP_DATA_DIR: this.dir('users'),
      APP_PORT: '0',
    });
    // Шина и polis знают адреса друг друга: порты выбраны до запуска
    const { polis: polisPort, bus: busPort } = FullWorld.freePorts();
    this.urls.set('polis', `http://127.0.0.1:${polisPort}`);
    await this.startService('users', '0');
    await this.startService('bus', busPort);
    say('люди и шина подняты');
    await seed.schoolPolis((operation, input, person) =>
      this.once(
        'polis-cli',
        [
          join(sources.polis, 'runners/cli/src/main.ts'),
          ...['call', operation, '--input', JSON.stringify(input)],
          ...['--user', person],
        ],
        this.polisEnv(),
      ),
    );
    await this.startService('polis', polisPort);
    this.eyes = new PolisEyes(
      this.url('polis'),
      U7_SCHOOL_STATIC.polis.id,
      U7_SCHOOL_STATIC.timeZone,
    );
    await seed.streamPolises(this.eyes);
    say('polis поднят, школа и потоки в нём заведены');
  }

  private async startService(name: WorldService, port: string): Promise<void> {
    const { command, env, up } = this.serviceSpec(name, port);
    const process = this.spawn(name, command, env);
    this.live.set(name, process);
    void process.died().then((code) => {
      this.live.delete(name);
      this.spec.say(`${name} вышел сам, код ${code}\n${process.tail()}`);
    });
    const [, url = ''] = await process.said(up);
    this.urls.set(name, url);
  }

  private serviceSpec(name: WorldService, port: string): ServiceSpec {
    const { sources } = this.spec;
    if (name === 'users') {
      return {
        command: [join(sources.users, 'src/runners/service/main.ts'), 'start'],
        env: {
          APP_MODE: 'production',
          APP_DATA_DIR: this.dir('users'),
          APP_PORT: port,
        },
        up: /open-users: (http:\S+?),/,
      };
    }
    if (name === 'bus') {
      const args = ['--data', this.dir('bus'), '--port', port];
      return {
        command: [DMG, 'feed', ...args, '--apps', this.url('polis')],
        env: {},
        up: /Шина слушает (http:\/\/[\d.:]+)/,
      };
    }
    return {
      command: [join(sources.polis, 'runners/service/src/main.ts')],
      env: { ...this.polisEnv(), APP_PORT: port },
      up: /open-polis: (http:\S+?),/,
    };
  }

  private polisEnv(): Record<string, string> {
    return {
      APP_MODE: 'production',
      APP_DATA_DIR: this.dir('polis'),
      USERS_URL: this.url('users'),
      FEED_URL: this.url('bus'),
    };
  }

  /** Команда, которая заканчивается сама; ненулевой код — ошибка с выводом. */
  private async once(
    name: string,
    command: readonly string[],
    env: Readonly<Record<string, string>>,
  ): Promise<string> {
    const process = this.spawn(name, command, env);
    const code = await process.exited;
    if (code !== 0) throw new Error(`${name}: код ${code}\n${process.tail()}`);
    return process.text();
  }

  /** `isShifted` — часы мира подменой; у dev-бота они свои, вторые сложились бы. */
  private spawn(
    name: string,
    command: readonly string[],
    env: Readonly<Record<string, string>>,
    { isShifted, isOnline } = { isShifted: true, isOnline: false },
  ): WorldProcess {
    const { clock } = this;
    return new WorldProcess({
      name,
      command: isShifted ? [...clock.preload, ...command] : command,
      env: isShifted ? { ...clock.env, ...env } : env,
      cwd: this.dir(`${name}-cwd`),
      isOnline,
    });
  }

  private url(name: WorldService): string {
    const url = this.urls.get(name);
    if (url === undefined) throw new Error(`Мир: ${name} ещё не поднят`);
    return url;
  }

  private dir(name: string): string {
    const dir = join(this.spec.root, name);
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  private get isDev(): boolean {
    return this.spec.bot.mode === 'development';
  }

  private static freePorts(): { polis: string; bus: string } {
    // Оба заняты разом, иначе система отдала бы один и тот же
    const [polis, bus] = [0, 0].map((port) =>
      Bun.listen({ hostname: '127.0.0.1', port, socket: { data() {} } }),
    );
    const ports = { polis: String(polis?.port), bus: String(bus?.port) };
    polis?.stop(true);
    bus?.stop(true);
    return ports;
  }
}
