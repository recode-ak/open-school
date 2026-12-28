import { beforeEach, describe, expect, it } from 'bun:test';
import { ReportErrors } from '@o-scl/domain/reports/contract';
import {
  StreamModuleDef,
  type StudentState,
  StudyDayAr,
  SyncStreamReportsJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  done,
  issued,
  makeEnv,
  OTHER_STREAM,
  SCHOOL_POLIS,
  STEP_1,
  STREAM,
  streamOf,
  studentState,
} from '../../student/uc/student-uc.fixture';
import { ReportsStub } from '../reports-stub.fixture';
import { StreamDayReportId } from '../stream-day-report-id';
import { StudyDayId } from '../study-day-id';
import { SyncStreamReportsJob } from './sync-stream-reports.job';

// Записи о днях в polis: что и когда пишем, повтор, ответы polis, стирание.
// Слова считает `StreamDayReport`, здесь — проводка.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** 30 декабря 2026, 00:05 по школе (Asia/Oral, UTC+5). */
const NIGHT = Date.UTC(2026, 11, 29, 19, 5);
const NOON = Date.UTC(2026, 11, 29, 7);
const YESTERDAY = '2026-12-29';
const POLIS = new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId;
const REPORT = StreamDayReportId.of(STREAM, YESTERDAY);
const TEXT = 'Занимался один человек. Начат один учебный проект.';

const student = (extra: Partial<StudentState> = {}) =>
  studentState('active', {
    steps: [done(STEP_1, NOON - MINUTE, NOON)],
    ...extra,
  });

let env: ReturnType<typeof makeEnv>;
let reports: ReportsStub;
let job: SyncStreamReportsJob;

const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SyncStreamReportsJobDef)));
};
const dayOf = async (day = YESTERDAY) =>
  env.studyDays.findById(StudyDayId.of(STREAM, day));
const statusOf = async (day = YESTERDAY) => (await dayOf(day))?.reportStatus();
const silent = () =>
  CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' });
const askErase = async (day = YESTERDAY) => {
  const found = await dayOf(day);
  if (!found) throw new Error('дня нет');
  expectOk(found.askErase('cccccccc-cccc-4ccc-8ccc-cccccccccccc', NIGHT));
  await env.studyDays.save(found);
};

beforeEach(() => {
  env = makeEnv(NIGHT);
  reports = new ReportsStub();
  const deps = {
    ...env.deps,
    facades: new ModuleFacades([reports.facade]),
  };
  job = new SyncStreamReportsJob(deps, StreamModuleDef);
  env.seedStreams(streamOf('active', { title: 'Основы JS' }));
  env.seedStudents(student());
});

describe('SyncStreamReportsJob — запись', () => {
  it('вчерашний день — одна запись в полис потока, отметка «лежит»', async () => {
    const report = await runAt(NIGHT);

    expect(report).toMatchObject({ processed: 1, failed: 0 });
    expect(reports.inputs).toStrictEqual([
      { reportId: REPORT, polisId: POLIS, day: YESTERDAY, text: TEXT },
    ]);
    expect(await statusOf()).toBe('sent');
  });

  it('повтор прогона ничего не пишет и polis не зовёт', async () => {
    await runAt(NIGHT);

    const second = await runAt(NIGHT + 10 * MINUTE);

    expect(second.processed).toBe(0);
    expect(reports.calls).toStrictEqual(['recordAppReport']);
  });

  it('день без занятий — ни записи, ни отметки', async () => {
    env.seedStudents(student({ steps: [issued(STEP_1, NOON - DAY)] }));

    const report = await runAt(NIGHT);

    expect(report.processed).toBe(0);
    expect(reports.calls).toStrictEqual([]);
    expect(await dayOf()).toBeUndefined();
  });

  it('незапущенный поток не пишем', async () => {
    env.seedStreams(streamOf('enrollment'));

    expect((await runAt(NIGHT)).processed).toBe(0);
  });

  it('завершённый вчера поток свой день получает', async () => {
    env.seedStreams(streamOf('completed', { completedAt: NOON + HOUR }));

    await runAt(NIGHT);

    expect(await statusOf()).toBe('sent');
  });

  it('день со сводкой, ушедшей вечером, тоже получает запись', async () => {
    const uuid = StudyDayId.of(STREAM, YESTERDAY);
    const day = expectOk(
      StudyDayAr.create({ uuid, streamId: STREAM, day: YESTERDAY }, NOON),
    );
    expectOk(
      day.sendSummary(
        { streamTitle: 'Основы JS', mentorId: uuid, total: 1, students: [] },
        NOON,
      ),
    );
    await env.studyDays.save(day);

    await runAt(NIGHT);

    expect(await statusOf()).toBe('sent');
    expect((await dayOf())?.isSummarySent()).toBe(true);
  });

  it('polis молчит — отметка «ждёт», следующий прогон доводит', async () => {
    reports.refuse('recordAppReport', silent());

    const first = await runAt(NIGHT);

    expect(first.failed).toBe(1);
    expect(await statusOf()).toBe('pending');

    reports.restore();
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('sent');
    expect(reports.reports.size).toBe(1);
  });

  it('ответ потерялся: запись уже лежит — это успех', async () => {
    reports.put(REPORT, {
      polisId: POLIS,
      day: YESTERDAY,
      text: 'другие слова',
      erased: false,
    });

    const report = await runAt(NIGHT);

    expect(report.failed).toBe(0);
    expect(await statusOf()).toBe('sent');
    expect(reports.reports.get(REPORT)?.input.text).toBe('другие слова');
  });

  it('стёртое в polis не пишем снова', async () => {
    reports.put(REPORT, {
      polisId: POLIS,
      day: YESTERDAY,
      text: TEXT,
      erased: true,
    });

    await runAt(NIGHT);

    expect(await statusOf()).toBe('erased');
  });

  it('день уже поздно писать — пропуск с записью в журнал, без повторов', async () => {
    reports.refuse(
      'recordAppReport',
      ReportErrors.DAY_LATE.make({ latest: YESTERDAY }),
    );

    await runAt(NIGHT);
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(reports.calls).toStrictEqual(['recordAppReport']);
    const warned = env.ctx.logs.filter((it) => it.level === 'warn');
    expect(warned.length).toBeGreaterThan(0);
  });

  it('начатое повторяется и на следующий день — не дольше 7 дней', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();

    await runAt(NIGHT + 3 * DAY);

    expect(await statusOf()).toBe('sent');
    expect(reports.reports.get(REPORT)?.input.text).toBe(TEXT);
  });

  it('старше 7 дней не повторяется, в журнале — одна строка', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    reports.restore();

    const late = await runAt(NIGHT + 7 * DAY);

    await runAt(NIGHT + 7 * DAY + 10 * MINUTE);

    expect(late.processed).toBe(1);
    expect(reports.calls).toStrictEqual(['recordAppReport']);
    expect(await statusOf()).toBe('skipped');
    const gaveUp = env.ctx.logs.filter(
      (it) => it.level === 'warn' && it.message.includes('перестали'),
    );
    expect(gaveUp).toHaveLength(1);
  });

  it('сбой одного потока другому не мешает', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM, title: 'CSS' }));
    env.seedStudents(
      student({
        uuid: '00000000-0000-4000-8000-000000000077',
        userId: '10000000-0000-4000-8000-000000000077',
        streamId: OTHER_STREAM,
      }),
    );
    reports.put(REPORT, {
      polisId: POLIS,
      day: YESTERDAY,
      text: TEXT,
      erased: false,
    });
    env.studyDays.failOn(StudyDayId.of(OTHER_STREAM, YESTERDAY));

    const report = await runAt(NIGHT);

    expect(report).toMatchObject({ processed: 1, failed: 1 });
    expect(await statusOf()).toBe('sent');
  });
});

describe('SyncStreamReportsJob — сбой чтения', () => {
  /** Вчера записано и просят стереть; сегодня — снова занимались. */
  const asked = async () => {
    await runAt(NIGHT);
    await askErase();
    env.seedStudents(
      student({ steps: [done(STEP_1, NOON + DAY - MINUTE, NOON + DAY)] }),
    );
  };

  it('второй поток не читается — первый записан, стирание исполнено', async () => {
    await asked();
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM, title: 'CSS' }));
    const read = env.students.findByStream.bind(env.students);
    env.students.findByStream = async (streamId) => {
      if (streamId === OTHER_STREAM) throw new Error('не читается');
      return read(streamId);
    };

    const report = await runAt(NIGHT + DAY);

    expect(report).toMatchObject({ processed: 2, failed: 1 });
    expect(await statusOf('2026-12-30')).toBe('sent');
    expect(await statusOf()).toBe('erased');
  });

  it('список потоков не читается — стирание всё равно исполнено', async () => {
    await asked();
    env.streams.findAll = async () => {
      throw new Error('не читается');
    };
    env.ctx.setNow(NIGHT + DAY);

    const res = await job.handle(Trace.forJob(SyncStreamReportsJobDef));

    expect(res.ok).toBe(false);
    expect(await statusOf()).toBe('erased');
  });
});

describe('SyncStreamReportsJob — стирание', () => {
  it('по просьбе — слова стёрты, отметка «стёрта»; повтор не зовёт', async () => {
    await runAt(NIGHT);
    await askErase();

    await runAt(NIGHT + 10 * MINUTE);
    await runAt(NIGHT + 20 * MINUTE);

    expect(reports.reports.get(REPORT)?.erased).toBe(true);
    expect(await statusOf()).toBe('erased');
    expect(reports.calls).toStrictEqual(['recordAppReport', 'eraseReport']);
  });

  it('просьба исполняется и через месяц', async () => {
    await runAt(NIGHT);
    await askErase();

    await runAt(NIGHT + 30 * DAY);

    expect(reports.reports.get(REPORT)?.erased).toBe(true);
  });

  it('polis молчит — просьба ждёт', async () => {
    await runAt(NIGHT);
    await askErase();
    reports.refuse('eraseReport', silent());

    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('erasing');
    reports.restore();
    await runAt(NIGHT + 20 * MINUTE);
    expect(await statusOf()).toBe('erased');
  });

  it('записи в polis нет (не дошла) — считаем стёртой и не пишем', async () => {
    reports.refuse('recordAppReport', silent());
    await runAt(NIGHT);
    await askErase();
    reports.restore();

    await runAt(NIGHT + 10 * MINUTE);
    await runAt(NIGHT + 20 * MINUTE);

    expect(await statusOf()).toBe('erased');
    expect(reports.reports.size).toBe(0);
  });
});
