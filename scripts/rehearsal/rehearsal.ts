import { join } from 'node:path';
import { U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { PEER_REVIEW_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { ReminderTime } from '@o-scl/domain/task/contract';
import { HttpFeed } from 'dmg-core/app';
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
import { MessageKinds } from './message-kinds';
import { OldRounds } from './old-rounds';
import { PolisNews } from './polis-news';
import type { RehearsalArgs } from './rehearsal.types';
import { DIGEST, REQUIRED_BEFORE, REQUIRED_JOBS } from './required-jobs';
import { SchoolBot } from './school-bot';

const REPO = join(import.meta.dir, '../..');
const DMG = join(REPO, 'node_modules/dmg-core/src/cli/main.ts');
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** За сколько до ровного часа часы бота начинают идти: на нём часовые задания. */
const LEAD_MS = 5 * MINUTE_MS;
const SCRIPT = 'rehearsal';
const ANSWER_MS = 15_000;
/** Группа настроена: иначе бот звал бы организаторов её чинить. */
const GROUP = {
  ...{ id: -2, type: 'supergroup', title: 'Группа' },
  ...{ is_forum: true, has_visible_history: true },
};
/** Дела прежних окон отзывов: закрывает их только сверка `v0.43.1`. */
const OLD_REVIEWS = Object.values(PEER_REVIEW_TASK_KINDS);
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
  /** Первая строка журнала бота о вестях polis, прошедших мимо него. */
  private lost: string | undefined;
  /** Чем прогон негоден; пусто — годен. */
  private readonly faults: string[] = [];
  private readonly jobs: JobRuns;
  private readonly old: OldRounds;
  private readonly required: readonly string[];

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
    this.jobs = new JobRuns(args.copy);
    this.old = new OldRounds(args.copy);
    this.required = args.bot ? REQUIRED_BEFORE : REQUIRED_JOBS;
    // На копии уже был прогон: часовые задания ждут часа с него
    const last = this.jobs.lastOf(this.required);
    const early = last + HOUR_MS - this.clock.now() - LEAD_MS - MINUTE_MS;
    if (early > 0) this.clock.by(Math.ceil(early / HOUR_MS) * HOUR_MS);
  }

  /** Код выхода: 0 — прогон годен, что бы он ни показал. */
  async play(): Promise<number> {
    const { io, run } = this;
    // Номера — свои у каждого прогона: беседы копии помнят номера прежнего
    const seen = Math.floor(Date.now() / 1000);
    const telegram = TelegramStandIn.start(run.path, seen);
    try {
      await this.rehearse(telegram);
    } catch (error) {
      this.faults.push(error instanceof Error ? error.message : String(error));
    } finally {
      for (const it of this.processes.toReversed()) await it.stop();
      telegram.stop();
      this.network.stop();
    }
    // И когда прогон оборвался: чаще всего — вместе с polis
    if (this.lost !== undefined) {
      this.faults.push(`бот мог пропустить вести polis: ${this.lost}`);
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
    io.log(`Часы бота: ${this.clock.text()}`);
    if (new ReminderTime(this.clock.now() + LEAD_MS).slot() === undefined) {
      throw new Error('в этот час школы сводку дел не шлют, сдвинь --shift');
    }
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
    const feedUrl = await this.feed();
    await new PolisNews(new HttpFeed({ url: feedUrl })).placeIn(args.copy);
    const from = this.clock.now();
    const bot = this.bot(telegram, feedUrl);
    io.log(`Бот запущен за ${await bot.started()} с`);
    await bot.works(args.ms);
    const after = await SchoolTasks.read(args.polisUrl, SCRIPT);
    this.isControl = true;
    const known = await this.asked(witness, telegram, calls);
    const stranger = await this.copy.stranger();
    const unknown = await this.asked(stranger, telegram, calls);
    io.log(`Пик памяти бота: ${bot.process.peakMb()} МБ`);
    this.tell(calls, before, after);
    await this.tellKinds(calls.counts().toPeople);
    this.tellJobs(from);
    this.tellOld();
    this.tellControl(known, unknown);
  }

  /** Не шло или не прошло обязательное — ноль сообщений ничего не значит. */
  private tellJobs(from: number): void {
    const { jobs, required } = this;
    const { missing, failing } = jobs.trouble(required, from);
    this.io.log(
      `Обязательных заданий: ${required.length}, не шло: ${missing.length}, с отказом: ${failing.length}`,
    );
    this.io.log(`Сводка дел: людей с делами — ${jobs.processed(DIGEST)}`);
    if (missing.length > 0) {
      this.faults.push(`не шли задания: ${missing.join(', ')}`);
    }
    if (failing.length > 0) {
      this.faults.push(`задания с отказом: ${failing.join(', ')}`);
    }
  }

  /** Прежняя версия пишет их по праву, новой нельзя: на них держится возврат. */
  private tellOld(): void {
    const changed = this.old.changed().join(', ');
    this.io.log(
      `Прежние файлы отзывов и анкет изменились: ${changed || 'нет'}`,
    );
    if (changed && !this.args.bot) {
      this.faults.push(`бот писал в прежние файлы: ${changed}`);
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
    for (const kind of OLD_REVIEWS) {
      io.log(
        `Открытых дел ${kind}: до ${before.count(kind)}, после ${after.count(kind)}`,
      );
    }
    if (!before.isSame(after, MOVED)) {
      this.faults.push(`дела ${MOVED} изменились`);
    }
    const changes = before.changes(after);
    io.log(`Дела школы изменились: ${changes.join(', ') || 'нет'}`);
  }

  /** Чем послано каждое сообщение: ни слов, ни имён; кому — в файле прогона. */
  private async tellKinds(toPeople: number): Promise<void> {
    const { args, io, jobs, run } = this;
    const kinds = await MessageKinds.of(args.bot ?? REPO, args.copy);
    const sent = await kinds.sent(jobs.entries());
    run.append(
      'kinds.txt',
      sent.map((it) => `${it.kind} ${it.person}\n`).join(''),
    );
    const byKind = Map.groupBy(sent, ({ kind }) => kind);
    for (const [kind, all] of byKind) {
      const people = new Set(all.map(({ person }) => person)).size;
      io.log(`  ${kind}: ${all.length}, людей: ${people}`);
    }
    const asked = sent.filter(({ isAsked }) => isAsked).length;
    const unknown = Math.max(0, toPeople - sent.length);
    io.log(
      `Сообщений об отзывах и анкетах: ${asked}, вид не определён: ${unknown}`,
    );
  }

  /** Человек из копии пишет `/start`; что бот ему сказал. */
  private async asked(
    witness: number,
    telegram: TelegramStandIn,
    calls: BotCalls,
  ): Promise<readonly string[]> {
    const said = calls.watch(witness);
    telegram.push([new TestUpdates().text(witness, '/start')]);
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
        this.lost ??= PolisNews.lost(line);
        const level = TROUBLE.exec(line)?.[0].toLowerCase();
        if (level && !this.isControl)
          this.troubles[level.includes('warn') ? 'warn' : 'error']++;
      },
    });
    this.processes.push(bot.process);
    return bot;
  }
}
