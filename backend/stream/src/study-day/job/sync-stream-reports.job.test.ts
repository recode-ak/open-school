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
  closedSession,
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

/** Занятие на столько минут; шаг — у `student`. */
const studied = (minutes: number): Partial<StudentState> => ({
  studySessions: [closedSession(NOON - minutes * MINUTE, NOON, 'self')],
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
/** Просьба стереть, как её оставила в файле v0.39.0. */
const askedToErase = async () => {
  const found = await dayOf();
  if (!found) throw new Error('дня нет');
  env.studyDays.seed({
    ...found.snapshot(),
    report: {
      status: 'erasing',
      askedBy: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    },
  });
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

  it('минуты дня — вместе со словами', async () => {
    env.seedStudents(student(studied(40)));

    await runAt(NIGHT);

    expect(reports.inputs).toMatchObject([{ text: TEXT, minutes: 40 }]);
  });

  it('шаг есть, а времени 0 — запись уходит без минут: ноль polis не примет', async () => {
    env.seedStudents(student(studied(0)));

    expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 0 });

    expect(reports.inputs).toMatchObject([{ text: TEXT }]);
    expect(reports.inputs[0]).not.toHaveProperty('minutes');
  });

  it('день, записанный без минут, не трогаем: повторный прогон polis не зовёт', async () => {
    await runAt(NIGHT);
    env.seedStudents(student(studied(40)));

    expect((await runAt(NIGHT + 10 * MINUTE)).processed).toBe(0);

    expect(reports.calls).toStrictEqual(['recordAppReport']);
    expect(reports.inputs[0]).not.toHaveProperty('minutes');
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

  it.each([
    ['завершённый', 'completed'],
    ['завершённый и убранный в архив', 'archived'],
  ] as const)('%s вчера поток свой день получает', async (_, status) => {
    env.seedStreams(streamOf(status, { completedAt: NOON + HOUR }));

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
        {
          streamTitle: 'Основы JS',
          mentorId: uuid,
          total: 1,
          studiedYesterday: 0,
          students: [],
          studied: [],
          absent: [],
        },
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

  it('ответ потерялся, а минуты выросли — лежит первая запись, это успех', async () => {
    reports.put(REPORT, {
      polisId: POLIS,
      day: YESTERDAY,
      text: TEXT,
      minutes: 38,
      erased: false,
    });
    env.seedStudents(student(studied(40)));

    expect(await runAt(NIGHT)).toMatchObject({ processed: 1, failed: 0 });

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs).toMatchObject([{ minutes: 38 }]);
  });

  it('polis старше v0.23.0 минут не принял — ждёт и повторяет, после подъёма доходит', async () => {
    env.seedStudents(student(studied(40)));
    reports.refuse(
      'recordAppReport',
      CoreErrors.INPUT_VALIDATION.make({ issues: [] }),
    );

    expect(await runAt(NIGHT)).toMatchObject({ processed: 0, failed: 1 });
    expect(await statusOf()).toBe('pending');

    reports.restore();
    await runAt(NIGHT + 10 * MINUTE);

    expect(await statusOf()).toBe('sent');
    expect(reports.inputs).toMatchObject([{ minutes: 40 }]);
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

describe('SyncStreamReportsJob — шаг ещё ждёт polis', () => {
  const OTHER_STUDENT = '00000000-0000-4000-8000-000000000078';
  /** 30 декабря, 00:00 по школе. */
  const MIDNIGHT = NIGHT - 5 * MINUTE;
  const LATE = MIDNIGHT - MINUTE;
  const FULL = 'Занимались двое. Начато два учебных проекта.';
  const other = (extra: Partial<StudentState>) =>
    student({
      uuid: OTHER_STUDENT,
      userId: '10000000-0000-4000-8000-000000000078',
      ...extra,
    });
  /** Конец урока, на который polis не ответил: в шагах его пока нет. */
  const begun = (at: number, extra: Partial<StudentState> = {}) =>
    other({
      steps: [issued(STEP_1, NOON - DAY)],
      begun: { action: 'completeStep', at, calledAt: at, stepId: STEP_1 },
      ...extra,
    });
  const arrived = () => other({ steps: [done(STEP_1, NOON - DAY, LATE)] });
  /** Вчера не занимался. */
  const idle = () => student({ steps: [issued(STEP_1, NOON - DAY)] });
  const written = () => reports.inputs.map(({ text }) => text);

  it('начат в 23:59 — запись ждёт и пишется уже с ним', async () => {
    env.seedStudents(student(), begun(LATE));

    const waiting = await runAt(NIGHT);
    expect(waiting).toMatchObject({ processed: 0, failed: 0 });
    expect(reports.calls).toStrictEqual([]);
    expect(await dayOf()).toBeUndefined();

    env.seedStudents(student(), arrived());
    await runAt(NIGHT + 10 * MINUTE);

    expect(written()).toStrictEqual([FULL]);
    expect(await statusOf()).toBe('sent');
  });

  it('не дошёл — последний прогон до 5:00 пишет, что есть', async () => {
    env.seedStudents(student(), begun(LATE));

    await runAt(MIDNIGHT + 4 * HOUR + 40 * MINUTE);
    expect(reports.calls).toStrictEqual([]);

    await runAt(MIDNIGHT + 4 * HOUR + 50 * MINUTE);
    expect(written()).toStrictEqual([TEXT]);
    expect(await statusOf()).toBe('sent');

    env.seedStudents(student(), arrived());
    await runAt(MIDNIGHT + 5 * HOUR);
    expect(written()).toStrictEqual([TEXT]);
  });

  it('кроме него, никто не занимался — ждёт и пишет, когда дошёл, хоть и днём', async () => {
    env.seedStudents(idle(), begun(LATE));

    await runAt(NIGHT);
    await runAt(MIDNIGHT + 5 * HOUR);
    expect(await dayOf()).toBeUndefined();

    env.seedStudents(arrived());
    await runAt(MIDNIGHT + 10 * HOUR);
    expect(await statusOf()).toBe('sent');
  });

  it.each([
    ['начат после полуночи', begun(MIDNIGHT)],
    ['начат позавчера', begun(LATE - DAY)],
    [
      'начато другое действие',
      begun(LATE, { begun: { action: 'drop', at: LATE, calledAt: LATE } }),
    ],
  ])('%s — запись не ждёт', async (_name, held) => {
    env.seedStudents(student(), held);

    await runAt(NIGHT);

    expect(written()).toStrictEqual([TEXT]);
  });

  it('другой поток не ждёт', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM, title: 'CSS' }));
    env.seedStudents(
      begun(LATE),
      student({
        uuid: '00000000-0000-4000-8000-000000000077',
        userId: '10000000-0000-4000-8000-000000000077',
        streamId: OTHER_STREAM,
      }),
    );

    await runAt(NIGHT);

    expect(await dayOf()).toBeUndefined();
    const day = await env.studyDays.findById(
      StudyDayId.of(OTHER_STREAM, YESTERDAY),
    );
    expect(day?.reportStatus()).toBe('sent');
  });
});

describe('SyncStreamReportsJob — сбой чтения', () => {
  /** Вчера записано и просят стереть; сегодня — снова занимались. */
  const asked = async () => {
    await runAt(NIGHT);
    await askedToErase();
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

describe('SyncStreamReportsJob — просьба стереть из файла v0.39.0', () => {
  it('слова стёрты, отметка «стёрта»; следующий прогон не стирает и не пишет', async () => {
    await runAt(NIGHT);
    await askedToErase();

    await runAt(NIGHT + 10 * MINUTE);
    await runAt(NIGHT + 20 * MINUTE);

    expect(reports.reports.get(REPORT)?.erased).toBe(true);
    expect(await statusOf()).toBe('erased');
    expect(reports.calls).toStrictEqual(['recordAppReport', 'eraseReport']);
  });

  it('исполняется и через месяц', async () => {
    await runAt(NIGHT);
    await askedToErase();

    await runAt(NIGHT + 30 * DAY);

    expect(reports.reports.get(REPORT)?.erased).toBe(true);
  });

  it('polis молчит — ждёт следующего прогона', async () => {
    await runAt(NIGHT);
    await askedToErase();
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
    await askedToErase();
    reports.restore();

    await runAt(NIGHT + 10 * MINUTE);
    await runAt(NIGHT + 20 * MINUTE);

    expect(await statusOf()).toBe('erased');
    expect(reports.reports.size).toBe(0);
  });
});
