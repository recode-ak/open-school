import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  GetParticipantsUcDef,
  GetPolisUcDef,
  PolisModuleDef,
} from '@o-scl/domain/polis/contract';
import {
  ListProjectsUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import {
  ActivateStreamUcDef,
  CompleteStreamUcDef,
  CompleteStudentUcDef,
  CreateStreamUcDef,
  DropStudentUcDef,
  EnrollStudentUcDef,
  ReinstateStudentUcDef,
  StreamModuleDef,
  SyncStreamPolisesJobDef,
} from '@o-scl/domain/stream/contract';
import { type AnyModuleDef, type Command, GuestCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk, TempDir, testTrace, testUuid } from 'dmg-core/testing';
import { type CompaniesSource, company } from 'open-polis/connect';
import { TestOpenSchoolApp } from '../src/testing';

// Весь путь потока школы против настоящего polis в памяти: права, порядок
// шагов и дни проверяет сам polis. Что и когда досылать — у `StreamPolisDcs`,
// отказы и журнал — у теста задания.

const DAY = 24 * 60 * 60_000;
const T0 = Date.UTC(2026, 5, 1, 10);
const PARENT = testUuid('polis:U7 School');
const MODULE = testUuid('module');
const LESSON = testUuid('lesson');
const STEP = testUuid('step');
const MENTOR = testUuid('person:ментор');
const ANNA = testUuid('person:анна');
const BORIS = testUuid('person:борис');
const VERA = testUuid('person:вера');
const PEOPLE = { ментор: MENTOR, анна: ANNA, борис: BORIS, вера: VERA };

const FILES = {
  'users/users.json': Object.entries(PEOPLE).map(([name, uuid], i) => ({
    uuid,
    name,
    telegramId: i + 1,
    createdAt: T0,
  })),
  'members/members.json': [],
  'courses/modules.json': [
    {
      uuid: MODULE,
      title: 'Алгоритмика: ядро',
      description: 'Основы',
      authorId: MENTOR,
      status: 'published',
      projects: [
        {
          uuid: testUuid('project'),
          title: 'Введение',
          status: 'published',
          lessonIds: [LESSON],
        },
      ],
      createdAt: T0,
    },
  ],
  'courses/lessons.json': [
    {
      uuid: LESSON,
      moduleId: MODULE,
      title: 'Урок 1',
      status: 'published',
      stepIds: [STEP],
      mentorStepIds: [],
      createdAt: T0,
    },
  ],
  'courses/steps.json': [
    {
      uuid: STEP,
      moduleId: MODULE,
      kind: 'text',
      description: 'Шаг',
      content: 'Текст шага',
      status: 'published',
      createdAt: T0,
    },
  ],
};

let tmp: TempDir;
let now: number;
let source: CompaniesSource;
let world: TestOpenSchoolApp;

beforeEach(async () => {
  tmp = TempDir.create('open-school-app-stream-polis-');
  now = T0;
  for (const [file, rows] of Object.entries(FILES)) {
    const path = join(tmp.path, file);
    await mkdir(dirname(path), { recursive: true });
    await Bun.write(path, JSON.stringify(rows));
  }
  source = {
    app: 'open-school',
    companies: [
      company({
        polisId: PARENT,
        name: 'U7 School',
        ownerApp: 'open-school',
        leader: { personId: MENTOR, name: 'Ментор' },
      }),
      // Студенты в U7 School не состоят, но сервис людей их знает.
      company({
        polisId: testUuid('polis:люди'),
        name: 'Люди',
        leader: { personId: ANNA, name: 'Анна' },
        members: [
          { personId: BORIS, name: 'Борис', voice: false },
          { personId: VERA, name: 'Вера', voice: false },
        ],
      }),
    ],
  };
  world = new TestOpenSchoolApp(
    tmp.path,
    {
      mentorIds: [MENTOR],
      organizerIds: [],
      polis: { id: PARENT, namePrefix: 'u7-school' },
    },
    { openPolis: source, clock: () => now },
  );
});

afterEach(async () => {
  await world.bus.delivered();
  tmp.dispose();
});

type StreamUc = (typeof StreamModuleDef)['useCases'][number];

const sync = async () =>
  expectOk(
    await world.app.apiApp.runJob(
      StreamModuleDef,
      SyncStreamPolisesJobDef,
      Trace.forJob(SyncStreamPolisesJobDef),
    ),
  );

/** Действия школы; каждое — на день позже прежнего. */
class School {
  private streamId = '';
  private readonly students = new Map<string, string>();

  async create() {
    const command = CreateStreamUcDef.command({
      title: 'Летний поток',
      description: 'Первый поток',
      moduleId: MODULE,
      startDate: T0 + 30 * DAY,
      result: 'Ядро освоено',
    });
    const { streamId } = await this.act(MENTOR, command);
    this.streamId = streamId;
  }

  async enroll(userId: string) {
    const { streamId } = this;
    const res = await this.act(
      userId,
      EnrollStudentUcDef.command({ streamId }),
    );
    if (res.outcome !== 'enrolled') throw new Error(res.outcome);
    this.students.set(userId, res.studentId);
  }

  drop = (userId: string) =>
    this.act(userId, DropStudentUcDef.command(this.record(userId)));
  reinstate = (userId: string) =>
    this.act(MENTOR, ReinstateStudentUcDef.command(this.record(userId)));
  finish = (userId: string, outcome: 'advanced' | 'unfinished') =>
    this.act(
      MENTOR,
      CompleteStudentUcDef.command({ ...this.record(userId), outcome }),
    );
  launch = () =>
    this.act(MENTOR, ActivateStreamUcDef.command({ streamId: this.streamId }));
  complete = () =>
    this.act(MENTOR, CompleteStreamUcDef.command({ streamId: this.streamId }));

  private record(userId: string) {
    const studentId = this.students.get(userId) ?? '';
    return { streamId: this.streamId, studentId };
  }

  private async act<D extends StreamUc>(by: string, command: Command<D>) {
    const { apiApp, callers } = world.app;
    const caller = expectOk(await callers.resolve(by, testTrace()));
    const res = await apiApp.dispatch(
      StreamModuleDef,
      command,
      caller,
      testTrace(),
    );
    now += DAY;
    return expectOk(res);
  }
}

const ask = <M extends AnyModuleDef, D extends M['useCases'][number]>(
  module: M,
  command: Command<D>,
) => world.app.apiApp.dispatch(module, command, new GuestCaller(), testTrace());

/** Поток глазами polis: имя, набор, люди с периодами и исходами, проект. */
const inPolis = async () => {
  const projects = expectOk(
    await ask(
      ProjectsModuleDef,
      ListProjectsUcDef.command({ polisId: PARENT }),
    ),
  );
  const [project, ...others] = projects;
  const polisId = project?.ownPolisId;
  if (!polisId || others.length > 0) throw new Error(`${projects.length}`);
  const polis = expectOk(
    await ask(PolisModuleDef, GetPolisUcDef.command({ polisId })),
  );
  const { participants } = expectOk(
    await ask(PolisModuleDef, GetParticipantsUcDef.command({ polisId })),
  );
  return {
    parent: polis.parent?.name,
    name: polis.name,
    project: { name: project.name, state: project.state },
    leader: polis.leader.personId,
    isOpen: polis.enrollmentOpen,
    isClosed: polis.closed !== undefined,
    people: Object.fromEntries(
      participants.map(({ person, periods, outcome }) => [
        person.name ?? person.personId,
        {
          periods: periods.map(({ came, gone }) => [
            came.how,
            came.happened?.day,
            gone?.how,
            gone?.happened?.day,
          ]),
          outcome: outcome?.text,
        },
      ]),
    ),
  };
};

const NOTHING = { processed: 0, failed: 0 };
const NAME = 'u7-school/Алгоритмика: ядро - 10';

/** Поток после всего пути; период — как и когда пришёл, как и когда ушёл. */
const PASSED = {
  parent: 'U7 School',
  name: NAME,
  project: { name: NAME, state: 'completed' as const },
  leader: MENTOR,
  isOpen: undefined,
  isClosed: true,
  people: {
    Анна: {
      periods: [['joined', '2026-06-02', undefined, undefined]],
      outcome: 'Пройден',
    },
    Борис: {
      periods: [
        ['joined', '2026-06-03', 'left', '2026-06-05'],
        ['joined', '2026-06-06', 'left', '2026-06-08'],
        ['added', '2026-06-09', undefined, undefined],
      ],
      outcome: 'Не пройден',
    },
    Вера: {
      periods: [['joined', '2026-06-04', 'left', '2026-06-10']],
      outcome: undefined,
    },
  },
};

/** Весь путь; `after` — после каждого действия школы. */
const live = async (school: School, after: () => Promise<unknown>) => {
  const path = [
    () => school.create(),
    () => school.enroll(ANNA),
    () => school.enroll(BORIS),
    () => school.enroll(VERA),
    () => school.drop(BORIS),
    () => school.enroll(BORIS),
    () => school.launch(),
    () => school.drop(BORIS),
    () => school.reinstate(BORIS),
    () => school.drop(VERA),
    () => school.finish(ANNA, 'unfinished'),
    () => school.finish(ANNA, 'advanced'),
    () => school.finish(BORIS, 'unfinished'),
    () => school.complete(),
  ];
  for (const act of path) {
    await act();
    await after();
  }
};

describe('OpenSchoolApp: поток школы в polis', () => {
  test('путь потока со сверкой после каждого шага: polis знает то же, что школа; ещё прогон — 0 шагов', async () => {
    await live(new School(), async () => {
      expect(await sync()).toEqual({ processed: 1, failed: 0 });
      expect(await sync()).toEqual(NOTHING);
    });

    expect(await inPolis()).toEqual(PASSED);
  });

  test('polis молчал весь путь: школа работала, после подъёма один прогон досылает всё', async () => {
    source.down = true;
    await live(new School(), async () => {
      expect(await sync()).toEqual({ processed: 0, failed: 1 });
    });

    source.down = false;
    expect(await sync()).toEqual({ processed: 1, failed: 0 });
    expect(await sync()).toEqual(NOTHING);
    expect(await inPolis()).toEqual(PASSED);
  });

  test('обрыв на каждом шаге: следующие прогоны досылают всё', async () => {
    const school = new School();
    source.down = true;
    await live(school, async () => {});
    // После `alive` обращений — молчание. Заведённый поток — это три чтения и
    // один шаг за прогон: обрыв приходится на каждый шаг по очереди.
    let alive = 0;
    Object.defineProperty(source, 'down', { get: () => alive-- <= 0 });
    let runs = 0;
    do {
      runs++;
      alive = Math.min(runs, 4);
      await sync();
    } while (alive < 0);
    expect(runs).toBeGreaterThan(12);

    alive = Number.POSITIVE_INFINITY;
    expect(await sync()).toEqual(NOTHING);
    const { people, ...rest } = await inPolis();
    const { people: passed, ...known } = PASSED;
    expect(rest).toEqual(known);
    // Опоздавшего к закрытому набору добавляет приложение: `joined` → `added`.
    const days = (all: typeof people) =>
      Object.entries(all).map(([name, { periods, outcome }]) => [
        name,
        outcome,
        periods.map(([, ...rest]) => rest),
      ]);
    expect(days(people)).toEqual(days(passed as typeof people));
  });

  test('новый поток: набор открыт, ведёт ментор', async () => {
    await new School().create();
    await sync();

    expect(await inPolis()).toEqual({
      parent: 'U7 School',
      name: NAME,
      project: { name: NAME, state: 'open' },
      leader: MENTOR,
      isOpen: true,
      isClosed: false,
      people: {},
    });
  });
});
