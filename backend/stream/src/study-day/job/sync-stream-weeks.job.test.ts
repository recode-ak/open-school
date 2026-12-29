import { beforeEach, describe, expect, it } from 'bun:test';
import { ReportErrors } from '@o-scl/domain/reports/contract';
import {
  StreamModuleDef,
  type StudentState,
  StudyDayAr,
  SyncStreamWeeksJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  closedSession,
  done,
  issued,
  makeEnv,
  OTHER_STREAM,
  SCHOOL_POLIS,
  STEP_1,
  STEP_2,
  STREAM,
  streamOf,
  studentState,
} from '../../student/uc/student-uc.fixture';
import { StreamWeekReportId } from '../stream-week-report-id';
import { StudyDayId } from '../study-day-id';
import { WeeksStub } from '../weeks-stub.fixture';
import { SyncStreamWeeksJob } from './sync-stream-weeks.job';

// Недели групп в polis: когда и о ком пишем, повтор, ответы polis. Слова
// считает `StreamWeekReport`, здесь — проводка. Неделя — 28.12–03.01.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Понедельник 4 января 2027, 0:00 по школе (Asia/Oral, UTC+5). */
const MONDAY = Date.UTC(2027, 0, 3, 19);
const WEDNESDAY_NOON = Date.UTC(2026, 11, 30, 7);
const [FROM, TO] = ['2026-12-28', '2027-01-03'];
const polisOf = (streamId: string) =>
  new DerivedPolisIds(SCHOOL_POLIS, streamId).polisId;
const POLIS = polisOf(STREAM);
const REPORT = StreamWeekReportId.of(STREAM, TO);
const TEXT =
  'Занимался один человек. Закончен один урок и один учебный проект.';

const steps = (at: number) => [
  done(STEP_1, at - MINUTE, at),
  done(STEP_2, at, at + MINUTE),
];
const student = (
  extra: Partial<StudentState> = {},
  status: StudentState['status'] = 'active',
) => studentState(status, { steps: steps(WEDNESDAY_NOON), ...extra });
const another = (extra: Partial<StudentState> = {}) =>
  student({ uuid: testUuid('b'), userId: testUuid('b-user'), ...extra });

let env: ReturnType<typeof makeEnv>;
let weeks: WeeksStub;
let job: SyncStreamWeeksJob;

const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SyncStreamWeeksJobDef)));
};
const mondayOf = (streamId = STREAM) =>
  env.studyDays.findById(StudyDayId.of(streamId, '2027-01-04'));
const statusOf = async (streamId = STREAM) =>
  (await mondayOf(streamId))?.weekReportStatus();
const silent = () =>
  CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' });
const REFUSED = CoreErrors.INPUT_VALIDATION.make({ issues: [] });
const warned = () =>
  env.ctx.logs.filter((it) => it.level === 'warn' && it.meta?.streamId);

beforeEach(() => {
  env = makeEnv(MONDAY);
  weeks = new WeeksStub();
  job = new SyncStreamWeeksJob(
    { ...env.deps, facades: new ModuleFacades([weeks.facade]) },
    StreamModuleDef,
  );
  env.seedStreams(streamOf('active', { title: 'Основы JS' }));
  env.seedStudents(student());
});

describe('SyncStreamWeeksJob — запись', () => {
  it('понедельник 0:00 — одна запись в проект потока: ни цели, ни имён, ни минут; дальше тихо', async () => {
    env.seedStudents(
      student({
        studySessions: [
          closedSession(WEDNESDAY_NOON - HOUR, WEDNESDAY_NOON, 'self'),
        ],
      }),
    );

    expect(await runAt(MONDAY)).toMatchObject({ processed: 1, failed: 0 });
    expect(await runAt(MONDAY + 5 * HOUR)).toMatchObject({ processed: 0 });
    await runAt(MONDAY + 6 * DAY);

    expect(weeks.sent).toStrictEqual([
      { reportId: REPORT, polisId: POLIS, from: FROM, to: TO, text: TEXT },
    ]);
    expect(await statusOf()).toBe('sent');
    expect(warned()).toStrictEqual([]);
  });

  it('воскресенье 23:59 — рано: неделя не кончилась, а прошлой школа не дописывает', async () => {
    env.seedStudents(student({ steps: steps(WEDNESDAY_NOON - 7 * DAY) }));

    await runAt(MONDAY - MINUTE);

    expect(weeks.sent).toStrictEqual([]);
  });

  it('школа лежала весь понедельник — неделя записана во вторник', async () => {
    await runAt(MONDAY + DAY + HOUR);

    expect(weeks.accepted).toMatchObject([{ to: TO, text: TEXT }]);
  });

  it('никто не занимался — ни записи, ни отметки; в журнале раз за неделю', async () => {
    env.seedStudents(student({ steps: [issued(STEP_1, WEDNESDAY_NOON)] }));

    expect(await runAt(MONDAY)).toMatchObject({ processed: 0, failed: 0 });
    await runAt(MONDAY + 10 * MINUTE);

    expect(weeks.sent).toStrictEqual([]);
    expect(await mondayOf()).toBeUndefined();
    expect(warned()).toMatchObject([{ meta: { streamId: STREAM, day: TO } }]);
  });

  it('сделанное в понедельник после полуночи — уже другая неделя', async () => {
    env.seedStudents(student({ steps: steps(MONDAY + MINUTE) }));

    await runAt(MONDAY + HOUR);

    expect(weeks.sent).toStrictEqual([]);
  });

  it('ушёл посреди недели — сделанное до ухода группой сделано', async () => {
    env.seedStudents(student({}, 'abandoned'), another());

    await runAt(MONDAY);

    expect(weeks.accepted).toMatchObject([
      {
        text: 'Занимались двое. Закончено два урока и два учебных проекта.',
      },
    ]);
  });

  it.each([
    ['завершён', 'completed'],
    ['завершён и убран в архив', 'archived'],
  ] as const)(
    'поток %s посреди недели — пишем; неделей раньше — нет',
    async (_, status) => {
      const ended = (completedAt: number) =>
        env.seedStreams(streamOf(status, { completedAt }));
      ended(MONDAY - 7 * DAY - HOUR);
      await runAt(MONDAY);
      expect(weeks.sent).toStrictEqual([]);

      ended(WEDNESDAY_NOON + HOUR);
      await runAt(MONDAY);
      expect(weeks.accepted).toMatchObject([{ polisId: POLIS, text: TEXT }]);
    },
  );

  it('понедельник со своей сводкой — та же запись, сводка и день целы', async () => {
    const monday = expectOk(
      StudyDayAr.create(
        {
          uuid: StudyDayId.of(STREAM, '2027-01-04'),
          streamId: STREAM,
          day: '2027-01-04',
        },
        MONDAY,
      ),
    );
    expectOk(monday.beginReport(MONDAY));
    await env.studyDays.save(monday);

    await runAt(MONDAY + HOUR);

    expect(await statusOf()).toBe('sent');
    expect((await mondayOf())?.reportStatus()).toBe('pending');
  });

  it('конец урока ждёт polis — группа ждёт его, но в 4:50 пишет, что есть', async () => {
    const begun = {
      action: 'completeStep',
      at: MONDAY - MINUTE,
      calledAt: MONDAY - MINUTE,
      stepId: STEP_2,
    } as const;
    env.seedStudents(
      student({ steps: [done(STEP_1, WEDNESDAY_NOON, WEDNESDAY_NOON)], begun }),
    );

    await runAt(MONDAY);
    await runAt(MONDAY + 4 * HOUR + 40 * MINUTE);
    expect(weeks.sent).toStrictEqual([]);

    await runAt(MONDAY + 4 * HOUR + 50 * MINUTE);
    expect(weeks.accepted).toMatchObject([
      { text: 'Занимался один человек. Сделан 1 шаг.' },
    ]);
  });

  it('кроме этого конца урока ничего нет — в журнале, что ждём polis; дошёл — неделя записана', async () => {
    const at = MONDAY - MINUTE;
    env.seedStudents(
      student({
        steps: [issued(STEP_1, at - HOUR)],
        begun: { action: 'completeStep', at, calledAt: at, stepId: STEP_1 },
      }),
    );

    await runAt(MONDAY + 4 * HOUR + 50 * MINUTE);
    await runAt(MONDAY + 5 * HOUR);

    expect(weeks.sent).toStrictEqual([]);
    expect(warned()).toMatchObject([
      {
        message: expect.stringContaining('конец урока ждёт polis'),
        meta: { streamId: STREAM, day: TO },
      },
    ]);

    env.seedStudents(student({ steps: [done(STEP_1, at - HOUR, at)] }));
    await runAt(MONDAY + 6 * HOUR);
    expect(weeks.accepted).toMatchObject([
      { text: 'Занимался один человек. Сделан 1 шаг.' },
    ]);
  });
});

describe('SyncStreamWeeksJob — повтор и ответы polis', () => {
  it.each([
    ['молчит — предупреждение', silent(), 'warn'],
    ['отказал — ошибка: чинить код', REFUSED, 'error'],
  ] as const)('polis %s; неделя ждёт', async (_name, refusal, level) => {
    weeks.refuse(refusal);

    expect(await runAt(MONDAY)).toMatchObject({ processed: 0, failed: 1 });

    expect(env.ctx.logs.map((it) => it.level)).toStrictEqual([level]);
    expect(await statusOf()).toBe('pending');
  });

  it('polis молчит — ждёт; через три дня те же слова, хоть люди и ушли дальше', async () => {
    weeks.refuse(silent());
    expect(await runAt(MONDAY)).toMatchObject({ processed: 0, failed: 1 });
    expect(await statusOf()).toBe('pending');
    weeks.restore();
    env.seedStudents(
      student(
        {
          steps: [
            ...steps(WEDNESDAY_NOON),
            done(testUuid('next'), MONDAY, MONDAY),
          ],
        },
        'abandoned',
      ),
      another({ steps: steps(MONDAY + HOUR) }),
    );

    await runAt(MONDAY + 3 * DAY);

    const [first, second] = weeks.sent;
    expect(weeks.sent).toHaveLength(2);
    expect(second).toStrictEqual(first);
    expect(await statusOf()).toBe('sent');
  });

  it('ответ потерян — запись одна, хотя бы слова и изменились', async () => {
    weeks.refuse(silent());
    await runAt(MONDAY);
    weeks.restore();
    const [lost] = weeks.sent;
    if (!lost) throw new Error('вызова не было');
    weeks.accepted.push({ ...lost, text: 'Прежние слова.' });

    expect(await runAt(MONDAY + 10 * MINUTE)).toMatchObject({ failed: 0 });

    expect(await statusOf()).toBe('sent');
    expect(weeks.accepted).toMatchObject([{ text: 'Прежние слова.' }]);
  });

  it('откат срезал отметку — пишет снова с тем же id, второй записи нет', async () => {
    await runAt(MONDAY);
    const monday = await mondayOf();
    if (!monday) throw new Error('отметки нет');
    const { weekReport: _cut, ...earlier } = monday.snapshot();
    env.studyDays.seed(earlier);

    await runAt(MONDAY + DAY);

    expect(weeks.sent).toHaveLength(2);
    expect(weeks.accepted).toHaveLength(1);
    expect(await statusOf()).toBe('sent');
  });

  it('повторяем до следующего понедельника, потом пропуск и одна строка в журнале', async () => {
    weeks.refuse(silent());
    await runAt(MONDAY);
    await runAt(MONDAY + 7 * DAY - 10 * MINUTE);
    expect(await statusOf()).toBe('pending');
    weeks.restore();

    await runAt(MONDAY + 7 * DAY);
    await runAt(MONDAY + 7 * DAY + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(weeks.accepted).toStrictEqual([]);
    const gaveUp = warned().filter((it) => it.message.includes('перестали'));
    expect(gaveUp).toMatchObject([
      { meta: { streamId: STREAM, monday: '2027-01-04' } },
    ]);
  });

  it('потока при повторе не нашлось — пропуск с записью в журнал', async () => {
    weeks.refuse(silent());
    await runAt(MONDAY);
    weeks.restore();
    env.streams.findById = async () => undefined;

    await runAt(MONDAY + 10 * MINUTE);

    expect(await statusOf()).toBe('skipped');
    expect(warned()).toHaveLength(1);
  });

  it.each([
    ['стёрта', ReportErrors.ERASED.make(), 'erased'],
    ['поздно', ReportErrors.DAY_LATE.make({ latest: FROM }), 'skipped'],
  ] as const)('%s — больше не пишем', async (_name, refusal, status) => {
    weeks.refuse(refusal);

    await runAt(MONDAY);
    await runAt(MONDAY + 10 * MINUTE);

    expect(await statusOf()).toBe(status);
    expect(weeks.sent).toHaveLength(1);
  });

  it('polis отказал одному потоку — другой записан, а этот повторится', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
    env.seedStudents(another({ streamId: OTHER_STREAM }));
    weeks.refuse(REFUSED, POLIS);

    expect(await runAt(MONDAY)).toMatchObject({ processed: 1, failed: 1 });
    expect(await statusOf()).toBe('pending');
    expect(await statusOf(OTHER_STREAM)).toBe('sent');

    weeks.restore();
    await runAt(MONDAY + 10 * MINUTE);
    expect(await statusOf()).toBe('sent');
  });

  it('студенты одного потока не читаются — другой записан', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
    const read = env.students.findByStream.bind(env.students);
    env.students.findByStream = async (streamId) => {
      if (streamId === OTHER_STREAM) throw new Error('не читается');
      return read(streamId);
    };

    expect(await runAt(MONDAY)).toMatchObject({ processed: 1, failed: 1 });
    expect(await statusOf()).toBe('sent');
  });
});
