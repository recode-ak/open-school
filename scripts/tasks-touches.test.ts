import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { AT, LapseDataDir, memoryIo, studying } from './lapse-data.test-kit';
import { TasksTouches } from './tasks-touches';

// Утренний прогон `remindTasks` (п2): отчёт до выкатки — что уйдёт людям в
// ближайшие 04:00 UTC. Только чтение. Данные — временный каталог ОС, не `data/`.

const ID = (n: number) =>
  `0d0d0d0d-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DAY = 24 * 60 * 60 * 1000;
/** Ближайшие 04:00 UTC после `AT` (15 янв. 2027, 12:00 UTC). */
const RUN = Date.UTC(2027, 0, 16, 4);
const TEXT = 'Отзыв: конкретно, что помогло и что можно улучшить в работе.';

const A = ID(1); // исполнитель сводки: три дела «пора»
const B = ID(2); // пауза: недавно напоминали закрытое дело
const MENTOR = ID(3);
const SUBJECT = ID(4);
const D = ID(5); // дело со своей цепочкой касаний
const E = ID(6);
const P2 = ID(7);
const MENTOR2 = ID(8);

let data: LapseDataDir;

const write = (file: string, rows: unknown[]) =>
  Bun.write(join(data.dbDir, file), JSON.stringify(rows, undefined, 2));

let n = 0;
const task = (
  kind: string,
  executorId: string,
  refs: Record<string, string>,
  extra: Record<string, unknown> = {},
) => ({
  uuid: ID(1000 + ++n),
  kind,
  key: `key-${n}`,
  refs,
  executorId,
  status: 'open',
  createdAt: RUN - 5 * DAY,
  updatedAt: RUN - 5 * DAY,
  version: 0,
  ...extra,
});

const campaign = (
  n: number,
  subjectId: string,
  mentorId: string,
  extra = {},
) => ({
  uuid: ID(n),
  context: 'stream_fate',
  scopeId: ID(900),
  subjectId,
  expiresAt: RUN - 2 * DAY,
  participants: n === 11 ? [ID(70)] : [P2],
  payload: { subjectOutcome: 'completed_passed', mentorId },
  createdAt: RUN - 9 * DAY,
  updatedAt: RUN - 9 * DAY,
  version: 0,
  ...extra,
});

const review = (n: number, recipientId: string, direction: string) => ({
  uuid: ID(n),
  scopeId: ID(900),
  campaignId: ID(12),
  authorId: SUBJECT,
  direction,
  recipientId,
  text: TEXT,
  createdAt: RUN - 3 * DAY,
  updatedAt: RUN - 3 * DAY,
  version: 0,
});

beforeEach(async () => {
  data = await LapseDataDir.create();
  const stream = await data.stream('active');
  const requested = studying(ID(60), stream, ID(80), RUN - 2 * DAY, {
    status: 'requested',
  });
  const busy = studying(ID(61), stream, ID(81), RUN - 2 * DAY);
  await data.writeStudents([
    ...(await data.students()),
    requested,
    busy,
  ] as never);
  const ref = (studentId: string) => ({
    studentId,
    userId: ID(80),
    streamId: stream.uuid,
  });
  const campaignRefs = (campaignId: string, subjectId: string) => ({
    campaignId,
    streamId: ID(900),
    subjectId,
  });
  await write(DATA_FILES.task, [
    // A: заявка (ждёт), «пора» другого вида, итог (запись ещё учится — не ждёт)
    task('stream.enrollmentRequest', A, ref(ID(60))),
    task('stream.groupJoinRequest', A, {
      participantId: ID(90),
      userId: ID(91),
    }),
    task('stream.outcomeDue', A, ref(ID(61))),
    // B: дело «пора», но закрытое дело напомнили вчера — пауза
    task('stream.groupJoinRequest', B, {
      participantId: ID(92),
      userId: ID(93),
    }),
    task(
      'stream.groupJoinRequest',
      B,
      { participantId: ID(94), userId: ID(95) },
      {
        status: 'closed',
        outcome: 'done',
        closedAt: RUN - DAY,
        remindedAt: RUN - DAY,
      },
    ),
    // D: своя цепочка касаний — в сводку не входит
    task('stream.studyStalled', D, ref(ID(61))),
    // Срок вышел: ментор не писал, студент написал всем, и дело без окна
    task('peer-review.mentorReview', MENTOR, campaignRefs(ID(11), SUBJECT), {
      expiresAt: RUN - 2 * DAY,
    }),
    task('peer-review.subjectReviews', SUBJECT, campaignRefs(ID(12), SUBJECT), {
      expiresAt: RUN - 2 * DAY,
    }),
    task(
      'stream.groupJoinRequest',
      E,
      { participantId: ID(96), userId: ID(97) },
      {
        expiresAt: RUN - DAY,
      },
    ),
  ]);
  await write(DATA_FILES['review-campaign'], [
    campaign(11, SUBJECT, MENTOR),
    campaign(12, SUBJECT, MENTOR2),
  ]);
  await write(DATA_FILES.review, [
    review(21, P2, 'student_student'),
    review(22, MENTOR2, 'student_mentor'),
  ]);
});
afterEach(() => data.dispose());

describe('TasksTouches.run', () => {
  it('отчёт на ближайшие 04:00 UTC: закрытия, сообщения окон, сводки, вести ждущим', async () => {
    const { io, out } = memoryIo();

    const code = await TasksTouches.run(
      ['--at', new Date(AT).toISOString()],
      data.dbDir,
      io,
    );

    expect(code).toBe(0);
    expect(out).toEqual([
      `Прогон remindTasks ${new Date(RUN).toISOString()}`,
      'Закрытия по сроку: всего 3',
      '  peer-review.mentorReview: 1',
      '  peer-review.subjectReviews: 1',
      '  stream.groupJoinRequest: 1',
      'Сообщения о закрытии окна отзывов: всего 1',
      '  mentor: 1',
      'Сводки: всего 1, строк 3',
      '  stream.enrollmentRequest: 1',
      '  stream.groupJoinRequest: 1',
      '  stream.outcomeDue: 1',
      'Вести ждущему: всего 1, из них первых 1',
      '  enrollment: 1',
    ]);
  });

  it('ничего не пишет: файлы каталога байт в байт те же', async () => {
    const before = await data.fingerprint();
    const { io } = memoryIo();

    await TasksTouches.run(
      ['--at', new Date(AT).toISOString()],
      data.dbDir,
      io,
    );

    expect(await data.fingerprint()).toEqual(before);
  });

  it('неверный --at или незнакомый аргумент — сообщение и код 1', async () => {
    const { io, out, err } = memoryIo();

    expect(await TasksTouches.run(['--at', 'вчера'], data.dbDir, io)).toBe(1);
    expect(await TasksTouches.run(['--zzz'], data.dbDir, io)).toBe(1);

    expect(err.length).toBe(2);
    expect(out).toEqual([]);
  });
});
