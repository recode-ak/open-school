import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TEST_SCHOOL, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { LocalZone } from '@o-scl/kernel';
import type { ChatCase } from 'dmg-ui/tg-bot/testing';
import pkg from '../../package.json';
import { CORE_EDUCATION_WORLD } from '../../runners/bot/tests/worlds';
import type { FullWorldSpec, WorldService } from './full-world.types';
import { LiveControl } from './live-control';
import { LiveWorld } from './live-world';
import { MainPath } from './main-path';
import { MAIN_PATH_WORLD } from './main-path.world';
import { ServiceSource } from './service-source';
import { Stage } from './stage';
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

/** Мир живого прогона: те же люди и потоки, что у `dev:fixtures`. */
const LIVE = { world: CORE_EDUCATION_WORLD, staff: TEST_SCHOOL };

const USAGE = `Полный мир: бот, open-polis, open-users и шина процессами.
  full  [--polis v0.21.0] [--users v0.3.2]   путь выпуска с заменителем Telegram
  live  [--env <файл>] [--polis …] [--users …]   тестовый бот в настоящем Telegram, до Ctrl+C
  restart <polis|users|bus> [секунд простоя]   перезапуск сервиса живого мира
  walk  <шаг…>   живой мир с заменителем: файл кейса, ЧЧ:ММ — /clock, restart:polis[:секунд]`;

type Scene = Pick<FullWorldSpec, 'world' | 'staff' | 'bot' | 'start'>;

/** Команды полного мира; код выхода — итог. */
export class FullWorldCommand {
  private readonly started = performance.now();
  private readonly words: string[] = [];
  private readonly options = new Map<string, string>();

  constructor(args: readonly string[]) {
    for (let i = 0; i < args.length; i += 1) {
      const word = args[i] ?? '';
      if (!word.startsWith('--')) this.words.push(word);
      else {
        i += 1;
        this.options.set(word, args[i] ?? '');
      }
    }
  }

  async run(): Promise<number> {
    const [name, ...rest] = this.words;
    try {
      if (name === 'full') return await this.full();
      if (name === 'live') return await this.live();
      if (name === 'walk' && rest.length > 0) return await this.walk(rest);
      if (name === 'restart') {
        const [service = '', seconds = '0'] = rest;
        const said = await LiveControl.ask(LIVE_FILE, service, Number(seconds));
        console.log(said);
        return 0;
      }
      console.error(USAGE);
      return 2;
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      return 1;
    }
  }

  private full(): Promise<number> {
    return this.staged(
      {
        world: MAIN_PATH_WORLD,
        staff: { mentors: U7_SCHOOL_STATIC.mentors, organizers: [] },
        bot: { mode: 'production', env: STAND_IN_ENV, isOnline: false },
        // Завтра: настоящий час прогона на путь не влияет
        start: { days: 1, time: '10:00' },
      },
      (stage) => new MainPath(stage, this.say).run(),
    );
  }

  private walk(steps: readonly string[]): Promise<number> {
    const bot = {
      mode: 'development',
      env: STAND_IN_ENV,
      isOnline: false,
    } as const;
    return this.staged({ ...LIVE, bot }, async (stage) => {
      for (const step of steps) await this.act(stage, step);
    });
  }

  /** Шаг живого прогона: кейс, часы или перезапуск сервиса. */
  private async act({ world, walk }: Stage, step: string): Promise<void> {
    if (/^\d\d:\d\d$/.test(step)) {
      const { clock } = world;
      const days = clock.isPast(step) ? 1 : 0;
      await walk.step({ clock: walk.clockStep(clock.until(days, step)) });
      // Кнопка «Стереть» третьего кейса называется днём мира
      process.env.CASE_DAY = LocalZone.shortDay(clock.day());
      return;
    }
    const [, service, seconds = '0'] =
      /^restart:(\w+)(?::(\d+))?$/.exec(step) ?? [];
    if (service !== undefined) {
      return world.restart(service as WorldService, Number(seconds) * 1000);
    }
    // После часов: кейс читает окружение при загрузке
    const file: { chatCase?: ChatCase } = await import(
      pathToFileURL(resolve(step)).href
    );
    if (file.chatCase === undefined) throw new Error(`«${step}» — не кейс`);
    await walk.run(file.chatCase);
  }

  private async live(): Promise<number> {
    const file = this.options.get('--env') ?? join(REPO, '.env.development');
    const env = await new TestBotEnv(file).read();
    const sources = await this.sources();
    const bot = { mode: 'development', env, isOnline: true } as const;
    const root = this.root();
    await new LiveWorld(
      { ...LIVE, bot, sources, root, say: this.say },
      LIVE_FILE,
    ).hold();
    return 0;
  }

  /** Мир с заменителем на время `act`; упал — логи и стенограмма остаются. */
  private async staged(
    scene: Scene,
    act: (stage: Stage) => Promise<void>,
  ): Promise<number> {
    const sources = await this.sources();
    const root = this.root();
    const { say } = this;
    let stage: Stage | undefined;
    try {
      stage = await Stage.open({ ...scene, sources, root, say });
      await act(stage);
      const { world, telegram } = stage;
      const memory = world.processes().map((it) => `${it.name} ${it.peakMb()}`);
      say(`память, МБ: ${memory.join(', ')}`);
      const troubles = world.processes().flatMap((it) => it.troubles());
      if (troubles.length > 0) {
        say(`предупреждения в логах: ${troubles.length}`);
        for (const line of troubles) say(`  ${line.slice(0, 300)}`);
      }
      say(`остановлены, коды: ${JSON.stringify(await stage.close())}`);
      const strangers = [...new Set(telegram.strangers)];
      if (strangers.length > 0) say(`закрытые адреса: ${strangers.join(', ')}`);
      rmSync(root, { recursive: true });
      return 0;
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      if (stage !== undefined) {
        stage.world.writeLogs();
        await Bun.write(join(root, 'chat.md'), stage.chats.transcript());
        await stage.close().catch(() => {});
      }
      console.error(`Логи, чаты и данные мира: ${root}`);
      return 1;
    }
  }

  private root(): string {
    return mkdtempSync(join(tmpdir(), 'open-school-world-'));
  }

  private async sources(): Promise<FullWorldSpec['sources']> {
    const source = new ServiceSource(CACHE, this.say);
    const { catalog } = pkg;
    const of = (name: string, flag: string) =>
      source.dir(ServiceSource.of(catalog, name, this.options.get(flag)));
    return {
      polis: await of('open-polis', '--polis'),
      users: await of('open-users', '--users'),
    };
  }

  private readonly say = (text: string): void => {
    const seconds = (performance.now() - this.started) / 1000;
    console.log(`[${seconds.toFixed(1).padStart(5)}] ${text}`);
  };
}
