import { beforeEach, describe, expect, it } from 'bun:test';
import {
  SendWeekSummariesJobDef,
  StreamModuleDef,
  type StudentState,
  StudyDayAr,
} from '@o-scl/domain/stream';
import { JobSchedulePlanner, ServiceUnavailable, Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import {
  done,
  issued,
  MENTOR_ID,
  makeEnv,
  OTHER_STREAM,
  STEP_1,
  STREAM,
  streamOf,
  studentState,
} from '../../student/uc/student-uc.fixture';
import { StudyDayId } from '../study-day-id';
import { SendWeekSummariesJob } from './send-week-summaries.job';

// Недельные сводки: когда шлём, кому и что не шлём дважды. Что в сводке, считает
// `StudyWeekDqs` (его тесты), здесь — проводка: понедельник 9:00–21:00 по школе
// (Asia/Oral, UTC+5: 4:00–16:00 UTC), отметка, сбои polis и записи.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Понедельник 28 декабря 2026, 9:00 по школе; неделя — 21–27 декабря. */
const NINE = Date.UTC(2026, 11, 28, 4);
const MONDAY = '2026-12-28';
/** Полдень четверга той недели. */
const THURSDAY = Date.UTC(2026, 11, 24, 7);

const TO_STUDENT = 'stream.study-day.studentWeekSummaryDue';
const TO_MENTOR = 'stream.study-day.streamWeekSummaryDue';

const record = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const user = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Студент `n` потока; без `extra` — учится давно, на неделе не занимался. */
const student = (n: number, extra: Partial<StudentState> = {}) =>
  studentState('active', {
    uuid: record(n),
    userId: user(n),
    activeSince: NINE - 60 * DAY,
    steps: [issued(STEP_1, NINE - 20 * DAY)],
    ...extra,
  });
const studied = { steps: [done(STEP_1, THURSDAY - MINUTE, THURSDAY)] };

let env: ReturnType<typeof makeEnv>;
let job: SendWeekSummariesJob;

/** Школа запущена заново: память процесса новая, записи прежние. */
const restart = () => {
  job = new SendWeekSummariesJob(env.deps, StreamModuleDef);
};
const runAt = async (at: number) => {
  env.ctx.setNow(at);
  return expectOk(await job.handle(Trace.forJob(SendWeekSummariesJobDef)));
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
  env = makeEnv(NINE);
  restart();
  env.seedStreams(streamOf('active', { title: 'Основы JS' }));
  env.seedStudents(student(1, studied), student(2));
});

describe('SendWeekSummariesJob — когда', () => {
  it('расписание: школа поднялась в любую минуту — прогон ровно в 9:00 и дальше раз в час', () => {
    const planner = new JobSchedulePlanner();
    const next = (after: number) =>
      planner.nextRunAfter(SendWeekSummariesJobDef.schedule, after);

    const first = next(NINE - 6 * MINUTE - 17_000);

    expect([first, next(first)]).toEqual([NINE, NINE + HOUR]);
  });

  it('не пора — ничего не читает; понедельник 9:00 — сводка за прошлую неделю', async () => {
    let asked = 0;
    const findAll = env.streams.findAll;
    env.streams.findAll = (filter) => {
      asked += 1;
      return findAll(filter);
    };
    for (const early of [NINE - 3 * DAY, NINE - MINUTE]) await runAt(early);
    expect(asked).toBe(0);
    expect(env.ctx.published).toEqual([]);

    await runAt(NINE);

    expect(env.ctx.published).toMatchObject([
      {
        name: TO_STUDENT,
        payload: { userId: user(1), firstDay: '2026-12-21', steps: 1 },
      },
      {
        name: TO_MENTOR,
        payload: {
          streamId: STREAM,
          streamTitle: 'Основы JS',
          mentorId: MENTOR_ID,
          firstDay: '2026-12-21',
          lastDay: '2026-12-27',
          total: 2,
          absent: [{ userId: user(2) }],
        },
      },
    ]);
    expect(
      env.studyDays.restored(StudyDayId.of(STREAM, MONDAY))?.snapshot(),
    ).toMatchObject({ day: MONDAY, weekSummarySentAt: NINE });
  });

  it('повтор и перезапуск школы второй сводки не дают; через неделю — новая', async () => {
    await runAt(NINE);
    const sent = env.ctx.published.length;

    await runAt(NINE + HOUR);
    restart();
    await runAt(NINE + 2 * HOUR);
    expect(env.ctx.published).toHaveLength(sent);

    await runAt(NINE + 7 * DAY);
    expect(toMentor()).toEqual([STREAM, STREAM]);
    expect(toStudents()).toEqual([user(1)]);
  });

  it('выпуск или сервер поднялся в понедельник днём — одна сводка о той же неделе', async () => {
    await runAt(NINE + 5 * HOUR);
    await runAt(NINE + 6 * HOUR);

    expect(toMentor()).toEqual([STREAM]);
    expect(env.ctx.published.at(-1)?.payload).toMatchObject({
      firstDay: '2026-12-21',
      lastDay: '2026-12-27',
    });
  });

  it('догон позже 9:00 — пауза, взятая до него, уже видна', async () => {
    const takenAt = NINE + HOUR;
    const pause = { takenAt, until: NINE + 5 * DAY, extensions: 0 };
    env.seedStudents(student(1, studied), student(2, { pauses: [pause] }));

    await runAt(NINE + 2 * HOUR);

    expect(env.ctx.published.at(-1)?.payload).toMatchObject({
      total: 1,
      absent: [],
      paused: [{ userId: user(2) }],
    });
  });

  it('понедельник 21:00, ночь и вторник — поздно: сводки за эту неделю нет', async () => {
    for (const late of [12 * HOUR, 20 * HOUR, DAY, 2 * DAY]) {
      await runAt(NINE + late);
    }

    expect(env.ctx.published).toEqual([]);
  });
});

describe('SendWeekSummariesJob — polis', () => {
  it('молчит в 9:00 — сводка уходит следующим прогоном, счёт тот же', async () => {
    const findByStream = env.students.findByStream;
    env.students.findByStream = async () => {
      throw new ServiceUnavailable('polis');
    };
    await runAt(NINE);
    expect(env.ctx.published).toEqual([]);
    expect(env.studyDays.saved).toEqual([]);

    env.students.findByStream = findByStream;
    await runAt(NINE + HOUR);

    expect(toStudents()).toEqual([user(1)]);
    expect(toMentor()).toEqual([STREAM]);
  });

  it('ещё не записал конец урока той недели — поток ждёт; дошёл — сводка с ним', async () => {
    const at = THURSDAY + 2 * DAY;
    env.seedStudents(
      student(1, {
        begun: { action: 'completeStep', at, calledAt: at, stepId: STEP_1 },
      }),
      student(2),
    );
    await runAt(NINE);
    expect(env.ctx.published).toEqual([]);
    expect(env.studyDays.saved).toEqual([]);

    env.seedStudents(student(1, studied));
    await runAt(NINE + HOUR);

    expect(toStudents()).toEqual([user(1)]);
  });
});

describe('SendWeekSummariesJob — потоки', () => {
  it('поток запущен утром понедельника — о нём не говорим', async () => {
    env.seedStudents(
      student(1, { activeSince: NINE - HOUR }),
      student(2, { activeSince: NINE - HOUR }),
    );

    await runAt(NINE);

    expect(env.ctx.published).toEqual([]);
  });

  it('два идущих — два сообщения, набираемый и завершённый — ни одного; сбой одного другому не мешает', async () => {
    env.seedStreams(
      streamOf('active', { uuid: OTHER_STREAM }),
      streamOf('enrollment', { uuid: record(91) }),
      streamOf('completed', { uuid: record(92) }),
    );
    env.seedStudents(student(9, { streamId: OTHER_STREAM }));
    env.studyDays.failOn(StudyDayId.of(STREAM, MONDAY));

    expect(await runAt(NINE)).toMatchObject({ processed: 1, failed: 1 });

    expect(toMentor()).toEqual([OTHER_STREAM]);
    expect(toStudents()).toEqual([]);
  });

  it('день уже заведён — отметка ложится в него', async () => {
    const uuid = StudyDayId.of(STREAM, MONDAY);
    const day = expectOk(
      StudyDayAr.create({ uuid, streamId: STREAM, day: MONDAY }, NINE - HOUR),
    );
    env.studyDays.seed(day.snapshot());

    await runAt(NINE);

    expect(toMentor()).toEqual([STREAM]);
    expect(env.studyDays.restored(uuid)?.isWeekSummarySent()).toBe(true);
  });
});
