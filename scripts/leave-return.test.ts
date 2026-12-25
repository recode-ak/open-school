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
import { LeaveReturn } from './leave-return';

// Просьба вернуться (leave-return Ф2): отчёт — записи с просьбой (ждёт или
// отклонена) и открытые задачи `stream.returnRequest`; откат — закрыть только
// эти задачи, остальное не трогать. Причины отказа в отчёт не попадают.
// Данные — временный каталог ОС, не `data/`.

const ID = (n: number) =>
  `0e0e0e0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const REASON = 'Поток ушёл далеко вперёд';

let data: LapseDataDir;

const tasksFile = () => join(data.dbDir, DATA_FILES.task);
const task = (
  n: number,
  kind: string,
  extra: Record<string, unknown> = {},
) => ({
  uuid: ID(n),
  kind,
  key: `key-${n}`,
  refs: { studentId: ID(100 + n) },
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
  const running = streams.find((stream) => stream.status === 'active');
  if (running === undefined) throw new Error('нет идущего потока');
  const user = (await data.users())[0]?.uuid ?? '';
  const left = {
    status: 'abandoned' as const,
    abandonDetails: { who: 'self' as const, cause: 'voluntary' as const },
  };
  await Bun.write(
    join(data.dbDir, DATA_FILES.student),
    JSON.stringify(
      [
        ...(await data.students()),
        studying(ID(60), running, user, daysAgo(20), {
          ...left,
          returnRequest: { at: daysAgo(2), leftAt: daysAgo(10) },
        }),
        studying(ID(61), running, user, daysAgo(20), {
          ...left,
          returnRequest: {
            at: daysAgo(5),
            leftAt: daysAgo(10),
            declined: { at: daysAgo(4), reason: REASON },
          },
        }),
        studying(ID(62), running, user, daysAgo(20), left),
      ],
      undefined,
      2,
    ),
  );
  await Bun.write(
    tasksFile(),
    JSON.stringify(
      [
        task(1, 'stream.returnRequest'),
        task(2, 'stream.returnRequest', {
          status: 'closed',
          outcome: 'done',
          closedAt: daysAgo(1),
        }),
        task(3, 'stream.enrollmentRequest'),
      ],
      undefined,
      2,
    ),
  );
});
afterEach(() => data.dispose());

describe('LeaveReturn.run — отчёт', () => {
  it('записи с просьбой — ждёт и отклонена, открытые задачи просьбы; причины нет, ничего не пишет', async () => {
    const before = await data.fingerprint();
    const { io, out, asked } = memoryIo();

    const code = await LeaveReturn.run([], data.dbDir, io);

    const text = out.join('\n');
    expect(code).toBe(0);
    expect(out).toContain('Записи с просьбой вернуться:');
    expect(out).toContain('Открытые задачи просьбы:');
    expect(text).toContain(`${ID(60)} · `);
    expect(text).toContain('ждёт');
    expect(text).toContain(`${ID(61)} · `);
    expect(text).toContain('отклонена');
    expect(text).not.toContain(ID(62));
    expect(text).not.toContain(REASON);
    expect(text).toContain('Записей с просьбой: 2');
    expect(text).toContain(ID(1));
    expect(text).not.toContain(ID(2));
    expect(text).not.toContain(ID(3));
    expect(text).toContain('Открытых задач просьбы: 1');
    expect(asked).toEqual([]);
    expect(await data.fingerprint()).toEqual(before);
  });

  it('отказ в тот же момент, что просьба, — «отклонена»: просьба ждёт, только пока отказ старше неё', async () => {
    const students = await data.students();
    const same = students.map((row) =>
      row.uuid === ID(61)
        ? {
            ...row,
            returnRequest: {
              at: daysAgo(5),
              leftAt: daysAgo(10),
              declined: { at: daysAgo(5), reason: REASON },
            },
          }
        : row,
    );
    await Bun.write(
      join(data.dbDir, DATA_FILES.student),
      JSON.stringify(same, undefined, 2),
    );
    const { io, out } = memoryIo();

    await LeaveReturn.run([], data.dbDir, io);

    const line = out.find((one) => one.includes(ID(61)));
    expect(line).toContain('отклонена');
  });

  it.each([
    ['записей', DATA_FILES.student, []],
    ['задач', DATA_FILES.task, []],
    ['задач', DATA_FILES.task, ['--rollback']],
  ])(
    'файл %s не массив — сообщение и код 1 (%s, %p)',
    async (_, file, args) => {
      await Bun.write(join(data.dbDir, file), '{}');
      const { io, err } = memoryIo();

      expect(await LeaveReturn.run(args, data.dbDir, io)).toBe(1);
      expect(err.join('\n')).toContain('не массив записей');
    },
  );

  it('файл не читается как JSON — «Данные не прочитаны», код 1', async () => {
    await Bun.write(tasksFile(), '{не json');
    const { io, err } = memoryIo();

    expect(await LeaveReturn.run([], data.dbDir, io)).toBe(1);
    expect(err.join('\n')).toContain('Данные не прочитаны');
  });

  it('незнакомый аргумент или --apply без отката — код 1', async () => {
    const { io, err } = memoryIo();
    expect(await LeaveReturn.run(['--zzz'], data.dbDir, io)).toBe(1);
    expect(await LeaveReturn.run(['--apply'], data.dbDir, io)).toBe(1);
    expect(err).toEqual([
      'Аргументы: без флагов | --rollback [--apply]',
      'Аргументы: без флагов | --rollback [--apply]',
    ]);
  });
});

describe('LeaveReturn.run --rollback', () => {
  it('без --apply — отчёт об открытых задачах просьбы, ничего не пишет', async () => {
    const before = await data.fingerprint();
    const { io, out, asked } = memoryIo();

    const code = await LeaveReturn.run(['--rollback'], data.dbDir, io);

    const text = out.join('\n');
    expect(code).toBe(0);
    expect(out).toContain('Открытые задачи просьбы вернуться:');
    expect(text).toContain(ID(1));
    expect(text).toContain('Всего: 1');
    expect(asked).toEqual([]);
    expect(await data.fingerprint()).toEqual(before);
  });

  it('--apply с ответом не «да» — ничего не пишет, код 1', async () => {
    const before = await data.fingerprint();
    const { io, asked, out } = memoryIo(['нет']);

    const code = await LeaveReturn.run(
      ['--rollback', '--apply'],
      data.dbDir,
      io,
    );

    expect(code).toBe(1);
    expect(asked.length).toBe(1);
    expect(out).toContain('Ничего не записано.');
    expect(await data.fingerprint()).toEqual(before);
  });

  it('--apply с «да» закрывает только открытые stream.returnRequest; записи студентов и прочие задачи нетронуты', async () => {
    const students = await Bun.file(
      join(data.dbDir, DATA_FILES.student),
    ).text();
    const rows = (await Bun.file(tasksFile()).json()) as Record<
      string,
      unknown
    >[];
    const { io, out } = memoryIo(['да']);

    const code = await LeaveReturn.run(
      ['--rollback', '--apply'],
      data.dbDir,
      io,
    );

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Закрыто: 1');
    const after = (await Bun.file(tasksFile()).json()) as Record<
      string,
      unknown
    >[];
    expect(after.length).toBe(3);
    const closed = after.find((r) => r.uuid === ID(1));
    expect(closed?.status).toBe('closed');
    expect(closed?.outcome).toBe('cancelled');
    expect(typeof closed?.closedAt).toBe('number');
    expect(closed?.updatedAt).toBe(closed?.closedAt as number);
    expect(closed?.version).toBe(1);
    expect(closed?.extraField).toBe('keep-1');
    expect(after.find((r) => r.uuid === ID(2))).toEqual(rows[1]);
    expect(after.find((r) => r.uuid === ID(3))).toEqual(rows[2]);
    expect(await Bun.file(join(data.dbDir, DATA_FILES.student)).text()).toBe(
      students,
    );
  });
});
