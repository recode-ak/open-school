import { beforeEach, describe, expect, it } from 'bun:test';
import {
  SendDaySummariesJobDef,
  StreamModuleDef,
  type StudentState,
  StudyDayAr,
} from '@o-scl/domain/stream';
import { JobSchedulePlanner, ServiceUnavailable, Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import {
  closedSession,
  done,
  issued,
  MENTOR_ID,
  makeEnv,
  OTHER_STREAM,
  STEP_1,
  STEP_2,
  STREAM,
  streamOf,
  studentState,
} from '../../student/uc/student-uc.fixture';
import { StudyDayId } from '../study-day-id';
import { SendDaySummariesJob } from './send-day-summaries.job';

// Вечерние сводки: когда шлём, кому и что не шлём дважды. Что в сводке, считает
// `StudyDayDqs` (его тесты), здесь — проводка: окно 22:00–24:00 по школе
// (Asia/Oral, UTC+5: 17:00–19:00 UTC), отметка дня, сбои polis и записи.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** 29 декабря 2026, 22:00 по школе. */
const TEN = Date.UTC(2026, 11, 29, 17);
const MIDNIGHT = TEN + 2 * HOUR;
const NOON = TEN - 10 * HOUR;

const TO_STUDENT = 'stream.study-day.studentSummaryDue';
const TO_MENTOR = 'stream.study-day.streamSummaryDue';

const record = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const user = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Студент `n` потока; без `extra` — учится, но сегодня не занимался. */
const student = (n: number, extra: Partial<StudentState> = {}) =>
  studentState('active', {
    uuid: record(n),
    userId: user(n),
    steps: [issued(STEP_1, NOON - DAY)],
    ...extra,
  });
/** Шаг, сделанный в момент `at`. */
const step = (stepId: string, at: number) => done(stepId, at - MINUTE, at);

let env: ReturnType<typeof makeEnv>;
let job: SendDaySummariesJob;

/** Школа запущена заново: память процесса новая, записи прежние. */
const restart = () => {
  job = new SendDaySummariesJob(env.deps, StreamModuleDef);
};
const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SendDaySummariesJobDef)));
};
/** Кому ушло: студентам — их `userId`, ментору — id потока. */
const toStudents = () =>
  env.ctx.published
    .filter((e) => e.name === TO_STUDENT)
    .map((e) => (e.payload as { userId: string }).userId);
const toMentor = () =>
  env.ctx.published
    .filter((e) => e.name === TO_MENTOR)
    .map((e) => (e.payload as { streamId: string }).streamId);

beforeEach(() => {
  env = makeEnv(TEN);
  restart();
  env.seedStreams(streamOf('active', { title: 'Основы JS' }));
  env.seedStudents(student(1, { steps: [step(STEP_1, NOON)] }), student(2));
});

describe('SendDaySummariesJob — когда', () => {
  it('расписание: школа поднялась в любую минуту — прогоны в 22:00, 22:10, 22:20', () => {
    const planner = new JobSchedulePlanner();
    const next = (after: number) =>
      planner.nextRunAfter(SendDaySummariesJobDef.schedule, after);

    const first = next(TEN - 6 * MINUTE - 17_000);

    expect([first, next(first), next(next(first))]).toEqual([
      TEN,
      TEN + 10 * MINUTE,
      TEN + 20 * MINUTE,
    ]);
  });

  it('21:59 — рано: ничего не читает и не шлёт; 22:00 — сводка ушла', async () => {
    let asked = 0;
    const findAll = env.streams.findAll;
    env.streams.findAll = (filter) => {
      asked += 1;
      return findAll(filter);
    };

    await runAt(TEN - MINUTE);
    expect(asked).toBe(0);
    expect(env.ctx.published).toEqual([]);

    await runAt(TEN);
    expect(toStudents()).toEqual([user(1)]);
    expect(toMentor()).toEqual([STREAM]);
    expect(
      env.studyDays.restored(StudyDayId.of(STREAM, '2026-12-29'))?.snapshot(),
    ).toMatchObject({
      streamId: STREAM,
      day: '2026-12-29',
      summarySentAt: TEN,
    });
  });

  it('повтор в тот же вечер и перезапуск школы второй сводки не дают', async () => {
    await runAt(TEN);
    const sent = env.ctx.published.length;

    await runAt(TEN + 10 * MINUTE);
    restart();
    await runAt(TEN + 20 * MINUTE);

    expect(env.ctx.published).toHaveLength(sent);
  });

  it('polis молчит в 22:00 — прогоном через 10 минут уходит тот же день: счёт до 22:00', async () => {
    env.seedStudents(
      student(1, {
        steps: [step(STEP_1, NOON), step(STEP_2, TEN + 5 * MINUTE)],
      }),
    );
    const findByStream = env.students.findByStream;
    env.students.findByStream = async () => {
      throw new ServiceUnavailable('polis');
    };
    await runAt(TEN);
    expect(env.ctx.published).toEqual([]);
    expect(env.studyDays.saved).toEqual([]);

    env.students.findByStream = findByStream;
    await runAt(TEN + 10 * MINUTE);

    expect(
      env.ctx.published.find((e) => e.name === TO_STUDENT)?.payload,
    ).toMatchObject({ day: '2026-12-29', work: { steps: 1 } });
  });

  it('polis не отдаёт и потоки — прогон просит повтора, следующий шлёт', async () => {
    const findAll = env.streams.findAll;
    env.streams.findAll = async () => {
      throw new ServiceUnavailable('polis');
    };
    const failed = await job.handle(Trace.forJob(SendDaySummariesJobDef));
    expect(failed.ok).toBe(false);

    env.streams.findAll = findAll;
    await runAt(TEN + 10 * MINUTE);
    expect(toMentor()).toEqual([STREAM]);
  });

  it('промолчал до полуночи — ночью не шлём; следующим вечером вчерашний день — целиком', async () => {
    await runAt(MIDNIGHT);
    await runAt(MIDNIGHT + 9 * HOUR);
    expect(env.ctx.published).toEqual([]);

    await runAt(TEN + DAY);

    const { payload } =
      env.ctx.published.find((e) => e.name === TO_STUDENT) ?? {};
    expect(payload).toMatchObject({
      day: '2026-12-30',
      userId: user(1),
      yesterday: { part: 'whole', steps: 1 },
    });
    expect(payload).not.toHaveProperty('work');
  });

  it('сделанное после 22:00 — завтра: вчерашняя сводка была, поэтому «ещё»', async () => {
    await runAt(TEN);
    env.seedStudents(
      student(1, {
        steps: [step(STEP_1, NOON), step(STEP_2, TEN + 30 * MINUTE)],
      }),
    );

    await runAt(TEN + DAY);

    expect(env.ctx.published.at(-1)?.payload).toMatchObject({
      day: '2026-12-30',
      students: [{ userId: user(1), yesterday: { part: 'more', steps: 1 } }],
    });
  });
});

describe('SendDaySummariesJob — шаг ещё ждёт polis', () => {
  /** Конец урока, на который polis не ответил: в шагах его пока нет. */
  const begun = (
    at: number,
    action: NonNullable<StudentState['begun']>['action'] = 'completeStep',
  ) => ({
    steps: [issued(STEP_1, NOON - DAY)],
    begun: {
      action,
      at,
      calledAt: at,
      ...(action === 'completeStep' && { stepId: STEP_1 }),
    },
  });
  const seedOther = () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
  };

  it('сделан до 22:00 — поток ждёт, другие потоки нет; дошёл — сводка с этим шагом', async () => {
    seedOther();
    env.seedStudents(student(1, begun(TEN - 1)), student(2));

    await runAt(TEN);
    expect(toStudents()).toEqual([]);
    expect(toMentor()).toEqual([OTHER_STREAM]);
    expect(env.studyDays.restored(StudyDayId.of(STREAM, '2026-12-29'))).toBe(
      undefined,
    );

    env.seedStudents(student(1, { steps: [step(STEP_1, TEN - 1)] }));
    await runAt(TEN + 10 * MINUTE);

    expect(toMentor()).toEqual([OTHER_STREAM, STREAM]);
    expect(
      env.ctx.published.find((e) => e.name === TO_STUDENT)?.payload,
    ).toMatchObject({ day: '2026-12-29', work: { steps: 1 } });
  });

  it('не дошёл до полуночи — сводки за этот день нет, а завтрашняя его уже не ждёт', async () => {
    env.seedStudents(student(1, begun(NOON)), student(2));

    await runAt(MIDNIGHT - MINUTE);
    await runAt(MIDNIGHT);
    expect(env.ctx.published).toEqual([]);

    await runAt(TEN + DAY);
    expect(toMentor()).toEqual([STREAM]);
  });

  it('сделан после 22:00 или начато другое действие — сводка не ждёт', async () => {
    env.seedStudents(student(1, begun(TEN)), student(2, begun(NOON, 'drop')));

    await runAt(TEN + 10 * MINUTE);

    expect(toMentor()).toEqual([STREAM]);
  });
});

describe('SendDaySummariesJob — кому', () => {
  it('не занимался — студенту ничего, ментору — пустой день', async () => {
    env.seedStudents(student(1), student(2));

    await runAt(TEN);

    expect(env.ctx.published).toMatchObject([
      {
        name: TO_MENTOR,
        payload: {
          streamId: STREAM,
          streamTitle: 'Основы JS',
          mentorId: MENTOR_ID,
          total: 2,
          students: [],
        },
      },
    ]);
  });

  it('занятие 10 минут без шагов — уже сводка, 9 — нет', async () => {
    const sat = (minutes: number) => ({
      studySessions: [closedSession(NOON, NOON + minutes * MINUTE, 'self')],
    });
    env.seedStudents(student(1, sat(9)), student(2, sat(10)));

    await runAt(TEN);

    expect(toStudents()).toEqual([user(2)]);
  });

  it('ушедшему — ничего, и ментору о нём не говорим', async () => {
    env.seedStudents(
      studentState('abandoned', {
        uuid: record(1),
        userId: user(1),
        steps: [step(STEP_1, NOON)],
        completedAt: NOON,
      }),
    );

    await runAt(TEN);

    expect(toStudents()).toEqual([]);
    expect(env.ctx.published[0]?.payload).toMatchObject({
      total: 1,
      students: [],
    });
  });

  it('поток завершён сегодня — ни ментору, ни занимавшемуся', async () => {
    env.seedStreams(
      streamOf('completed', { title: 'Основы JS', completedAt: NOON }),
    );

    await runAt(TEN);

    expect(env.ctx.published).toEqual([]);
  });

  it('у ментора два потока — два сообщения; набираемый и завершённый — ни одного', async () => {
    env.seedStreams(
      streamOf('active', { uuid: OTHER_STREAM }),
      streamOf('enrollment', { uuid: record(91) }),
      streamOf('completed', { uuid: record(92) }),
    );

    await runAt(TEN);

    expect(toMentor().sort()).toEqual([STREAM, OTHER_STREAM].sort());
  });
});

describe('SendDaySummariesJob — день заведён, а сводка не ушла', () => {
  const seedDay = (day: string) => {
    const uuid = StudyDayId.of(STREAM, day);
    const created = expectOk(
      StudyDayAr.create({ uuid, streamId: STREAM, day }, NOON),
    );
    env.studyDays.seed(created.snapshot());
  };

  it('сегодняшняя уходит', async () => {
    seedDay('2026-12-29');

    await runAt(TEN);

    expect(toStudents()).toEqual([user(1)]);
    expect(toMentor()).toEqual([STREAM]);
  });

  it('вчерашний день без сводки — рассказан целиком', async () => {
    seedDay('2026-12-28');
    env.seedStudents(student(1, { steps: [step(STEP_1, NOON - DAY)] }));

    await runAt(TEN);

    expect(env.ctx.published.at(-1)?.payload).toMatchObject({
      students: [{ userId: user(1), yesterday: { part: 'whole', steps: 1 } }],
    });
  });
});

describe('SendDaySummariesJob — студент в двух потоках', () => {
  it('две сводки, у каждой название своего потока', async () => {
    env.seedStreams(
      streamOf('active', { uuid: OTHER_STREAM, title: 'Node.js' }),
    );
    env.seedStudents(
      student(3, {
        userId: user(1),
        streamId: OTHER_STREAM,
        steps: [step(STEP_2, NOON)],
      }),
    );

    await runAt(TEN);

    const mine = env.ctx.published
      .filter((e) => e.name === TO_STUDENT)
      .map((e) => e.payload as { userId: string; streamTitle: string });
    expect(mine.map((it) => it.userId)).toEqual([user(1), user(1)]);
    expect(mine.map((it) => it.streamTitle).sort()).toEqual([
      'Node.js',
      'Основы JS',
    ]);
  });
});

describe('SendDaySummariesJob — сбой одного потока', () => {
  it('остальные получают сводку, упавший — следующим прогоном', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
    env.studyDays.failOn(StudyDayId.of(STREAM, '2026-12-29'));

    const report = await runAt(TEN);

    expect(report).toMatchObject({ processed: 1, failed: 1 });
    expect(toMentor()).toEqual([OTHER_STREAM]);
    expect(toStudents()).toEqual([]);
  });

  it('polis не отдал студентов одного потока — другой ушёл, этот — через 10 минут', async () => {
    env.seedStreams(streamOf('active', { uuid: OTHER_STREAM }));
    const findByStream = env.students.findByStream;
    env.students.findByStream = async (streamId: string) => {
      if (streamId === STREAM) throw new ServiceUnavailable('polis');
      return findByStream(streamId);
    };
    await runAt(TEN);
    expect(toMentor()).toEqual([OTHER_STREAM]);

    env.students.findByStream = findByStream;
    await runAt(TEN + 10 * MINUTE);

    expect(toMentor()).toEqual([OTHER_STREAM, STREAM]);
  });
});
