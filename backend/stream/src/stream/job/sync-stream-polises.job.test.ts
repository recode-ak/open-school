import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CourseModuleDef,
  GetModuleTitleUcDef,
} from '@o-scl/domain/course/contract';
import {
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  OpenEnrollmentUcDef,
  PolisErrors,
  PolisModuleDef,
} from '@o-scl/domain/polis/contract';
import {
  CreateProjectUcDef,
  GetProjectUcDef,
  ProjectErrors,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { StudentAr } from '@o-scl/domain/stream';
import {
  StreamModuleDef,
  SyncStreamPolisesJobDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors, type DomainError, err, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testUuid } from 'dmg-core/testing';
import { row } from '../../infra/student-repo.fixture';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { PolisUnavailable } from '../../polis/polis-unavailable';
import type { SchoolPolis } from '../../polis/school-polis.types';
import { MENTOR_ID, makeEnv, state, T0 } from '../uc/stream-uc.fixture';
import { SyncStreamPolisesJob } from './sync-stream-polises.job';

// Прогон сверки: порядок чтения и шагов, отказ, молчание polis и журнал. Что
// именно досылать — `stream-polis.dcs.test.ts`; весь путь потока против
// настоящего polis в памяти — `open-school-app.stream-polis.test.ts` сборки.

const A = testUuid(1);
const B = testUuid(2);
const MINUTE = 60_000;
const POLIS: SchoolPolis = { id: testUuid(9), namePrefix: 'u7-school' };
const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const DENIED = { ...SILENT, code: 'ACCESS_DENIED' } as DomainError;

/** polis в памяти теста: полис потока → что из него уже сделано. */
let founded: Map<string, { project: boolean; open: boolean }>;
/** Операция → чем она отказывает. */
let refusals: Map<string, DomainError>;
let env: ReturnType<typeof makeEnv>;
let course: StubFacade<typeof CourseModuleDef>;
let polis: StubFacade<typeof PolisModuleDef>;
let projects: StubFacade<typeof ProjectsModuleDef>;
let job: SyncStreamPolisesJob;

beforeEach(() => {
  founded = new Map();
  refusals = new Map();
  env = makeEnv();
  const answer = (name: string, reply: () => unknown) => {
    const refusal = refusals.get(name);
    return (refusal ? err(refusal) : reply()) as never;
  };
  course = new StubFacade(CourseModuleDef).answer(GetModuleTitleUcDef, () =>
    ok({ title: 'Алгоритмика: ядро' }),
  );
  polis = new StubFacade(PolisModuleDef)
    .answer(GetPolisUcDef, (input) =>
      answer('getPolis', () => {
        const known = founded.get('polisId' in input ? input.polisId : '');
        if (!known) return err({ ...SILENT, code: PolisErrors.NOT_FOUND.code });
        const leader = { person: { personId: MENTOR_ID }, organizerSince: T0 };
        return ok({ enrollmentOpen: known.open, members: [leader] });
      }),
    )
    .answer(GetParticipantsUcDef, () =>
      answer('getParticipants', () => ok({ participants: [] })),
    )
    .answer(FoundPolisUcDef, ({ polisId }) =>
      answer('foundPolis', () => {
        founded.set(polisId ?? '', { project: false, open: false });
        return ok({});
      }),
    )
    .answer(OpenEnrollmentUcDef, ({ polisId }) =>
      answer('openEnrollment', () => {
        const known = founded.get(polisId);
        if (known) known.open = true;
        return ok({});
      }),
    );
  projects = new StubFacade(ProjectsModuleDef)
    .answer(GetProjectUcDef, () =>
      answer('getProject', () =>
        [...founded.values()].some(({ project }) => project)
          ? ok({ state: 'open' })
          : err({ ...SILENT, code: ProjectErrors.NOT_FOUND.code }),
      ),
    )
    .answer(CreateProjectUcDef, ({ ownPolisId }) =>
      answer('createProject', () => {
        const known = founded.get(ownPolisId ?? '');
        if (known) known.project = true;
        return ok({});
      }),
    );
  job = new SyncStreamPolisesJob(
    {
      ...env.deps,
      facades: new ModuleFacades([course, polis, projects]),
      polis: POLIS,
    },
    StreamModuleDef,
  );
});

const run = async () =>
  expectOk(await job.handle(Trace.forJob(SyncStreamPolisesJobDef)));
/** Записи в polis: чтения не в счёт. */
const written = () =>
  [...polis.received, ...projects.received]
    .map(({ def }) => def.name)
    .filter((name) => !name.startsWith('get'));
const logged = (level: string) =>
  env.ctx.logs.filter((it) => String(it.level).toLowerCase() === level);
const begunIn = (streamId: string) => {
  const student = StudentAr.restore(row(testUuid(3), { streamId }));
  expectOk(student.begin('drop', { by: MENTOR_ID }, T0));
  return student;
};
const seedOne = () =>
  env.streams.seed(state('enrollment', { uuid: A, number: 7 }));
const seedTwo = () =>
  env.streams.seed(
    state('enrollment', { uuid: A, number: 7 }),
    state('enrollment', { uuid: B, number: 8 }),
  );

describe('SyncStreamPolisesJob', () => {
  it('новый поток заводится от имени ментора под именем модуля и номером; второй прогон — 0 шагов', async () => {
    seedOne();

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(written()).toEqual([
      'foundPolis',
      'openEnrollment',
      'createProject',
    ]);
    const found = polis.received.find(({ def }) => def === FoundPolisUcDef);
    expect(found?.input).toMatchObject({
      parentId: POLIS.id,
      name: 'u7-school/Алгоритмика: ядро - 7',
    });
    expect(found?.caller.person()?.subject()?.uuid).toBe(MENTOR_ID);

    expect(await run()).toEqual({ processed: 0, failed: 0 });
    expect(written()).toHaveLength(3);
    expect(course.received).toHaveLength(1);
  });

  it('у записи «начато» — её поток не сверяется, соседний сверяется', async () => {
    seedTwo();
    env.students.findBegun = async () => [begunIn(A)];

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect([...founded.keys()]).toEqual([
      new DerivedPolisIds(POLIS.id, B).polisId,
    ]);
  });

  it('записи студентов не прочитать — это молчание polis: потоки не спрашивают', async () => {
    seedOne();
    env.students.findByStreams = async () => {
      throw new PolisUnavailable('polis');
    };

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    env.ctx.setNow(T0 + 30 * MINUTE);
    await run();
    expect(logged('error')).toHaveLength(1);
    expect(polis.received).toEqual([]);
  });

  it.each(['foundPolis', 'createProject', 'openEnrollment'])(
    'обрыв на %s: следующий прогон досылает недостающее, сделанное не повторяет',
    async (name) => {
      seedOne();
      refusals.set(name, SILENT);
      expect(await run()).toEqual({ processed: 0, failed: 1 });

      refusals.clear();
      expect(await run()).toEqual({ processed: 1, failed: 0 });
      expect(await run()).toEqual({ processed: 0, failed: 0 });
      expect([...founded.values()]).toEqual([{ project: true, open: true }]);
      const others = written().filter((it) => it !== name);
      expect(new Set(others).size).toBe(others.length);
    },
  );

  it('отказ polis останавливает только свой поток; в журнале — один раз, пока не сменится', async () => {
    seedTwo();
    refusals.set('foundPolis', DENIED);

    expect(await run()).toEqual({ processed: 0, failed: 2 });
    await run();
    expect(logged('warn')).toHaveLength(2);

    refusals.set('foundPolis', { ...DENIED, code: 'POLIS_NAME_TAKEN' });
    await run();
    expect(logged('warn')).toHaveLength(4);
    expect(logged('error')).toEqual([]);
  });

  it('молчание polis кончает прогон: второй поток не спрашивают', async () => {
    seedTwo();
    refusals.set('getPolis', SILENT);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(polis.received).toHaveLength(1);
  });

  it('о долгом молчании администраторы узнают один раз, о возвращении — тоже', async () => {
    seedOne();
    refusals.set('getPolis', SILENT);
    await run();
    env.ctx.setNow(T0 + 29 * MINUTE);
    await run();
    expect([...logged('warn'), ...logged('error')]).toEqual([]);

    env.ctx.setNow(T0 + 30 * MINUTE);
    await run();
    env.ctx.setNow(T0 + 35 * MINUTE);
    await run();
    expect(logged('error')).toHaveLength(1);

    refusals.clear();
    await run();
    await run();
    expect(logged('warn')).toHaveLength(1);

    // Новое молчание отсчитывается заново.
    refusals.set('getPolis', SILENT);
    await run();
    expect(logged('error')).toHaveLength(1);
  });

  it('чтения идут, а запись молчит: сошедшийся сосед молчания не прячет', async () => {
    seedOne();
    await run();
    seedTwo();
    refusals.set('foundPolis', SILENT);
    await run();
    env.ctx.setNow(T0 + 30 * MINUTE);
    await run();
    expect(logged('error')).toHaveLength(1);
  });

  it('людей polis не прочесть — это отказ, а не пустой поток', async () => {
    seedOne();
    await run();
    const before = written().length;
    refusals.set('getParticipants', DENIED);

    expect(await run()).toEqual({ processed: 0, failed: 1 });
    expect(written()).toHaveLength(before);
  });

  it('идущий поток читается каждый прогон; завершённый с отказом — тоже', async () => {
    seedOne();
    await run();
    await run();
    const reads = polis.received.length;
    await run();
    expect(polis.received.length).toBeGreaterThan(reads);

    env.streams.seed(state('completed', { uuid: B, number: 8 }));
    refusals.set('getPolis', DENIED);
    await run();
    const refused = polis.received.length;
    await run();
    expect(polis.received).toHaveLength(refused + 2);
  });

  it('поток без номера не заводится, соседний — заводится', async () => {
    env.streams.seed(
      state('enrollment', { uuid: A }),
      state('enrollment', { uuid: B, number: 8 }),
    );

    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(founded.size).toBe(1);
    expect(logged('info')).toHaveLength(1);
  });

  it('завершённый поток, с которым всё решено, читают раз в сутки', async () => {
    env.streams.seed(state('completed', { uuid: A, number: 7 }));
    await run();
    await run();
    expect(polis.received).toHaveLength(1);

    env.ctx.setNow(T0 + 24 * 60 * MINUTE);
    await run();
    expect(polis.received).toHaveLength(2);
  });
});
