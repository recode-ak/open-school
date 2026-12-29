import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TEST_SCHOOL, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import type { ChatCase } from 'dmg-ui/tg-bot/testing';
import pkg from '../../package.json';
import { BusOutagePath } from './bus-outage-path';
import { CommandLine } from './command-line';
import type { FullWorldSpec, WorldService } from './full-world.types';
import { Interruption } from './interruption';
import { LIVE_STAFF, LIVE_WORLD } from './live.world';
import { LiveControl } from './live-control';
import { LiveWorld } from './live-world';
import { MainPath } from './main-path';
import { MAIN_PATH_WORLD } from './main-path.world';
import { PathSteps } from './path-steps';
import { PolisOutagePath } from './polis-outage-path';
import { ServiceSource } from './service-source';
import type { Stage } from './stage';
import { StagedRun } from './staged-run';
import { TestBot } from './test-bot';
import { TestBotEnv } from './test-bot-env';

const REPO = join(import.meta.dir, '../..');
const CACHE = join(REPO, '.cache/full-world');
const LIVE_FILE = join(CACHE, 'live.json');

/** Бот заменителя: токен поддельный, группы — тестовой школы. */
const STAND_IN_ENV = {
  BOT_TOKEN: '1:full-world',
  COMMUNITY_GROUP_URL: 'https://t.me/test',
  COMMUNITY_GROUP_ID: String(TEST_SCHOOL.communityGroup.id),
  STUDENT_GROUP_ID: String(TEST_SCHOOL.studentGroup.id),
  STUDENT_GROUP_INVITE: 'https://t.me/+test',
};

const LIVE = { world: LIVE_WORLD, staff: LIVE_STAFF };

const USAGE = `Полный мир: бот, open-polis, open-users и шина процессами.
  full  [--polis=0.21.0] [--users=0.3.2]   три пути выпуска с заменителем Telegram
        [--break=bus|polis]   сломать мир: прогон обязан сорваться
  live  [--env=<файл>] [--polis=…] [--users=…]   тестовый бот в настоящем Telegram, до Ctrl+C
  restart <polis|users|bus> [секунд простоя]   перезапуск сервиса живого мира
  walk  <шаг…> [--polis=…] [--users=…]   живой мир с заменителем: файл кейса, ЧЧ:ММ — /clock,
        restart:polis[:секунд]
  --cache=<каталог>   исходники сервисов не из .cache/full-world: проверить чистый кеш`;

type Scene = Pick<FullWorldSpec, 'world' | 'staff' | 'bot' | 'start'>;

/** Команды полного мира; код выхода — итог. */
export class FullWorldCommand {
  private readonly started = performance.now();
  /** Что проверяли: без версий зелёный итог ничего не говорит. */
  private versions = '';

  constructor(private readonly args: readonly string[]) {}

  async run(): Promise<number> {
    try {
      const line = CommandLine.parse(this.args);
      if (line.name === 'full') return await this.full(line);
      if (line.name === 'live') return await this.live(line);
      if (line.name === 'walk') return await this.walk(line);
      const [service = '', seconds = '0'] = line.words;
      const said = await LiveControl.ask(LIVE_FILE, service, Number(seconds));
      console.log(said);
      return 0;
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      if (error instanceof CommandLine.Refusal) {
        console.error(USAGE);
        return 2;
      }
      return error instanceof Interruption ? 130 : 1;
    }
  }

  private full(line: CommandLine): Promise<number> {
    return this.staged(
      line,
      {
        world: MAIN_PATH_WORLD,
        staff: { mentors: U7_SCHOOL_STATIC.mentors, organizers: [] },
        bot: { mode: 'production', env: STAND_IN_ENV, isOnline: false },
        // Среда: на четвёртый день путь учится в воскресенье, и в ночь на
        // понедельник видны записи и о дне, и о неделе
        start: { weekday: 3, time: '10:00' },
      },
      async (stage) => {
        await this.sabotage(stage, line.option('break'));
        const steps = new PathSteps(stage, this.say);
        await new MainPath(steps).run();
        await new PolisOutagePath(steps).run();
        await new BusOutagePath(steps).run();
      },
    );
  }

  /** `--break`: проверка проверки — сломанный мир обязан дать красное. */
  private async sabotage(
    { world, gate }: Stage,
    broken?: string,
  ): Promise<void> {
    if (broken === undefined) return;
    if (broken === 'bus') await world.stopService('bus');
    else gate.spoil();
    this.say(`сломано: ${broken}`);
  }

  private walk(line: CommandLine): Promise<number> {
    const bot = {
      mode: 'development',
      env: STAND_IN_ENV,
      isOnline: false,
    } as const;
    return this.staged(line, { ...LIVE, bot }, async (stage) => {
      for (const step of line.words) await this.act(stage, step);
    });
  }

  /** Шаг живого прогона: кейс, часы или перезапуск сервиса. */
  private async act({ world, walk }: Stage, step: string): Promise<void> {
    if (/^\d\d:\d\d$/.test(step)) {
      const { clock } = world;
      const days = clock.isPast(step) ? 1 : 0;
      await walk.step({ clock: walk.clockStep(clock.until(days, step)) });
      return;
    }
    const [, service, seconds = '0'] =
      /^restart:(\w+)(?::(\d+))?$/.exec(step) ?? [];
    if (service !== undefined) {
      return world.restart(service as WorldService, Number(seconds) * 1000);
    }
    const file: { chatCase?: ChatCase } = await import(
      pathToFileURL(resolve(step)).href
    );
    if (file.chatCase === undefined) throw new Error(`«${step}» — не кейс`);
    await walk.run(file.chatCase);
  }

  private async live(line: CommandLine): Promise<number> {
    const file = line.option('env') ?? join(REPO, '.env.development');
    const env = await new TestBotEnv(file).read();
    this.say(`бот: @${await new TestBot(env.BOT_TOKEN ?? '').name()}`);
    const signal = Interruption.listen();
    const sources = await this.sources(line, signal);
    const bot = { mode: 'development', env, isOnline: true } as const;
    const root = this.root();
    await new LiveWorld(
      { ...LIVE, bot, sources, root, say: this.say, signal },
      LIVE_FILE,
    ).hold();
    return 0;
  }

  /** Мир с заменителем на время `act`. */
  private async staged(
    line: CommandLine,
    scene: Scene,
    act: (stage: Stage) => Promise<void>,
  ): Promise<number> {
    const signal = Interruption.listen();
    const sources = await this.sources(line, signal);
    const root = this.root();
    const { say } = this;
    const run = new StagedRun({ ...scene, sources, root, say, signal });
    const code = await run.run(act);
    say(`код ${code}; ${this.versions}`);
    return code;
  }

  private root(): string {
    return mkdtempSync(join(tmpdir(), 'open-school-world-'));
  }

  private async sources(
    line: CommandLine,
    signal: AbortSignal,
  ): Promise<FullWorldSpec['sources']> {
    const cache = resolve(line.option('cache') ?? CACHE);
    const source = new ServiceSource(cache, this.say, signal);
    const { catalog } = pkg;
    const polis = ServiceSource.of(catalog, 'open-polis', line.option('polis'));
    const users = ServiceSource.of(catalog, 'open-users', line.option('users'));
    this.versions = `polis ${polis.rev}, users ${users.rev}`;
    this.say(this.versions);
    return { polis: await source.dir(polis), users: await source.dir(users) };
  }

  private readonly say = (text: string): void => {
    const seconds = (performance.now() - this.started) / 1000;
    console.log(`[${seconds.toFixed(1).padStart(5)}] ${text}`);
  };
}
