import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { U7_SCHOOL_STATIC } from '@o-scl/assembly';
import type { FullWorldSpec, WorldService } from './full-world.types';
import { Outbound, type Route } from './outbound';
import { PolisEyes } from './polis-eyes';
import { TroubleLog } from './trouble-log';
import { WorldClock } from './world-clock';
import { WorldProcess } from './world-process';
import { WorldSeed } from './world-seed';

const REPO = join(import.meta.dir, '../..');
const DMG = join(REPO, 'node_modules/dmg-core/src/cli/main.ts');
const BOT = join(REPO, 'runners/bot/src/main.ts');

/** Столько после подъёма сервиса соседи ещё дописывают о перебое. */
const RECOVERY_MS = 15_000;

/** Как запустить сервис и по какой строке он поднят; адрес — в ней. */
type ServiceSpec = {
  readonly command: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly up: RegExp;
};

type Mark = { readonly status: string };

/** Из файлов школы: день записи — у недели последний — и отметки о polis. */
type MarkRow = {
  readonly day: string;
  readonly kind?: string;
  readonly report?: Mark;
  /** У понедельника потока — отметка о прошедшей неделе. */
  readonly weekReport?: Mark;
};

const DAY_MS = 86_400_000;

type SpawnOptions = {
  readonly isShifted: boolean;
  readonly isOnline: boolean;
  readonly route?: Route;
};

/**
 * Полный мир: open-users, open-polis, шина и бот своими точками входа, как на
 * сервере, — каждый процессом, на своём порту и в своём каталоге внутри `root`.
 * Сервисы поднимает `up`, бота — `startBot`: у мира со сценарием им владеет узел.
 */
export class FullWorld {
  readonly clock: WorldClock;
  /** Сервисы, живые сейчас. */
  private readonly live = new Map<WorldService, WorldProcess>();
  /** Все поднятые за жизнь мира: их журналы и остановка. */
  private readonly spawned: WorldProcess[] = [];
  private readonly network = new Outbound();
  private readonly log = new TroubleLog();
  /**
   * Перебои: сервис → когда поднялся; лежит — `undefined`. Сдвиг часов
   * закрывает кончившиеся: жаловаться дальше не на что.
   */
  private readonly outages = new Map<WorldService, number | undefined>();
  /** Сервисы, которые вышли сами: «кто, код». */
  readonly deaths: string[] = [];
  private readonly urls = new Map<WorldService, string>();
  private eyes: PolisEyes | undefined;
  private node: WorldProcess | undefined;
  private closing: Promise<Record<string, number>> | undefined;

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
    spec.signal.addEventListener('abort', () => void world.down());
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
    const { bot, staff, gate } = this.spec;
    this.node = this.spawn(
      'bot',
      [BOT],
      {
        NODE_ENV: bot.mode,
        DB_DIR: this.dir('bot'),
        USERS_URL: this.url('users'),
        POLIS_URL: gate?.url ?? this.url('polis'),
        FEED_URL: this.url('bus'),
        // В production списки школы — из кода бота
        ...(this.isDev && {
          SCHOOL_MENTOR_IDS: staff.mentors.join(','),
          SCHOOL_ORGANIZER_IDS: staff.organizers.join(','),
        }),
        ...bot.env,
      },
      { isShifted: !this.isDev, isOnline: bot.isOnline, route: bot.route },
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
    await this.resumeService(name);
  }

  async stopService(name: WorldService): Promise<void> {
    this.outages.set(name, undefined);
    await this.halt(name);
  }

  /** Сервис упал: SIGKILL, без прощания. */
  async crashService(name: WorldService): Promise<void> {
    this.outages.set(name, undefined);
    await this.halt(name, 'SIGKILL');
    this.spec.say(`${name}: упал`);
  }

  /** Ответ сервиса потерян в пути, сам он цел: жалобы на него — ожидаемые. */
  missAnswer(name: WorldService): void {
    this.outages.set(name, performance.now());
  }

  /** Зовут перед сдвигом часов: жалобы на поднятый сервис с него — новые. */
  forgetOutages(): void {
    for (const [name, at] of this.outages) {
      if (at !== undefined) this.outages.delete(name);
    }
  }

  /** Поднимает остановленный на том же порту и данных. */
  async resumeService(name: WorldService): Promise<void> {
    await this.startService(name, new URL(this.url(name)).port);
    this.outages.set(name, performance.now());
    this.spec.say(`${name}: снова поднят`);
  }

  /**
   * Гасит всё, бота первым, чтобы он не писал в закрытые сервисы; журналы — в
   * каталог мира. Зовут и по Ctrl+C, пока мир ещё поднимается: гаснет один раз,
   * а новых процессов уже не будет.
   */
  down(): Promise<Record<string, number>> {
    this.closing ??= this.close();
    return this.closing;
  }

  /** Процессы мира, живые сейчас. */
  processes(): readonly WorldProcess[] {
    return [...this.live.values(), ...(this.node ? [this.node] : [])];
  }

  /** Предупреждения журналов: привычные миру, новые и ошибки среди новых. */
  troubles() {
    const { fresh, errors } = this.log;
    return { known: this.log.known(), fresh, errors };
  }

  /** Кто и куда просился в сеть; хода туда не было. */
  outbound(): readonly string[] {
    return [...this.network.attempts];
  }

  /** Записи школы о потоках и студентах, дословно: сравнить до и после. */
  schoolRecords(): string {
    const dir = join(this.dir('bot'), 'streams');
    const names = readdirSync(dir).filter((it) => it.endsWith('.json'));
    return names
      .sort()
      .map((it) => `${it}\n${readFileSync(join(dir, it), 'utf8')}`)
      .join('\n');
  }

  /** Отметки школы о записях дня в polis: общей, в целях проектов и в целях студентов. */
  reportMarks(day: string): string[] {
    const rows = [
      ...this.markRows('study-days.json'),
      ...this.markRows('student-reports.json'),
      ...this.markRows('student-goal-reports.json').filter(
        (it) => !FullWorld.isWeek(it),
      ),
    ];
    return rows
      .filter((it) => it.day === day)
      .map((it) => it.report?.status ?? 'нет');
  }

  /** Отметки школы о неделе, что кончилась в воскресенье `sunday`: те же три места. */
  weekMarks(sunday: string): string[] {
    const next = new Date(Date.parse(sunday) + DAY_MS);
    const monday = next.toISOString().slice(0, 10);
    const group = this.markRows('study-days.json')
      .filter((it) => it.day === monday)
      .flatMap((it) => it.weekReport ?? []);
    const students = this.markRows('student-goal-reports.json')
      .filter((it) => it.day === sunday && FullWorld.isWeek(it))
      .flatMap((it) => it.report ?? []);
    return [...group, ...students].map(({ status }) => status);
  }

  private markRows(name: string): readonly MarkRow[] {
    const path = join(this.dir('bot'), 'streams', name);
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
  }

  private static isWeek({ kind }: MarkRow): boolean {
    return kind?.endsWith('Week') === true;
  }

  private async close(): Promise<Record<string, number>> {
    const codes: Record<string, number> = {};
    if (this.node !== undefined) codes.bot = await this.stopBot();
    for (const name of ['polis', 'users', 'bus'] as const) {
      const code = await this.halt(name);
      if (code !== undefined) codes[name] = code;
    }
    // Прерванный подъём: команда посева ещё могла идти
    await Promise.all(
      this.spawned.filter((it) => it.isRunning).map((it) => it.stop()),
    );
    this.network.stop();
    this.writeLogs();
    return codes;
  }

  /** Журнал процесса, запуски подряд: разбирать упавший прогон. */
  private writeLogs(): void {
    const texts = new Map<string, string[]>();
    for (const it of this.spawned) {
      texts.set(it.name, [...(texts.get(it.name) ?? []), it.text()]);
    }
    for (const [name, runs] of texts) {
      const text = runs.join('\n── следующий запуск ──\n');
      writeFileSync(join(this.spec.root, `${name}.log`), text);
    }
  }

  /** Гасит сервис: код выхода; не поднят — `undefined`. */
  private async halt(
    name: WorldService,
    signal?: 'SIGTERM' | 'SIGKILL',
  ): Promise<number | undefined> {
    const process = this.live.get(name);
    this.live.delete(name);
    return process?.stop(signal);
  }

  private tellDeath(name: string, process: WorldProcess, code: number): void {
    this.deaths.push(`${name}, код ${code}`);
    this.spec.say(`${name} вышел сам, код ${code}\n${process.tail()}`);
  }

  /** Кто лежит или поднялся только что: о них в журналах ждут жалоб. */
  private outagesNow(): WorldService[] {
    return [...this.outages].flatMap(([name, at]) =>
      at === undefined || performance.now() - at < RECOVERY_MS ? [name] : [],
    );
  }

  private async start(): Promise<void> {
    const { world, staff, root, sources, start, say } = this.spec;
    if (start !== undefined) {
      this.clock.by(this.clock.untilNext(start.weekday, start.time));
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
    await seed.roundsMoved(this.clock.now(), this.url('polis'));
    say('polis поднят, школа и потоки в нём заведены');
  }

  private async startService(name: WorldService, port: string): Promise<void> {
    const { command, env, up } = this.serviceSpec(name, port);
    const process = this.spawn(name, command, env);
    this.live.set(name, process);
    void process.died().then((code) => {
      this.live.delete(name);
      this.tellDeath(name, process, code);
    });
    const [, url = ''] = await process.said(up);
    this.urls.set(name, url);
    if (name === 'polis') this.spec.gate?.lead(url);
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
    { isShifted, isOnline, route }: SpawnOptions = {
      isShifted: true,
      isOnline: false,
    },
  ): WorldProcess {
    const { clock } = this;
    this.spec.signal.throwIfAborted();
    if (this.closing !== undefined) throw new Error('Мир уже погашен');
    const process = new WorldProcess({
      name,
      command: isShifted ? [...clock.preload, ...command] : command,
      env: {
        ...(isOnline ? {} : this.network.env(name, route)),
        ...(isShifted ? clock.env : {}),
        ...env,
      },
      cwd: this.dir(`${name}-cwd`),
      onLine: (line) => this.log.note(name, line, this.outagesNow()),
    });
    this.spawned.push(process);
    return process;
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
