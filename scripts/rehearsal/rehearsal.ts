import { join } from 'node:path';
import { U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { ReminderTime } from '@o-scl/domain/task/contract';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { Outbound } from '../full-world/outbound';
import { TelegramStandIn } from '../full-world/telegram-stand-in';
import { WorldClock } from '../full-world/world-clock';
import { WorldProcess } from '../full-world/world-process';
import { SchoolTasks } from '../school-tasks';
import type { ScriptIo } from '../script-io.types';
import { BotCalls } from './bot-calls';
import type { CopyDir } from './copy-dir';
import { JobRuns } from './job-runs';
import type { RehearsalArgs } from './rehearsal.types';
import { SchoolBot } from './school-bot';

const REPO = join(import.meta.dir, '../..');
const DMG = join(REPO, 'node_modules/dmg-core/src/cli/main.ts');
const HOUR_MS = 3_600_000;
/** За сколько до ровного часа часы бота начинают идти: на нём часовые задания. */
const LEAD_MS = 5 * 60_000;
const DIGEST = 'remindTasks';
const SCRIPT = 'rehearsal';
const ANSWER_MS = 15_000;
/** Группа настроена: иначе бот звал бы организаторов её чинить. */
const GROUP = {
  ...{ id: -2, type: 'supergroup', title: 'Группа' },
  ...{ is_forum: true, has_visible_history: true },
};
const TROUBLE = /\[(warn|error)\]|^error:/i;

/**
 * Один прогон: бот на копии живых данных с пробным polis. Telegram и люди —
 * заменители, шина пустая. В терминал — только числа, остальное — в копии.
 */
export class Rehearsal {
  private readonly network = new Outbound();
  private readonly clock: WorldClock;
  private readonly processes: WorldProcess[] = [];
  /** Беды журнала за работу бота; контроль в счёт не идёт. */
  private readonly troubles = { warn: 0, error: 0 };
  private isControl = false;
  /** Свой у каждого прогона: повтор прежнего номера бот отсеял бы молча. */
  private nextUpdate = Math.floor(Date.now() / 1000);
  /** Чем прогон негоден; пусто — годен. */
  private readonly faults: string[] = [];

  constructor(
    private readonly args: RehearsalArgs & { readonly ms: number },
    private readonly copy: CopyDir,
    private readonly run: ReturnType<CopyDir['run']>,
    private readonly io: ScriptIo,
  ) {
    const file = join(run.path, 'clock.json');
    this.clock = new WorldClock(file, U7_SCHOOL_STATIC.timeZone);
    this.clock.by(args.shiftHours * HOUR_MS);
    const toHour = HOUR_MS - (this.clock.now() % HOUR_MS);
    this.clock.by((toHour - LEAD_MS + HOUR_MS) % HOUR_MS);
  }

  /** Код выхода: 0 — прогон годен, что бы он ни показал. */
  async play(): Promise<number> {
    const { io, run } = this;
    const telegram = TelegramStandIn.start(run.path);
    try {
      await this.rehearse(telegram);
    } catch (error) {
      this.faults.push(error instanceof Error ? error.message : String(error));
    } finally {
      for (const it of this.processes.toReversed()) await it.stop();
      telegram.stop();
      this.network.stop();
    }
    io.log(
      `Журнал: предупреждений ${this.troubles.warn}, ошибок ${this.troubles.error}`,
    );
    io.log(`Подробности: ${run.path}`);
    for (const fault of this.faults) io.error(`Прогон негоден: ${fault}`);
    return this.faults.length > 0 ? 1 : 0;
  }

  private async rehearse(telegram: TelegramStandIn): Promise<void> {
    const { args, run, io } = this;
    const witness = await this.copy.witness();
    if (witness === undefined) {
      throw new Error(
        'в копии нет человека с открытой личкой: проверить бота некем',
      );
    }
    const api = TelegramStandIn.of(new MemoryBotApi());
    const calls = new BotCalls(
      async (method, params) =>
        method === 'getChat'
          ? { ok: true, result: GROUP }
          : api(method, params),
      (line) => run.append('calls.jsonl', line),
    );
    telegram.serve(calls.side);
    await SchoolBot.checkNoUsers();
    const before = await SchoolTasks.read(args.polisUrl, SCRIPT);
    const jobs = new JobRuns(args.copy);
    const from = this.clock.now();
    io.log(`Часы бота: ${this.clock.text()}`);
    const bot = this.bot(telegram, await this.feed());
    io.log(`Бот запущен за ${await bot.started()} с`);
    await bot.works(args.ms);
    const after = await SchoolTasks.read(args.polisUrl, SCRIPT);
    this.isControl = true;
    const known = await this.asked(witness, telegram, calls);
    const stranger = await this.copy.stranger();
    const unknown = await this.asked(stranger, telegram, calls);
    io.log(`Пик памяти бота: ${bot.process.peakMb()} МБ`);
    this.tell(calls, before, after);
    this.tellSyncs(jobs);
    this.tellDigest(jobs, from);
    this.tellControl(known, unknown);
  }

  /** Сверка дел после перерыва прошла: иначе дела и вести о них неполны. */
  private tellSyncs(jobs: JobRuns): void {
    const { runs, failing } = jobs.syncs();
    this.io.log(`Сверок дел с polis: ${runs}, с отказом: ${failing.length}`);
    if (runs === 0) this.faults.push('сверки дел с polis не было');
    if (failing.length > 0) {
      this.faults.push(`сверка дел не прошла: ${failing.join(', ')}`);
    }
  }

  /** Сводка дел идёт раз в час, и не в любой: без неё ноль сообщений неполон. */
  private tellDigest(jobs: JobRuns, from: number): void {
    if (!jobs.isRunSince(DIGEST, from)) {
      this.faults.push('утренней сводки дел за прогон не было');
    } else if (new ReminderTime(this.clock.now()).slot() === undefined) {
      this.io.log('Сводка дел: в этот час школы её не шлют, сдвинь --shift');
    } else {
      this.io.log(
        `Сводка дел прошла, людей с делами: ${jobs.processed(DIGEST)}`,
      );
    }
  }

  /** Бот знает людей копии и пишет им — тогда и ноль сообщений что-то значит. */
  private tellControl(
    known: readonly string[],
    unknown: readonly string[],
  ): void {
    if (known.length === 0) {
      this.faults.push('бот не ответил человеку из копии на /start');
    } else if (Bun.deepEquals(known, unknown)) {
      this.faults.push('бот не узнал человека из копии: ответил как чужому');
    } else {
      this.io.log(
        `Контроль: человека из копии бот узнал, ответов на /start — ${known.length}`,
      );
    }
  }

  private tell(calls: BotCalls, before: SchoolTasks, after: SchoolTasks): void {
    const { io } = this;
    const { methods, toPeople, people, toGroups } = calls.counts();
    io.log(
      `Сообщений людям: ${toPeople}, людей: ${people}, в группы: ${toGroups}`,
    );
    const told = Object.entries(methods).map(([name, n]) => `${name} ${n}`);
    io.log(`Вызовы Telegram: ${told.join(', ') || 'нет'}`);
    io.log(`Закрытых попыток выйти в сеть: ${this.network.attempts.size}`);
    const { MOVED } = SchoolTasks;
    io.log(
      `Открытых дел ${MOVED}: до ${before.count(MOVED)}, после ${after.count(MOVED)}`,
    );
    if (!before.isSame(after, MOVED)) {
      this.faults.push(`дела ${MOVED} изменились`);
    }
    const changes = before.changes(after);
    io.log(`Дела школы изменились: ${changes.join(', ') || 'нет'}`);
  }

  /** Человек из копии пишет `/start`; что бот ему сказал. */
  private async asked(
    witness: number,
    telegram: TelegramStandIn,
    calls: BotCalls,
  ): Promise<readonly string[]> {
    const said = calls.watch(witness);
    const start = new TestUpdates().text(witness, '/start');
    telegram.push([{ ...start, update_id: this.nextUpdate++ }]);
    await WorldProcess.until(
      () => 'ответ',
      () => said().length > 0,
      ANSWER_MS,
    ).catch(() => {});
    return said();
  }

  /** Пустая шина; адрес. */
  private async feed(): Promise<string> {
    const { args, run } = this;
    const data = ['--data', run.dir('feed')];
    const at = ['--port', String(args.feedPort), '--apps', args.polisUrl];
    const process = new WorldProcess({
      ...{ name: 'feed', cwd: run.dir('cwd'), env: {} },
      command: [DMG, 'feed', ...data, ...at],
      onLine: (line) => run.append('feed.log', `${line}\n`),
    });
    this.processes.push(process);
    const [, url = ''] = await process.said(/Шина слушает (http:\/\/[\d.:]+)/);
    return url;
  }

  private bot(telegram: TelegramStandIn, feedUrl: string): SchoolBot {
    const { args, run, network, clock } = this;
    const bot = SchoolBot.spawn({
      ...{ repo: args.bot ?? REPO, dbDir: args.copy, feedUrl, network, clock },
      ...{ polisUrl: args.polisUrl, cwd: run.dir('cwd'), telegram },
      onLine: (line) => {
        run.append('bot.log', `${line}\n`);
        const level = TROUBLE.exec(line)?.[0].toLowerCase();
        if (level && !this.isControl)
          this.troubles[level.includes('warn') ? 'warn' : 'error']++;
      },
    });
    this.processes.push(bot.process);
    return bot;
  }
}
