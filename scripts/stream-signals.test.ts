import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import type { StreamState } from '@o-scl/domain/stream/testing';
import {
  daysAgo,
  LapseDataDir,
  memoryIo,
  studying,
} from './lapse-data.test-kit';
import { StreamSignals } from './stream-signals';

// Сигналы потоков (п5): отчёт до выкатки — какие задачи откроет первая
// сверка; откат — снять открытые задачи двух видов, остальное не трогать.
// Данные — временный каталог ОС, не `data/`.

const ID = (n: number) =>
  `0d0d0d0d-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DAY = 24 * 60 * 60 * 1000;

let data: LapseDataDir;
let dueId: string;
let notDueId: string;
let runningDone: StreamState;
let runningBusy: StreamState;
let at: number;

const tasksFile = () => join(data.dbDir, DATA_FILES.task);
const task = (
  n: number,
  kind: string,
  extra: Record<string, unknown> = {},
) => ({
  uuid: ID(n),
  kind,
  key: `key-${n}`,
  refs: { streamId: ID(100 + n) },
  executorId: ID(200),
  status: 'open',
  createdAt: daysAgo(3),
  updatedAt: daysAgo(3),
  version: 0,
  extraField: `keep-${n}`,
  ...extra,
});

beforeEach(async () => {
  data = await LapseDataDir.create();
  const streams = (await Bun.file(
    join(data.dbDir, DATA_FILES.stream),
  ).json()) as StreamState[];
  const enrolling = streams
    .filter((stream) => stream.status === 'enrollment')
    .sort((a, b) => a.startDate - b.startDate);
  const first = enrolling[0];
  const second = enrolling[1];
  if (first === undefined || second === undefined)
    throw new Error('нет потоков');
  // Момент: «пора» у самого раннего потока набора, у следующего — нет
  at = first.startDate + 2 * DAY;
  dueId = first.uuid;
  notDueId = enrolling[enrolling.length - 1]?.uuid ?? '';
  const running = streams.find((stream) => stream.status === 'active');
  if (running === undefined) throw new Error('нет идущего потока');
  runningDone = { ...running, uuid: ID(50), title: 'Идущий, все с итогом' };
  runningBusy = { ...running, uuid: ID(51), title: 'Идущий, учатся' };
  await Bun.write(
    join(data.dbDir, DATA_FILES.stream),
    JSON.stringify([...streams, runningDone, runningBusy], undefined, 2),
  );
  const user = (await data.users())[0]?.uuid ?? '';
  const existing = await data.students();
  await Bun.write(
    join(data.dbDir, DATA_FILES.student),
    JSON.stringify(
      [
        ...existing,
        studying(ID(60), runningDone, user, daysAgo(20), {
          status: 'advanced',
        }),
        studying(ID(61), runningBusy, user, daysAgo(2)),
      ],
      undefined,
      2,
    ),
  );
  expect(second.uuid).not.toBe(first.uuid);
});
afterEach(() => data.dispose());

describe('StreamSignals.run — отчёт до выкатки', () => {
  it('«пора» и «можно завершить» — число, uuid, название, вид; прочие потоки не попадают', async () => {
    const before = await data.fingerprint();
    const { io, out, asked } = memoryIo();

    const code = await StreamSignals.run(
      ['--at', new Date(at).toISOString()],
      data.dbDir,
      io,
    );

    const text = out.join('\n');
    expect(code).toBe(0);
    expect(text).toContain('Всего: 2');
    expect(text).toContain(dueId);
    expect(text).toContain('stream.startDue');
    expect(text).toContain(runningDone.uuid);
    expect(text).toContain('Идущий, все с итогом');
    expect(text).toContain('stream.completable');
    expect(text).not.toContain(notDueId);
    expect(text).not.toContain(runningBusy.uuid);
    expect(asked).toEqual([]);
    expect(await data.fingerprint()).toEqual(before);
  });

  it('неверный --at или незнакомый аргумент — код 1', async () => {
    const { io, err } = memoryIo();
    expect(await StreamSignals.run(['--at', 'вчера'], data.dbDir, io)).toBe(1);
    expect(await StreamSignals.run(['--zzz'], data.dbDir, io)).toBe(1);
    expect(err.length).toBe(2);
  });
});

describe('StreamSignals.run --rollback', () => {
  let rows: Record<string, unknown>[];
  beforeEach(async () => {
    rows = [
      task(1, 'stream.startDue'),
      task(2, 'stream.completable'),
      task(3, 'stream.startDue', {
        status: 'closed',
        outcome: 'done',
        closedAt: daysAgo(1),
      }),
      task(4, 'stream.studentIdle'),
    ];
    await Bun.write(tasksFile(), JSON.stringify(rows, undefined, 2));
  });

  it('без --apply — отчёт об открытых двух видов, ничего не пишет', async () => {
    const before = await data.fingerprint();
    const { io, out, asked } = memoryIo();

    const code = await StreamSignals.run(['--rollback'], data.dbDir, io);

    const text = out.join('\n');
    expect(code).toBe(0);
    expect(text).toContain('Всего: 2');
    expect(text).toContain(ID(1));
    expect(text).toContain(ID(2));
    expect(text).not.toContain(ID(3));
    expect(text).not.toContain(ID(4));
    expect(asked).toEqual([]);
    expect(await data.fingerprint()).toEqual(before);
  });

  it('--apply с ответом не «да» — ничего не пишет, код 1', async () => {
    const before = await data.fingerprint();
    const { io, asked } = memoryIo(['нет']);

    const code = await StreamSignals.run(
      ['--rollback', '--apply'],
      data.dbDir,
      io,
    );

    expect(code).toBe(1);
    expect(asked.length).toBe(1);
    expect(await data.fingerprint()).toEqual(before);
  });

  it('--apply с «да» закрывает только открытые два вида; остальное нетронуто', async () => {
    const { io, out } = memoryIo(['да']);

    const code = await StreamSignals.run(
      ['--rollback', '--apply'],
      data.dbDir,
      io,
    );

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Закрыто: 2');
    const after = (await Bun.file(tasksFile()).json()) as Record<
      string,
      unknown
    >[];
    expect(after.length).toBe(4);
    for (const n of [1, 2]) {
      const row = after.find((r) => r.uuid === ID(n));
      expect(row?.status).toBe('closed');
      expect(row?.outcome).toBe('cancelled');
      expect(typeof row?.closedAt).toBe('number');
      expect(row?.version).toBe(1);
      expect(row?.updatedAt).toBe(row?.closedAt as number);
      // прочие поля записи на месте
      expect(row?.extraField).toBe(`keep-${n}`);
      expect(row?.refs).toEqual(rows[n - 1]?.refs);
      expect(row?.createdAt).toBe(rows[n - 1]?.createdAt as number);
    }
    expect(after.find((r) => r.uuid === ID(3))).toEqual(rows[2]);
    expect(after.find((r) => r.uuid === ID(4))).toEqual(rows[3]);
  });
});
