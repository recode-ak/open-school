import { beforeEach, describe, expect, it } from 'bun:test';
import { InactivitySweepJobDef, type StudentState } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import {
  BEGUN,
  contentSnapshot,
  DAY,
  done,
  issued,
  MENTOR_ID,
  makeEnv,
  OTHER_STREAM,
  STEP_1,
  STEP_2,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
} from '../uc/student-uc.fixture';
import { InactivitySweepJob } from './inactivity-sweep.job';

// Обход простоя: правило «кому сообщить» — в домене (`student.ar.test.ts`,
// Д-2…Д-8), отбор «зачислен | учится» — `student.json-repo.test.ts`. Здесь —
// что Job берёт статус и снимок потока каждой записи (потоки — одним
// запросом), публикует события по одному на запись (UoW) и не повторяет их.
// Ждущему итога (`platform/domain/docs/stream.md` §4) отметок нет.

const HOUR = 60 * 60 * 1000;
const OTHER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
let env: ReturnType<typeof makeEnv>;

/** Девять утра школы через `days` полных дней после `T0`: на этот миг решает обход. */
const at = (days: number) => T0 + days * DAY + 18 * HOUR;

/** Прогон Job в девять утра, `hours` спустя — тот же день; события шины — в `env.ctx.published`. */
async function sweepAt(days: number, hours = 0) {
  env.ctx.setNow(at(days) + hours * HOUR);
  const job = new InactivitySweepJob(env.deps, StreamModuleDef);
  return expectOk(await job.handle(Trace.forJob(InactivitySweepJobDef)));
}
const names = () => env.ctx.published.map((e) => e.name);
const stored = (id = STUDENT) => env.students.restoredOrThrow(id).snapshot();

beforeEach(() => {
  env = makeEnv();
});

describe('InactivitySweepJob — только записи «учится» в идущем потоке (Д-12)', () => {
  it('две записи в двух идущих потоках, первый обход на 5-й день — два inactivityWarning (оба потока прочитаны)', async () => {
    env.seedStreams(
      streamOf('active'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      studentState('active'),
      studentState('active', { uuid: OTHER, streamId: OTHER_STREAM }),
    );

    await sweepAt(5);

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.inactivityWarning',
        { studentId: STUDENT, userId: USER, streamId: STREAM, days: 5 },
      ],
      [
        'stream.student.inactivityWarning',
        { studentId: OTHER, userId: USER, streamId: OTHER_STREAM, days: 5 },
      ],
    ]);
    expect(stored().notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(5) },
    ]);
  });

  it('повтор прогона в тот же день — ничего', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active'));
    await sweepAt(5);
    env.ctx.published.length = 0;

    await sweepAt(5);

    expect(env.ctx.published).toEqual([]);
  });

  it('polis молчал в девять, прогон в 11 — решение на миг девяти; в 21:00 — поздно', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active'));

    expect(await sweepAt(5, 12)).toEqual({ processed: 0, failed: 0 });
    await sweepAt(5, 2);

    expect(stored().notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(5) },
    ]);
  });

  it('человек вернулся уже после девяти — в этот день его не трогают', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active', { activeSince: at(5) + HOUR }));

    await sweepAt(5, 2);

    expect(env.students.saved).toEqual([]);
  });

  it.each([
    ['зачисленный в поток в наборе', 'enrollment', 'enrolled'],
    ['учащийся в потоке в наборе', 'enrollment', 'active'],
    ['учащийся в завершённом потоке', 'completed', 'active'],
  ] as const)(
    '%s — через 30 дней ни событий, ни записи',
    async (_, stream, status) => {
      env.seedStreams(streamOf(stream));
      env.seedStudents(studentState(status));

      await sweepAt(30);

      expect(env.ctx.published).toEqual([]);
      expect(env.students.saved).toEqual([]);
    },
  );

  it('завершение потока ждёт polis — его записи обход не трогает', async () => {
    const begun = { ...BEGUN, action: 'complete', by: MENTOR_ID } as const;
    env.seedStreams(streamOf('active', { begun }));
    env.seedStudents(studentState('active'));

    expect(await sweepAt(30)).toEqual({ processed: 0, failed: 0 });
    expect(env.students.saved).toEqual([]);
  });

  it('поток записи не найден — простой не идёт', async () => {
    env.seedStudents(studentState('active'));

    await sweepAt(30);

    expect(env.ctx.published).toEqual([]);
  });

  it('7-й день — inactivityReported ментору; 9-й — ничего (повтора нет)', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active'));
    const seen: string[][] = [];
    for (const day of [5, 6, 7, 9]) {
      env.ctx.published.length = 0;
      await sweepAt(day);
      seen.push(names().map((n) => n.split('.').at(-1) ?? n));
    }
    expect(seen).toEqual([
      ['inactivityWarning'],
      [],
      ['inactivityReported'],
      [],
    ]);
  });
});

describe('InactivitySweepJob — заявка в идущий поток', () => {
  it('заявка (requested) не обходится: через 30 дней ни событий, ни записи', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('requested'));

    await sweepAt(30);

    expect(env.ctx.published).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });
});

const STEP_3 = '55555555-5555-4555-8555-555555555555';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Идущий студент потока `streamId`; `steps` — пройденные в `T0`. */
const walker = (
  n: number,
  stepIds: string[],
  streamId = STREAM,
  extra: Parameters<typeof studentState>[1] = {},
) =>
  studentState('active', {
    uuid: uuid(n),
    userId: uuid(100 + n),
    streamId,
    steps: stepIds.map((stepId) => done(stepId)),
    ...extra,
  });
const noticed = (n: number) =>
  env.students.restoredOrThrow(uuid(n)).snapshot().notices ?? [];
/** Поток `OTHER_STREAM`: тот же снимок плюс третий шаг. */
const longer = () =>
  streamOf('active', {
    uuid: OTHER_STREAM,
    contentSnapshot: [
      {
        ...(contentSnapshot[0] as (typeof contentSnapshot)[number]),
        lessons: [
          {
            lessonId: '22222222-2222-4222-8222-222222222222',
            lessonTitle: 'Урок 1',
            stepIds: [STEP_1, STEP_2, STEP_3],
          },
        ],
      },
    ],
  });

describe('InactivitySweepJob — ждущий итога', () => {
  beforeEach(() => env.seedStreams(streamOf('active')));

  it('в одном обходе: ждущему итога отметок нет, учащемуся с непройденным шагом — как раньше (студенту и ментору)', async () => {
    env.seedStudents(walker(1, [STEP_1, STEP_2]), walker(2, [STEP_1]));

    await sweepAt(7);

    expect(
      env.ctx.published.map((e) => [
        e.name.split('.').at(-1),
        (e.payload as { studentId: string }).studentId,
      ]),
    ).toEqual([
      ['inactivityWarning', uuid(2)],
      ['inactivityReported', uuid(2)],
    ]);
    expect(noticed(1)).toEqual([]);
    expect(
      noticed(2)
        .map((n) => n.kind)
        .sort(),
    ).toEqual(['inactivity_warn_mentor', 'inactivity_warn_student']);
  });

  it('«ждёт итога» — по снимку своего потока: в потоке с лишним шагом те же пройденные шаги не освобождают от отметки', async () => {
    env.seedStreams(longer());
    env.seedStudents(
      walker(1, [STEP_1, STEP_2]),
      walker(2, [STEP_1, STEP_2], OTHER_STREAM),
    );

    await sweepAt(5);

    expect(
      env.ctx.published.map(
        (e) => (e.payload as { studentId: string }).studentId,
      ),
    ).toEqual([uuid(2)]);
    expect(noticed(1)).toEqual([]);
  });

  describe('потоки читаются не на каждого студента', () => {
    /** Сколько потоков запросил Job: `findById` — по одному, `findByIds` — по числу id. */
    const readStreams = () => {
      let read = 0;
      const { findById, findByIds } = env.streams;
      env.streams.findById = (id) => {
        read++;
        return findById(id);
      };
      env.streams.findByIds = (ids) => {
        read += ids.length;
        return findByIds(ids);
      };
      return () => read;
    };

    it('пять студентов одного потока — поток прочитан не более одного раза', async () => {
      env.seedStudents(
        ...[1, 2, 3, 4, 5].map((n) => walker(n, [STEP_1, STEP_2])),
      );
      const reads = readStreams();

      await sweepAt(5);

      expect(reads()).toBeLessThanOrEqual(1);
      expect(names()).toEqual([]);
    });
  });
});

describe('InactivitySweepJob — две живые записи одного человека', () => {
  const SECOND = uuid(2);

  it('отсчёт и маркеры у каждой записи свои: на 3-й день предупреждение по первой, на 4-й — по второй (записана на день позже)', async () => {
    env.seedStreams(
      streamOf('active'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      studentState('active'),
      studentState('active', {
        uuid: SECOND,
        streamId: OTHER_STREAM,
        enrolledAt: T0 + DAY,
      }),
    );

    await sweepAt(3);
    const third = env.ctx.published.map((e) => [e.name, e.payload]);
    env.ctx.published.length = 0;
    await sweepAt(4);
    const fourth = env.ctx.published.map((e) => [e.name, e.payload]);

    expect(third).toEqual([
      [
        'stream.student.inactivityWarning',
        { studentId: STUDENT, userId: USER, streamId: STREAM, days: 3 },
      ],
    ]);
    expect(fourth).toEqual([
      [
        'stream.student.inactivityWarning',
        {
          studentId: SECOND,
          userId: USER,
          streamId: OTHER_STREAM,
          days: 3,
        },
      ],
    ]);
    expect(stored(STUDENT).notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(3) },
    ]);
    expect(stored(SECOND).notices).toEqual([
      { kind: 'inactivity_warn_student', sentAt: at(4) },
    ]);
  });
});

// Д-19 (Ф5): цепочка срока без занятий — правило в `StudentAr` (Д-4…Д-12);
// здесь — что срок читается из своего потока, запись платформы уходит из UoW
// записи и отказ одной записи не останавливает другие.
describe('InactivitySweepJob — срок без занятий', () => {
  /** Учится с `T0`, отметки студента и ментора уже стоят: обход говорит только о сроке. */
  const idle = (extra: Partial<StudentState> = {}) =>
    studentState('active', {
      activeSince: T0,
      notices: [
        { kind: 'inactivity_warn_student', sentAt: T0 + 5 * DAY },
        { kind: 'inactivity_warn_mentor', sentAt: T0 + 7 * DAY },
      ],
      ...extra,
    });
  const lapseEvents = () =>
    env.ctx.published
      .filter((e) => e.name.startsWith('stream.student.lapse'))
      .map((e) => [e.name, e.payload]);

  it('12-й день в потоках со сроками 10 и 30 — предупреждение только в первом', async () => {
    env.seedStreams(
      streamOf('active', { idleTermDays: 10 }),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(idle(), idle({ uuid: OTHER, streamId: OTHER_STREAM }));

    await sweepAt(12);

    expect(lapseEvents()).toEqual([
      [
        'stream.student.lapseWarning',
        { studentId: STUDENT, userId: USER, streamId: STREAM, days: 12 },
      ],
    ]);
    expect(stored().lapseWarnings).toEqual({ studentAt: at(12) });
    expect(stored(OTHER).lapseWarnings).toBeUndefined();
  });

  it('предупреждение ментору два дня назад — запись платформы, событие abandoned из UoW; повтор в тот же день — ничего', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      idle({
        lapseWarnings: { studentAt: T0 + 30 * DAY, mentorAt: T0 + 32 * DAY },
      }),
    );

    await sweepAt(34);

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.abandoned',
        {
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          who: 'platform',
          cause: 'inactivity',
        },
      ],
    ]);
    expect(stored()).toMatchObject({
      status: 'abandoned',
      abandonDetails: { who: 'platform', cause: 'inactivity' },
    });

    env.ctx.published.length = 0;
    await sweepAt(34);
    expect(env.ctx.published).toEqual([]);
  });

  it('polis замолчал на «перестал учиться» — «начато» ждёт разбора, соседняя запись отмечена', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      idle({
        lapseWarnings: { studentAt: T0 + 30 * DAY, mentorAt: T0 + 32 * DAY },
      }),
      idle({ uuid: OTHER }),
    );
    env.polis.refuse(
      'endParticipation',
      CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }),
    );

    expect(await sweepAt(34)).toEqual({ processed: 1, failed: 1 });
    expect(stored()).toMatchObject({
      status: 'active',
      begun: { action: 'abandon' },
    });
    expect(stored(OTHER).lapseWarnings).toBeDefined();

    expect(await sweepAt(34)).toMatchObject({ failed: 0 });
    expect(env.polis.written()).toEqual(['endParticipation']);
  });

  it('сбой записи одной записи не останавливает другую — {processed: 1, failed: 1}', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(idle(), idle({ uuid: OTHER }));
    env.students.failOn(STUDENT);

    const report = await sweepAt(30);

    expect(report).toEqual({ processed: 1, failed: 1 });
    expect(stored(OTHER).lapseWarnings).toEqual({ studentAt: at(30) });
  });
});

describe('InactivitySweepJob — конец паузы', () => {
  it('пауза истекла — pauseEnded с последним днём школы, пауза закрыта сроком', async () => {
    const until = Date.UTC(2026, 5, 8, 19); // 9.06 00:00 школы
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('active', {
        steps: [issued(STEP_1)],
        pauses: [{ takenAt: T0 + DAY, until, extensions: 0 }],
      }),
    );

    await sweepAt(8);

    expect(env.ctx.published.map((e) => [e.name, e.payload])).toEqual([
      [
        'stream.student.pauseEnded',
        {
          studentId: STUDENT,
          userId: USER,
          streamId: STREAM,
          lastDay: '2026-06-08',
          quiet: false,
        },
      ],
    ]);
    expect(stored().pauses).toEqual([
      {
        takenAt: T0 + DAY,
        until,
        extensions: 0,
        ended: { at: until, by: 'term' },
      },
    ]);
  });
});
