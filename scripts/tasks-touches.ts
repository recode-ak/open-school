/**
 * tasks-touches — что уйдёт людям на ближайшем утреннем прогоне `remindTasks`
 * модуля задач (09:00 по школе, 04:00 UTC).
 *
 * Отчёт до выкатки, только чтение: по `DB_DIR` и моменту `--at` (по умолчанию
 * сейчас) берёт ближайшие 04:00 UTC не раньше `at` и считает по правилам
 * задания и реакций, ничего не записывая:
 *   1. закрытия по сроку — открытые задачи, у которых срок наступил;
 *   2. сообщения о закрытии окна отзывов — из закрытий вида
 *      `peer-review.mentorReview` / `peer-review.subjectReviews`, где
 *      исполнитель написал не всем адресатам (вопрос `ReviewCampaignAr.missedBy`);
 *   3. сводки — `TaskReminders` по открытым задачам каждого исполнителя
 *      (агрегаты меняются только в памяти);
 *   4. вести ждущим — из напомненных задач видов `STREAM_WAIT_TASK_KINDS`
 *      те, у которых запись ещё ждёт (правило `noticeWait`).
 * Печатает только числа, виды задач и роли: имён, текстов и `uuid` нет.
 *
 * Использование:
 *   DB_DIR=<каталог> bun run scripts/tasks-touches.ts [--at <ISO>]
 *
 * Только чтение; на живых данных — с разрешения Нурболата.
 */
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { ReviewCampaignJsonRepo, ReviewJsonRepo } from '@o-scl/be-peer-review';
import { StreamJsonRepo, StudentJsonRepo } from '@o-scl/be-stream';
import { TaskJsonRepo } from '@o-scl/be-task';
import {
  CampaignFactsDqs,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS } from '@o-scl/domain/questionnaire/contract';
import {
  STREAM_SELF_TOUCHED_TASK_KINDS,
  STREAM_WAIT_TASK_KINDS,
  StudentProgressDqs,
} from '@o-scl/domain/stream/contract';
import { RemindTasksJobDef, TaskReminders } from '@o-scl/domain/task/contract';
import type { Timestamp } from 'dmg-core';
import type { LapseScriptIo } from './lapse.types';
import type {
  Counts,
  TouchesArgs,
  TouchesBlock,
  TouchesReport,
} from './tasks-touches.types';

/** Задача модуля задач — как её отдаёт репозиторий (агрегат в контракт не входит). */
type TaskAr = Awaited<ReturnType<TaskJsonRepo['findOpen']>>[number];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Виды задач окна отзывов: их закрытие по сроку — закрытие окна для исполнителя. */
const REVIEW_KINDS: readonly string[] = Object.values(PEER_REVIEW_TASK_KINDS);

/** Виды со своей цепочкой касаний — как у сборки приложения. */
const SELF_TOUCHED_KINDS: readonly string[] = [
  ...STREAM_SELF_TOUCHED_TASK_KINDS,
  ...QUESTIONNAIRE_SELF_TOUCHED_TASK_KINDS,
];

const consoleIo: LapseScriptIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
  prompt: (question) => prompt(question),
};

/** Отчёт о касаниях ближайшего прогона `remindTasks` над каталогом данных. */
export class TasksTouches {
  private readonly tasks: TaskJsonRepo;
  private readonly campaigns: ReviewCampaignJsonRepo;
  private readonly reviews: ReviewJsonRepo;
  private readonly streams: StreamJsonRepo;
  private readonly students: StudentJsonRepo;

  private constructor(dbDir: string) {
    const file = (name: keyof typeof DATA_FILES) =>
      join(dbDir, DATA_FILES[name]);
    this.tasks = new TaskJsonRepo(file('task'));
    this.campaigns = new ReviewCampaignJsonRepo(file('review-campaign'));
    this.reviews = new ReviewJsonRepo(file('review'));
    this.streams = new StreamJsonRepo(file('stream'));
    this.students = new StudentJsonRepo(file('student'));
  }

  static of(dbDir: string): TasksTouches {
    return new TasksTouches(dbDir);
  }

  /** Запуск из терминала: отчёт — код 0; неверные аргументы, нечитаемые данные — сообщение и код 1. */
  static async run(
    args: readonly string[],
    dbDir: string,
    io: LapseScriptIo,
  ): Promise<number> {
    const parsed = TasksTouches.parse(args);
    if (parsed === undefined) {
      io.error('Аргументы: [--at <ISO>], например --at 2027-01-15T12:00:00Z');
      return 1;
    }
    try {
      const report = await TasksTouches.of(dbDir).report(
        TasksTouches.nextRun(parsed.at),
      );
      TasksTouches.print(report, io);
      return 0;
    } catch (error) {
      io.error(`Данные не прочитаны: ${String(error)}`);
      return 1;
    }
  }

  /** Ближайший час задания `remindTasks` (UTC, его расписание) не раньше `at`. */
  static nextRun(at: Timestamp): Timestamp {
    const { hour, minute } = RemindTasksJobDef.schedule;
    const day = Math.floor(at / DAY) * DAY;
    const run = day + hour * HOUR + minute * 60 * 1000;
    return run >= at ? run : run + DAY;
  }

  /** Что уйдёт на прогоне `runAt`. */
  async report(runAt: Timestamp): Promise<TouchesReport> {
    const expired = await this.tasks.findOpenExpired(runAt);
    const { summaries, reminded } = await this.summaries(runAt);
    return {
      runAt,
      expired: TasksTouches.block(expired.map((task) => task.snapshot().kind)),
      windowNotices: await this.windowNotices(expired, runAt),
      summaries,
      waits: await this.waits(reminded, runAt),
    };
  }

  /** Сообщения окон: роль автора по закрытым задачам окон, где написано не всё. */
  private async windowNotices(
    expired: readonly TaskAr[],
    runAt: Timestamp,
  ): Promise<TouchesBlock> {
    const roles: string[] = [];
    for (const task of expired) {
      const { kind, refs, executorId } = task.snapshot();
      const campaignId = refs.campaignId;
      if (!REVIEW_KINDS.includes(kind) || campaignId === undefined) continue;
      const campaign = await this.campaigns.findById(campaignId);
      if (campaign === undefined) continue;
      const mine = await this.reviews.findByCampaignAndAuthor(
        campaignId,
        executorId,
      );
      const written =
        new CampaignFactsDqs(campaign, mine).myFacts(executorId, runAt)
          ?.progress.done ?? 0;
      // Правило — вопрос агрегата (`missedBy`), как у `listWindowMissers`.
      const role = campaign.missOf(executorId, written)?.role;
      if (campaign.missedBy(executorId, written, runAt) && role !== undefined) {
        roles.push(role);
      }
    }
    return TasksTouches.block(roles);
  }

  /**
   * Сводки: `TaskReminders` на каждого исполнителя открытых задач, как у
   * задания. Истёкшие в сводку не входят (`reminderDue` для них `none`,
   * «всего» их не считает). Агрегаты меняются в памяти, на диск не пишутся.
   */
  private async summaries(runAt: Timestamp) {
    const executors = [
      ...new Set(
        (await this.tasks.findOpen()).map((t) => t.snapshot().executorId),
      ),
    ];
    const reminded: TaskAr[] = [];
    let summaryCount = 0;
    for (const executorId of executors) {
      const mine = await this.tasks.findByExecutor(executorId);
      const res = new TaskReminders(
        mine,
        await this.sameCases(mine),
        SELF_TOUCHED_KINDS,
      ).apply(runAt);
      if (!res.ok || res.value.length === 0) continue;
      summaryCount++;
      reminded.push(...res.value);
    }
    return {
      reminded,
      summaries: {
        ...TasksTouches.block(reminded.map((task) => task.snapshot().kind)),
        executors: summaryCount,
      },
    };
  }

  /** Задачи поводов открытых задач исполнителя у всех исполнителей, и закрытые. */
  private async sameCases(mine: readonly TaskAr[]): Promise<TaskAr[]> {
    const found: TaskAr[] = [];
    for (const task of mine.filter((t) => t.isOpen())) {
      const { kind, key } = task.snapshot();
      found.push(...(await this.tasks.findByKey(kind, key)));
    }
    return found;
  }

  /**
   * Вести ждущему: из напомненных задач видов `STREAM_WAIT_TASK_KINDS` те, у
   * которых запись ещё ждёт (`waitDays`); `first` — из события `reminded`.
   */
  private async waits(
    reminded: readonly TaskAr[],
    runAt: Timestamp,
  ): Promise<TouchesReport['waits']> {
    const whats: string[] = [];
    let first = 0;
    for (const task of reminded) {
      const { kind, refs } = task.snapshot();
      const what = STREAM_WAIT_TASK_KINDS[kind];
      const studentId = refs.studentId;
      if (what === undefined || studentId === undefined) continue;
      const student = await this.students.findById(studentId);
      if (student === undefined) continue;
      let awaitsOutcome = false;
      if (what === 'outcome') {
        const stream = await this.streams.findById(student.view().streamId);
        awaitsOutcome =
          stream !== undefined &&
          new StudentProgressDqs(
            stream.view().contentSnapshot,
            student,
          ).awaitsOutcome();
      }
      // Правило — вопрос агрегата (`waitDays`), как у `listCaseWaiters`.
      if (student.waitDays(what, awaitsOutcome, runAt) === undefined) continue;
      whats.push(what);
      if (TasksTouches.isFirst(task)) first++;
    }
    return { ...TasksTouches.block(whats), first };
  }

  /** Признак `first` из события `reminded` задачи (события остаются в памяти). */
  private static isFirst(task: TaskAr): boolean {
    return task
      .pullEvents()
      .some(
        (event) =>
          event.name === 'task.task.reminded' &&
          (event.payload as { first?: boolean }).first === true,
      );
  }

  private static block(keys: readonly string[]): TouchesBlock {
    const by = new Map<string, number>();
    for (const key of keys) by.set(key, (by.get(key) ?? 0) + 1);
    return { total: keys.length, by };
  }

  private static print(report: TouchesReport, io: LapseScriptIo): void {
    const lines = (by: Counts) =>
      [...by]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, n]) => `  ${k}: ${n}`);
    const { expired, windowNotices, summaries, waits } = report;
    io.log(`Прогон remindTasks ${new Date(report.runAt).toISOString()}`);
    io.log(`Закрытия по сроку: всего ${expired.total}`);
    for (const line of lines(expired.by)) io.log(line);
    io.log(`Сообщения о закрытии окна отзывов: всего ${windowNotices.total}`);
    for (const line of lines(windowNotices.by)) io.log(line);
    io.log(`Сводки: всего ${summaries.executors}, строк ${summaries.total}`);
    for (const line of lines(summaries.by)) io.log(line);
    io.log(`Вести ждущему: всего ${waits.total}, из них первых ${waits.first}`);
    for (const line of lines(waits.by)) io.log(line);
  }

  /** Момент `--at`; незнакомый аргумент или неверная дата — `undefined`. */
  private static parse(args: readonly string[]): TouchesArgs | undefined {
    let at: Timestamp = Date.now();
    for (let i = 0; i < args.length; i++) {
      if (args[i] !== '--at') return undefined;
      at = Date.parse(args[++i] ?? '');
      if (Number.isNaN(at)) return undefined;
    }
    return { at };
  }
}

if (import.meta.main) {
  process.exit(
    await TasksTouches.run(
      Bun.argv.slice(2),
      process.env.DB_DIR ?? 'data',
      consoleIo,
    ),
  );
}
