import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  GetParticipantsUcDef,
  ListPersonParticipationsUcDef,
  PolisErrors,
  PolisModuleDef,
} from '@o-scl/domain/polis/contract';
import {
  type StreamParticipant,
  StudentAr,
  StudentArDef,
  StudentRecord,
  type StudentRecordState,
  type StudentState,
} from '@o-scl/domain/stream';
import { CoreErrors, err, ok } from 'dmg-core';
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
import { StudentRecordJsonRepo } from './student-record.json-repo';
import { row, STREAM, STUDENT_QUERIES, T0, USER } from './student-repo.fixture';

// Запись студента из двух половин: школьная — в файле, участие и исход — в
// polis. Как половины складываются — `student-record.test.ts` домена.

const SCHOOL = testUuid(50);
const OTHER_STREAM = '88888888-8888-4888-8888-888888888888';
const ID = testUuid(1);
const U2 = testUuid(2);

const dir = useTempDir('student-records-');
const FILE = 'student-records.json';
const idsOf = (streamId: string) => new DerivedPolisIds(SCHOOL, streamId);
const half = (state: StudentState) =>
  StudentRecord.half(state, idsOf(state.streamId));

/** Участник, каким его записала бы в polis сама школа. */
const participant = (state: StudentState): StreamParticipant => {
  const isDone = StudentAr.restore(state).isGraduate();
  return {
    person: { personId: state.userId },
    periods: half(state).stays.map(({ periodId, from, goneAt }) => ({
      periodId,
      came: { at: from, how: 'joined' },
      ...(goneAt !== undefined && { gone: { at: goneAt, how: 'left' } }),
    })),
    ...(isDone && {
      outcome: { text: StudentArDef.statuses[state.status].label, at: T0 },
    }),
  };
};

const setup = (rows: readonly StudentState[] = []) => {
  const people = new Map<string, StreamParticipant[]>();
  for (const state of rows) {
    const { polisId } = idsOf(state.streamId);
    const known = people.get(polisId) ?? [];
    people.set(polisId, [...known, participant(state)]);
  }
  const polis = new StubFacade(PolisModuleDef)
    .answer(GetParticipantsUcDef, ({ polisId }) =>
      ok({ participants: people.get(polisId) ?? [] }),
    )
    .answer(ListPersonParticipationsUcDef, ({ personId, parentId }) =>
      ok(
        [...people].flatMap(([polisId, known]) => {
          const own = known.find(({ person }) => person.personId === personId);
          if (own === undefined) return [];
          const { periods, outcome } = own;
          const about = { polisId, name: 'Поток', kind: 'project', parentId };
          return [{ polis: about, periods, outcome }];
        }),
      ),
    );
  if (rows.length > 0) {
    writeFileSync(dir().file(FILE), JSON.stringify(rows.map(half)));
  }
  const logger = new MemoryLogger();
  const repo = new StudentRecordJsonRepo(dir().file(FILE), {
    reader: new StreamPolisReader(new ModuleFacades([polis]), SCHOOL),
    schoolPolisId: SCHOOL,
    logger,
  });
  return { repo, polis, people, logger };
};
const stored = (): StudentRecordState[] =>
  JSON.parse(readFileSync(dir().file(FILE), 'utf8'));
const fresh = (uuid: string) =>
  expectOk(
    StudentAr.createBegun(
      {
        uuid,
        streamId: STREAM,
        userId: USER,
        moduleId: testUuid(8),
        firstStepId: testUuid(9),
      },
      testUuid(7),
      T0,
    ),
  );

describe('StudentRecordJsonRepo: выборки порта', () => {
  it.each(STUDENT_QUERIES.map((q) => [q.name, q] as const))(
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

describe('StudentRecordJsonRepo: обращения к polis', () => {
  const asked = (polis: { received: readonly { input: unknown }[] }) =>
    polis.received.map(({ input }) => input);

  it('каждый поток спрошен один раз, сколько бы в нём ни было записей', async () => {
    const { repo, polis } = setup([
      row(ID),
      row(U2, { userId: testUuid(60) }),
      row(testUuid(3), { streamId: OTHER_STREAM }),
    ]);

    await repo.findByStreams([STREAM, OTHER_STREAM]);

    expect(asked(polis)).toEqual([
      { polisId: idsOf(STREAM).polisId },
      { polisId: idsOf(OTHER_STREAM).polisId },
    ]);
  });

  it('участия одного человека — одним вопросом о нём, сколько бы ни было потоков', async () => {
    const { repo, polis } = setup([
      row(ID),
      row(U2, { streamId: OTHER_STREAM }),
      row(testUuid(3), { userId: testUuid(60) }),
    ]);

    expect(await repo.findByUser(USER)).toHaveLength(2);
    expect(asked(polis)).toEqual([{ personId: USER, parentId: SCHOOL }]);
  });

  it.each<[string, (repo: StudentRecordJsonRepo) => Promise<unknown>]>([
    ['занятие открыто', (repo) => repo.findWithOpenSession()],
    ['просьба вернуться', (repo) => repo.findReturnRequested()],
    ['учится', (repo) => repo.findStudying()],
    ['начатые', (repo) => repo.findBegun(STREAM)],
    ['кончившие позже', (repo) => repo.findEndedSince(T0)],
  ])('%s: отобрано по школьной половине — polis не спрошен', async (_, ask) => {
    const left = {
      from: T0,
      came: 'self',
      gone: { at: T0, by: 'self' },
    } as const;
    const { repo, polis } = setup([
      row(ID, { status: 'abandoned', stays: [left] }),
      row(U2, { status: 'advanced', completedAt: T0 }),
    ]);

    expect(await ask(repo)).toEqual([]);
    expect(polis.received).toEqual([]);
  });

  it.each<[string, (repo: StudentRecordJsonRepo) => Promise<unknown[]>]>([
    ['все заявки', (repo) => repo.findRequested()],
    ['записи человека', (repo) => repo.findByUser(USER)],
  ])('%s: заявки целиком в школе — polis не спрошен', async (_, ask) => {
    const { repo, polis } = setup([
      row(ID, { status: 'requested' }),
      row(U2, { userId: testUuid(60) }),
    ]);

    expect(await ask(repo)).toHaveLength(1);
    expect(polis.received).toEqual([]);
  });

  it.each<[string, (repo: StudentRecordJsonRepo) => Promise<unknown>]>([
    ['запись', (repo) => repo.findById(ID)],
    ['записи человека', (repo) => repo.findByUser(USER)],
  ])(
    '%s: polis не ответил — исключение: половину записи не отдаём',
    async (_, ask) => {
      const { repo, polis } = setup([row(ID)]);
      const silent = () =>
        CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });
      polis
        .answer(GetParticipantsUcDef, silent)
        .answer(ListPersonParticipationsUcDef, silent);

      await expect(ask(repo)).rejects.toThrow('Сервис недоступен: polis');
    },
  );

  it('полиса самой школы в polis нет — исключение, а не «нигде не учится»', async () => {
    const { repo, polis } = setup([row(ID)]);
    polis.answer(ListPersonParticipationsUcDef, () =>
      PolisErrors.NOT_FOUND.err({ polisId: SCHOOL }),
    );

    await expect(repo.findByUser(USER)).rejects.toThrow(
      'Участия человека: POLIS_NOT_FOUND',
    );
  });

  it.each([
    ['отказ знаком', PolisErrors.NOT_FOUND.make({ polisId: SCHOOL })],
    [
      'у отказа другие поля',
      CoreErrors.SERVICE_REFUSED.make({
        service: 'polis',
        code: PolisErrors.NOT_FOUND.code,
      }),
    ],
  ])(
    'потока в polis ещё нет (%s) — участников у него нет',
    async (_, absent) => {
      const { repo, polis } = setup();
      polis.answer(GetParticipantsUcDef, () => err(absent) as never);
      await repo.save(fresh(ID));

      expect(await repo.findBegun(STREAM)).toHaveLength(1);
    },
  );
});

describe('StudentRecordJsonRepo: кончившие позже момента, записанные задним числом', () => {
  // В школе записано сейчас, день события помнит polis. Граница — среди дня.
  const SINCE = Date.UTC(2026, 5, 11, 18);
  const NOW = SINCE + 1;
  const left = {
    from: T0,
    came: 'self',
    gone: { at: NOW, by: 'self' },
  } as const;
  const LEFT = row(ID, { status: 'abandoned', stays: [left] });
  const DONE = row(ID, { status: 'advanced', completedAt: NOW });
  const ended = async (state: StudentState, day: string) => {
    const { repo, people } = setup([state]);
    const [person] = [...people.values()].flat();
    const last = person?.periods.at(-1);
    if (last?.gone) last.gone.happened = { day };
    if (person?.outcome) person.outcome.happened = { day };
    return (await repo.findEndedSince(SINCE)).map(({ uuid }) => uuid);
  };

  it.each([
    ['ушёл', 'месяц назад — старое', LEFT, '2026-05-10', []],
    ['ушёл', 'накануне границы — старое', LEFT, '2026-06-10', []],
    ['ушёл', 'в день границы — ещё берём', LEFT, '2026-06-11', [ID]],
    ['исход', 'месяц назад — старое', DONE, '2026-05-10', []],
    ['исход', 'накануне границы — старое', DONE, '2026-06-10', []],
    ['исход', 'в день границы — ещё берём', DONE, '2026-06-11', [ID]],
  ])('%s %s', async (_, __, state, day, expected) => {
    expect(await ended(state, day)).toEqual(expected);
  });

  it('ушёл прямо в polis: школа об этом событии не говорила — не берём', async () => {
    const { repo, people } = setup([row(ID, { status: 'active' })]);
    const last = [...people.values()].flat()[0]?.periods.at(-1);
    if (last) last.gone = { at: NOW, how: 'left' };

    expect(await repo.findEndedSince(SINCE)).toEqual([]);
  });
});

describe('StudentRecordJsonRepo: расхождение половин', () => {
  it('периода нет в polis — запись не отдана, в журнале одна ошибка', async () => {
    const { repo, people, logger } = setup([row(ID)]);
    people.clear();

    expect(await repo.findByUser(USER)).toEqual([]);
    expect(await repo.findById(ID)).toBeUndefined();
    await repo.findByStream(STREAM);

    expect(logger.records).toMatchObject([
      { level: 'error', meta: { studentId: ID, streamId: STREAM } },
    ]);
  });

  it('итог чужими словами — человек учится, в журнале одно предупреждение', async () => {
    const { repo, people, logger } = setup([row(ID, { status: 'active' })]);
    const [person] = [...people.values()].flat();
    if (person) person.outcome = { text: 'Молодец', at: T0 };

    expect((await repo.findById(ID))?.snapshot().status).toBe('active');
    await repo.findByStream(STREAM);

    expect(logger.records).toMatchObject([
      { level: 'warn', meta: { studentId: ID } },
    ]);
  });
});

describe('StudentRecordJsonRepo: запись', () => {
  it('новая — школьной половиной: без статуса и исхода', async () => {
    const { repo } = setup();
    const student = fresh(ID);

    await repo.save(student);

    expect(stored()).toEqual([half(student.snapshot())]);
    expect(stored()[0]).not.toHaveProperty('status');
  });

  it('прочитанная меняется на месте, соседняя цела', async () => {
    const { repo } = setup([row(ID), row(U2, { userId: testUuid(60) })]);
    const student = await repo.findById(ID);
    if (student === undefined) throw new Error('записи нет');
    expectOk(student.begin('drop', { by: USER }, T0 + 1));

    await repo.save(student);

    expect(stored().map(({ begun }) => begun?.action)).toEqual([
      'drop',
      undefined,
    ]);
    expect(stored()[1]).toEqual(half(row(U2, { userId: testUuid(60) })));
  });

  it.each([
    ['занятый uuid', () => fresh(ID)],
    ['версия устарела', () => StudentAr.restore(row(ID, { version: 1 }))],
  ])('%s — VersionConflict, файл прежний', async (_, student) => {
    const { repo } = setup([row(ID, { version: 2 })]);
    const before = stored();

    await expect(repo.save(student())).rejects.toBeInstanceOf(VersionConflict);
    expect(stored()).toEqual(before);
  });

  it('новая запись, которую polis отверг, убрана', async () => {
    const { repo } = setup([row(U2)]);
    await repo.save(fresh(ID));
    const [student] = (await repo.findBegun(STREAM)).filter(
      (it) => it.uuid === ID,
    );
    if (student === undefined) throw new Error('начатой записи нет');
    student.cancelBegun(T0 + 1);

    await repo.save(student);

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

  it('файла ещё нет — записей нет, файл не заведён', async () => {
    const { repo } = setup();

    expect(await repo.findByUser(USER)).toEqual([]);
    expect(existsSync(dir().file(FILE))).toBe(false);
  });
});
