import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ListPolisesUcDef, PolisModuleDef } from '@o-scl/domain/polis/contract';
import {
  StreamAr,
  StreamRecord,
  type StreamRecordState,
  type StreamState,
} from '@o-scl/domain/stream';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades, VersionConflict } from 'dmg-core/app';
import {
  expectOk,
  MemoryLogger,
  StubFacade,
  testUuid,
  useTempDir,
} from 'dmg-core/testing';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { StreamPolisReader } from '../polis/stream-polis-reader';
import { StreamRecordJsonRepo } from './stream-record.json-repo';
import {
  begunBy,
  contentSnapshot,
  MENTOR,
  MODULE,
  row,
  SCHOOL_A,
  START,
  STREAM_QUERIES,
  T0,
} from './stream-repo.fixture';

// Поток из двух половин: школьная — в файле, ментор и этап — в polis. Как
// половины складываются — `stream-record.test.ts` домена.

const SCHOOL = testUuid(50);
const ID = testUuid(1);
const U2 = testUuid(2);

const dir = useTempDir('stream-records-');
const FILE = 'stream-records.json';
const polisIdOf = (uuid: string) => new DerivedPolisIds(SCHOOL, uuid).polisId;

/** Полис потока, каким его записала бы сама школа; у нового его ещё нет. */
const polisOf = ({ uuid, mentorId, status, begun, updatedAt }: StreamState) =>
  begun?.action === 'create'
    ? []
    : [
        {
          polisId: polisIdOf(uuid),
          leader: { personId: mentorId },
          enrollmentOpen: status === 'enrollment',
          ...(['completed', 'archived'].includes(status) && {
            closed: { at: updatedAt },
          }),
        },
      ];

/** `completedAt` ставит само завершение: без него поток закрыли мимо школы. */
const done = (state: StreamState): StreamState =>
  state.status === 'completed' ? { completedAt: T0, ...state } : state;

const setup = (states: readonly StreamState[] = []) => {
  const rows = states.map(done);
  const polises = rows.flatMap(polisOf);
  const polis = new StubFacade(PolisModuleDef).answer(
    ListPolisesUcDef,
    () => ok(polises) as never,
  );
  if (rows.length > 0) {
    writeFileSync(
      dir().file(FILE),
      JSON.stringify(rows.map(StreamRecord.half)),
    );
  }
  const logger = new MemoryLogger();
  const repo = new StreamRecordJsonRepo(dir().file(FILE), {
    reader: new StreamPolisReader(new ModuleFacades([polis]), SCHOOL),
    logger,
  });
  return { repo, polis, polises, logger };
};
const stored = (): StreamRecordState[] =>
  JSON.parse(readFileSync(dir().file(FILE), 'utf8'));
const fresh = (uuid: string) =>
  expectOk(
    StreamAr.createBegun(
      {
        uuid,
        schoolId: SCHOOL_A,
        number: 1,
        title: 'Поток',
        description: 'Описание',
        mentorId: MENTOR,
        moduleId: MODULE,
        startDate: START,
        contentSnapshot,
      },
      T0,
    ),
  );

describe('StreamRecordJsonRepo: выборки порта', () => {
  it.each(STREAM_QUERIES.map((q) => [q.name, q] as const))(
    '%s',
    async (_, { rows, ask, expect: expected, order }) => {
      const { repo } = setup(rows);

      const found = (await ask(repo)).map(({ uuid }) => uuid);
      const isAny = order === 'any';
      expect(isAny ? found.toSorted() : found).toEqual(
        isAny ? expected.toSorted() : [...expected],
      );
    },
  );
});

describe('StreamRecordJsonRepo: обращения к polis', () => {
  it.each<[string, (repo: StreamRecordJsonRepo) => Promise<unknown>]>([
    ['все', (repo) => repo.findAll()],
    ['по id', (repo) => repo.findByIds([ID, U2])],
    ['начатые', (repo) => repo.findBegun()],
    ['с темой', (repo) => repo.findTopicsDue(T0 + 1)],
  ])(
    '%s: сколько бы ни было потоков, polis спрошен один раз',
    async (_, ask) => {
      const extra = {
        status: 'active',
        begun: begunBy('complete'),
        topic: { handle: '-100:1', removeAt: T0 },
      } as const;
      const { repo, polis } = setup([row(ID, extra), row(U2, extra)]);

      expect(await ask(repo)).toHaveLength(2);
      expect(polis.received).toHaveLength(1);
    },
  );

  it.each<[string, (repo: StreamRecordJsonRepo) => Promise<unknown>]>([
    ['незнакомый id', (repo) => repo.findByIds([testUuid(9)])],
    ['чужая школа', (repo) => repo.findAll({ schoolId: SCHOOL })],
    ['в архиве никого', (repo) => repo.findAll({ status: 'archived' })],
    ['тема без срока', (repo) => repo.findTopicsDue(T0 + 1)],
    ['напоминать не о чем', (repo) => repo.findTopicsToAnnounce(T0 + 1)],
    ['ничего не начато', (repo) => repo.findBegun()],
  ])('%s: отбирать нечего — polis не спрошен', async (_, ask) => {
    const { repo, polis } = setup([
      row(ID, { status: 'active', topic: { handle: '-100:1' } }),
    ]);

    expect(await ask(repo)).toEqual([]);
    expect(polis.received).toEqual([]);
  });

  it('отметки и новый поток целиком в школе — polis не спрошен', async () => {
    const { repo, polis } = setup([row(ID, { begun: begunBy('create') })]);

    expect(await repo.marks()).toHaveLength(1);
    expect(await repo.findBegun()).toHaveLength(1);
    expect(polis.received).toEqual([]);
  });

  it('polis не ответил — исключение: половину потока не отдаём', async () => {
    const { repo, polis } = setup([row(ID)]);
    polis.answer(ListPolisesUcDef, () =>
      CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' }),
    );

    await expect(repo.findById(ID)).rejects.toThrow('Сервис недоступен: polis');
  });

  it('polis отказал незнакомо — исключение с его кодом', async () => {
    const { repo, polis } = setup([row(ID)]);
    polis.answer(ListPolisesUcDef, () =>
      CoreErrors.SERVICE_REFUSED.err({
        service: 'polis',
        code: 'POLIS_NEW_RULE',
      }),
    );

    await expect(repo.findById(ID)).rejects.toThrow('POLIS_NEW_RULE');
  });
});

describe('StreamRecordJsonRepo: расхождение половин', () => {
  it('полиса нет — поток не отдан, в журнале одна ошибка', async () => {
    const { repo, polises, logger } = setup([row(ID)]);
    polises.length = 0;

    expect(await repo.findById(ID)).toBeUndefined();
    await repo.findAll();

    expect(logger.records).toMatchObject([
      { level: 'error', meta: { streamId: ID } },
    ]);
  });

  it('закрыли в самом polis — поток завершён, в журнале одно предупреждение', async () => {
    const { repo, polises, logger } = setup([row(ID, { status: 'active' })]);
    for (const polis of polises) Object.assign(polis, { closed: { at: T0 } });

    expect((await repo.findById(ID))?.view().status).toBe('completed');
    await repo.findAll();

    expect(logger.records).toMatchObject([
      { level: 'warn', meta: { streamId: ID } },
    ]);
  });

  it.each<[string, Partial<StreamRecordState>]>([
    ['завершение начато', { begun: begunBy('complete') }],
    ['завершение записано', { completedAt: T0 }],
  ])(
    '%s, пока отвечал polis, — журнал молчит, а настоящее закрытие мимо школы назовёт',
    async (_, meanwhile) => {
      const { repo, polis, polises, logger } = setup([
        row(ID, { status: 'active' }),
      ]);
      const [closed] = polises.map((it) => ({ ...it, closed: { at: T0 } }));
      const before = stored();
      const write = (rows: object[]) =>
        writeFileSync(dir().file(FILE), JSON.stringify(rows));
      polis.answer(ListPolisesUcDef, () => {
        write(before.map((it) => ({ ...it, ...meanwhile })));
        return ok([closed]) as never;
      });

      expect((await repo.findById(ID))?.view().status).toBe('completed');
      expect(logger.records).toEqual([]);

      polis.answer(ListPolisesUcDef, () => ok([closed]) as never);
      write(before);
      await repo.findById(ID);
      await repo.findById(ID);
      expect(logger.records).toMatchObject([
        { level: 'warn', meta: { streamId: ID } },
      ]);
    },
  );
});

describe('StreamRecordJsonRepo: запись', () => {
  it('новый — школьной половиной: без ментора и статуса', async () => {
    const { repo } = setup();
    const stream = fresh(ID);

    await repo.save(stream);

    expect(stored()).toEqual([StreamRecord.half(stream.snapshot())]);
    expect(stored()[0]).not.toHaveProperty('status');
    expect(stored()[0]).not.toHaveProperty('mentorId');
  });

  it('прочитанный меняется на месте, соседний цел', async () => {
    const { repo } = setup([row(ID), row(U2)]);
    const stream = await repo.findById(ID);
    if (stream === undefined) throw new Error('потока нет');
    expectOk(stream.begin('activate', MENTOR, T0 + 1));

    await repo.save(stream);

    expect(stored().map(({ begun }) => begun?.action)).toEqual([
      'activate',
      undefined,
    ]);
    expect(stored()[1]).toEqual(StreamRecord.half(row(U2)));
  });

  it.each([
    ['занятый uuid', () => fresh(ID)],
    ['версия устарела', () => StreamAr.restore(row(ID, { version: 1 }))],
  ])('%s — VersionConflict, файл прежний', async (_, stream) => {
    const { repo } = setup([row(ID, { version: 2 })]);
    const before = stored();

    await expect(repo.save(stream())).rejects.toBeInstanceOf(VersionConflict);
    expect(stored()).toEqual(before);
  });

  it('новый поток, который polis отверг, убран', async () => {
    const { repo } = setup([row(U2)]);
    await repo.save(fresh(ID));
    const [stream] = await repo.findBegun();
    if (stream === undefined) throw new Error('начатого потока нет');
    stream.cancelBegun(T0 + 1);

    await repo.save(stream);

    expect(stored().map(({ uuid }) => uuid)).toEqual([U2]);
  });

  it('битая запись — исключение на чтении и записи, файл прежний', async () => {
    const { repo } = setup();
    const text = JSON.stringify([{ uuid: 'не uuid' }]);
    writeFileSync(dir().file(FILE), text);

    await expect(repo.findById(ID)).rejects.toThrow();
    await expect(repo.save(fresh(ID))).rejects.toThrow();
    expect(readFileSync(dir().file(FILE), 'utf8')).toBe(text);
  });

  it('файла ещё нет — потоков нет, файл не заведён', async () => {
    const { repo } = setup();

    expect(await repo.findAll()).toEqual([]);
    expect(existsSync(dir().file(FILE))).toBe(false);
  });
});

describe('StreamRecordJsonRepo.exclusive', () => {
  it('второй проход не начинается, пока первый не кончился', async () => {
    const { repo } = setup();
    const first = Promise.withResolvers<void>();
    const order: string[] = [];

    const passes = Promise.all([
      repo.exclusive(async () => {
        order.push('первый вошёл');
        await first.promise;
        order.push('первый вышел');
      }),
      repo.exclusive(async () => {
        order.push('второй вошёл');
      }),
    ]);
    await Bun.sleep(1);
    expect(order).toEqual(['первый вошёл']);
    first.resolve();
    await passes;

    expect(order).toEqual(['первый вошёл', 'первый вышел', 'второй вошёл']);
  });
});
