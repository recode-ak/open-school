import {
  afterEach,
  beforeEach,
  describe,
  expect,
  type Mock,
  spyOn,
  test,
} from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { DerivedPolisIds } from '@o-scl/be-stream';
import {
  GetParticipantsUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  PolisModuleDef,
} from '@o-scl/domain/polis/contract';
import {
  ListProjectsUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import {
  ActivateStreamUcDef,
  ApproveEnrollmentRequestUcDef,
  CompleteStepUcDef,
  CompleteStreamUcDef,
  CompleteStudentUcDef,
  CreateStreamUcDef,
  DropStudentUcDef,
  EnrollStudentUcDef,
  FinishPolisStepsJobDef,
  GetEnrollmentAttemptsUcDef,
  InactivitySweepJobDef,
  ListOwnStudentsUcDef,
  ReinstateStudentUcDef,
  RequestReturnUcDef,
  StartSessionUcDef,
  StreamErrors,
  StreamModuleDef,
  StudentErrors,
  StudentEvents,
  SyncStreamContentUcDef,
  SyncStreamPolisesJobDef,
} from '@o-scl/domain/stream/contract';
import type { StudentRecordState } from '@o-scl/domain/stream/testing';
import {
  type AnyModuleDef,
  type Command,
  CoreErrors,
  GuestCaller,
  ok,
  type Result,
} from 'dmg-core';
import { Trace } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import { TestOpenSchoolApp } from '../src/testing';
import { type PolisBreak, type PolisHold, PolisService } from './polis-service';

// Весь путь потока и его студентов против настоящего polis на своём порту:
// права, порядок шагов и дни проверяет сам polis. Что и когда досылать о
// потоке — у `StreamPolisDcs`, шаги и отказы студента — у тестов be-stream.

const DAY = 24 * 60 * 60_000;
/** Разбор берётся за начатое не раньше чем через 20 секунд после вызова. */
const WAIT = 20_000;
const T0 = Date.UTC(2026, 5, 1, 10);
const PARENT = testUuid('polis:U7 School');
const MODULE = testUuid('module');
const LESSON = testUuid('lesson');
const STEP = testUuid('step');
const SECOND_STEP = testUuid('second step');
const NEW_STEP = testUuid('new step');
const MENTOR = testUuid('person:ментор');
const ANNA = testUuid('person:анна');
const BORIS = testUuid('person:борис');
const VERA = testUuid('person:вера');
const GLEB = testUuid('person:глеб');
const PEOPLE = {
  ментор: MENTOR,
  анна: ANNA,
  борис: BORIS,
  вера: VERA,
  глеб: GLEB,
};
/** Прежний файл студентов: с переездом в polis школа его не читает и не пишет. */
const OLD_STUDENTS = 'streams/students.json';
const RECORDS = 'streams/student-records.json';
const STREAMS = 'streams/streams.json';

const FILES = {
  'users/users.json': Object.entries(PEOPLE).map(([name, uuid], i) => ({
    uuid,
    name,
    telegramId: i + 1,
    createdAt: T0,
  })),
  'members/members.json': [],
  [OLD_STUDENTS]: [{ uuid: testUuid('прежняя запись') }],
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
let polis: PolisService;
let world: TestOpenSchoolApp;
/** Обрывов сотни, и каждый — запись со стеком: в выводе она прятала бы красное. */
let errors: Mock<typeof console.error>;

beforeEach(async () => {
  tmp = TempDir.create('open-school-app-stream-polis-');
  now = T0;
  errors = spyOn(console, 'error').mockImplementation(() => {});
  for (const [file, rows] of Object.entries(FILES)) {
    const path = join(tmp.path, file);
    await mkdir(dirname(path), { recursive: true });
    await Bun.write(path, JSON.stringify(rows));
  }
  polis = new PolisService(
    [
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
          { personId: GLEB, name: 'Глеб', voice: false },
        ],
      }),
    ],
    () => now,
  );
  world = new TestOpenSchoolApp(
    tmp.path,
    {
      mentorIds: [MENTOR],
      organizerIds: [],
      polis: { id: PARENT, namePrefix: 'u7-school' },
    },
    { openPolis: polis.source, clock: () => now },
  );
});

afterEach(async () => {
  await world.bus.delivered();
  await polis.stop();
  errors.mockRestore();
  tmp.dispose();
});

type StreamUc = (typeof StreamModuleDef)['useCases'][number];

type StreamJob = (typeof StreamModuleDef)['jobs'][number];

const runJob = (job: StreamJob) =>
  world.app.apiApp.runJob(StreamModuleDef, job, Trace.forJob(job));
const sync = async () => expectOk(await runJob(SyncStreamPolisesJobDef));
const finishSteps = async () => expectOk(await runJob(FinishPolisStepsJobDef));

/** Школьные половины записей, как они лежат в файле. */
const records = async (): Promise<
  Pick<
    StudentRecordState,
    | 'uuid'
    | 'userId'
    | 'begun'
    | 'request'
    | 'awaitsLaunch'
    | 'stays'
    | 'steps'
    | 'currentStepId'
    | 'completedAt'
    | 'returnRequest'
  >[]
> => {
  const file = Bun.file(join(tmp.path, RECORDS));
  return (await file.exists()) ? file.json() : [];
};
const begun = async () =>
  (await records()).flatMap((it) => it.begun?.action ?? []);

/** Действия школы: каждое отдаёт ответ, часов не двигает. */
class School {
  private streamId = '';

  get id(): string {
    return this.streamId;
  }

  async create(enrollmentKey?: string, title = 'Летний поток') {
    const res = await this.act(
      MENTOR,
      CreateStreamUcDef.command({
        title,
        description: 'Первый поток',
        moduleId: MODULE,
        startDate: T0 + 30 * DAY,
        result: 'Ядро освоено',
        ...(enrollmentKey === undefined ? {} : { enrollmentKey }),
      }),
    );
    this.streamId = expectOk(res).streamId;
    return res;
  }

  enroll = (userId: string, enrollmentKey?: string) =>
    this.act(
      userId,
      EnrollStudentUcDef.command({
        streamId: this.streamId,
        ...(enrollmentKey === undefined ? {} : { enrollmentKey }),
      }),
    );
  approve = async (userId: string) =>
    this.act(
      MENTOR,
      ApproveEnrollmentRequestUcDef.command(await this.record(userId)),
    );
  drop = async (userId: string) =>
    this.act(userId, DropStudentUcDef.command(await this.record(userId)));
  reinstate = async (userId: string) =>
    this.act(MENTOR, ReinstateStudentUcDef.command(await this.record(userId)));
  finish = async (userId: string, outcome: 'advanced' | 'unfinished') =>
    this.act(
      MENTOR,
      CompleteStudentUcDef.command({ ...(await this.record(userId)), outcome }),
    );
  launch = () =>
    this.act(MENTOR, ActivateStreamUcDef.command({ streamId: this.streamId }));
  complete = () =>
    this.act(MENTOR, CompleteStreamUcDef.command({ streamId: this.streamId }));
  startSession = async (userId: string) =>
    this.act(userId, StartSessionUcDef.command(await this.record(userId)));
  completeStep = async (userId: string, stepId: string) =>
    this.act(
      userId,
      CompleteStepUcDef.command({ ...(await this.record(userId)), stepId }),
    );
  own = (userId: string) => this.act(userId, ListOwnStudentsUcDef.command({}));
  requestReturn = async (userId: string) =>
    this.act(userId, RequestReturnUcDef.command(await this.record(userId)));
  /** Обновление контента; своих подтверждений студентов тест не ждёт. */
  syncContent = () =>
    this.act(
      MENTOR,
      SyncStreamContentUcDef.command({
        streamId: this.streamId,
        confirmedStudentIds: [],
      }),
    );
  attempts = (userId: string) =>
    this.act(
      userId,
      GetEnrollmentAttemptsUcDef.command({ streamId: this.streamId }),
    );

  private async record(userId: string) {
    const row = (await records()).find((it) => it.userId === userId);
    return { streamId: this.streamId, studentId: row?.uuid ?? '' };
  }

  private async act<D extends StreamUc>(by: string, command: Command<D>) {
    const { apiApp, callers } = world.app;
    const caller = expectOk(await callers.resolve(by, testTrace()));
    return apiApp.dispatch(StreamModuleDef, command, caller, testTrace());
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
  const own = expectOk(
    await ask(PolisModuleDef, GetPolisUcDef.command({ polisId })),
  );
  const { participants } = expectOk(
    await ask(PolisModuleDef, GetParticipantsUcDef.command({ polisId })),
  );
  return {
    parent: own.parent?.name,
    name: own.name,
    project: { name: project.name, state: project.state },
    leader: own.leader.personId,
    isOpen: own.enrollmentOpen,
    isClosed: own.closed !== undefined,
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
        ['joined', '2026-06-06', 'left', '2026-06-10'],
        ['added', '2026-06-11', undefined, undefined],
      ],
      outcome: 'Не пройден',
    },
    Вера: {
      periods: [['joined', '2026-06-04', 'ended', '2026-07-19']],
      outcome: undefined,
    },
    Глеб: {
      periods: [['added', '2026-06-09', 'left', '2026-06-15']],
      outcome: undefined,
    },
  },
};

/** События пути, которые говорят о записанном в polis, — каждое один раз. */
const TOLD = [
  'enrolled Анна',
  'enrolled Борис',
  'enrolled Вера',
  'abandoned Борис',
  'enrolled Борис',
  'requested Глеб',
  'requestApproved Глеб',
  'abandoned Борис',
  'reinstated Борис',
  'completed Анна',
  'outcomeChanged Анна',
  'completed Борис',
  'abandoned Глеб',
  'abandoned Вера',
];

const NAMES = new Map([
  [ANNA, 'Анна'],
  [BORIS, 'Борис'],
  [VERA, 'Вера'],
  [GLEB, 'Глеб'],
]);

/** Слушает события записи с подписки. */
const listen = (): string[] => {
  const told: string[] = [];
  const {
    enrolled,
    requested,
    requestApproved,
    abandoned,
    reinstated,
    completed,
    outcomeChanged,
  } = StudentEvents;
  const heard = {
    enrolled,
    requested,
    requestApproved,
    abandoned,
    reinstated,
    completed,
    outcomeChanged,
  };
  for (const [name, def] of Object.entries(heard)) {
    world.bus.subscribe(def, async ({ payload }) => {
      told.push(`${name} ${NAMES.get(payload.userId)}`);
    });
  }
  return told;
};

type Answer = Result<unknown, { readonly code: string }>;

/** Действие пути; `days` — через сколько дней после прежнего, обычно один. */
type Deed = {
  readonly name: string;
  readonly days?: number;
  run(): Promise<Answer>;
};

/** Обход простоя; неудача — молчание polis: других причин на пути нет. */
const sweep = async (): Promise<Answer> => {
  const res = await runJob(InactivitySweepJobDef);
  if (!res.ok) return res;
  return res.value.failed === 0
    ? ok()
    : CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });
};

/** Запись, приём, уход, возврат, исход и его смена, «перестал учиться». */
const deeds = (school: School): readonly Deed[] => [
  { name: 'запись Анны', run: () => school.enroll(ANNA) },
  { name: 'запись Бориса', run: () => school.enroll(BORIS) },
  { name: 'запись Веры', run: () => school.enroll(VERA) },
  { name: 'уход до старта', run: () => school.drop(BORIS) },
  { name: 'новая запись', run: () => school.enroll(BORIS) },
  { name: 'запуск', run: () => school.launch() },
  { name: 'заявка в идущий', run: () => school.enroll(GLEB) },
  { name: 'приём', run: () => school.approve(GLEB) },
  { name: 'уход', run: () => school.drop(BORIS) },
  { name: 'возврат', run: () => school.reinstate(BORIS) },
  { name: 'исход', run: () => school.finish(ANNA, 'unfinished') },
  { name: 'смена исхода', run: () => school.finish(ANNA, 'advanced') },
  { name: 'исход Бориса', run: () => school.finish(BORIS, 'unfinished') },
  { name: 'уход принятого', run: () => school.drop(GLEB) },
  { name: 'предупреждение студенту', days: 30, run: sweep },
  { name: 'предупреждение ментору', days: 2, run: sweep },
  { name: 'перестал учиться', days: 2, run: sweep },
  { name: 'завершение', run: () => school.complete() },
];

/**
 * Проходит путь со сверкой потоков после каждого действия. `cut` рвёт связь в
 * каждом действии и каждой сверке; затем polis поднимается, и действие
 * доводит разбор, а не начатое — человек вторым нажатием. Ответ — имена
 * действий, которых обрыв коснулся.
 */
const live = async (cut?: PolisBreak): Promise<string[]> => {
  const school = new School();
  const reached: string[] = [];
  const cutOff = async <T>(name: string, run: () => Promise<T>) => {
    if (cut) polis.break(cut);
    const res = await run();
    if (cut && polis.calls >= cut.call) reached.push(name);
    polis.restore();
    return res;
  };
  const settle = async () => {
    await cutOff('сверка', sync);
    expect((await sync()).failed).toBe(0);
    expect(await sync()).toEqual(NOTHING);
  };

  await school.create();
  await settle();
  let day = T0;
  for (const { name, days = 1, run } of deeds(school)) {
    day += days * DAY;
    now = day;
    const res = await cutOff(name, run);
    if ((await begun()).length > 0) {
      expect(res.ok).toBe(false);
      now += WAIT;
      expect(await finishSteps()).toEqual({ processed: 1, failed: 0 });
      expect(await begun()).toEqual([]);
    } else if (!res.ok) {
      // Без обрыва отказов на пути нет, а при нём polis лежал до начала
      const { code } = res.error;
      const { code: silence } = CoreErrors.SERVICE_UNAVAILABLE;
      expect([name, code, cut !== undefined]).toEqual([name, silence, true]);
      expectOk(await run());
    }
    await settle();
  }
  await world.bus.delivered();
  return reached;
};

const oldStudents = () => Bun.file(join(tmp.path, OLD_STUDENTS)).text();

describe('OpenSchoolApp: поток школы в polis', () => {
  test('путь студентов: каждое действие записано в polis сразу, сверке досылать нечего', async () => {
    const before = await oldStudents();
    const told = listen();

    await live();

    expect(await inPolis()).toEqual(PASSED);
    expect(told).toEqual(TOLD);
    expect(await oldStudents()).toBe(before);
  });

  for (const lost of [false, true]) {
    const what = lost
      ? 'polis записал, а ответ потерян'
      : 'polis не получил обращения';
    // Больше всего обращений — шесть; последний проход обрыва не встречает и
    // этим держит счёт: станет их больше — покраснеет.
    for (let call = 1; call <= 7; call++) {
      test(`обрыв на обращении ${call} каждого действия (${what}): то же участие, события по разу`, async () => {
        const told = listen();

        const reached = await live({ call, lost });

        expect(reached.length > 0).toBe(call < 7);
        expect(await inPolis()).toEqual(PASSED);
        expect(told).toEqual(TOLD);
      });
    }
  }

  test('пока запись студента «начата», поток не запустить и не завершить', async () => {
    const school = new School();
    await school.create();
    await sync();
    now += DAY;
    // Полис прочитан, вход в полис выполнен, ответ о нём потерян
    polis.break({ call: 2, lost: true });
    expectErr(await school.enroll(ANNA), StudentErrors.POLIS_SILENT.code);
    polis.restore();

    expectErr(await school.launch(), StreamErrors.STUDENTS_BEGUN.code);
    now += WAIT;
    await finishSteps();
    expectOk(await school.launch());

    now += DAY;
    // Запись прочитана, полис прочитан, уход до polis не дошёл
    polis.break({ call: 4, lost: false });
    expectErr(await school.drop(ANNA), StudentErrors.POLIS_SILENT.code);
    polis.restore();

    expectErr(await school.complete(), StreamErrors.STUDENTS_BEGUN.code);
    now += WAIT;
    await finishSteps();
    expectOk(await school.complete());
  });

  test('polis долго отвечал до «начато»: разбор не повторяет действие, пока операция ждёт ответа', async () => {
    const school = new School();
    await school.create();
    await sync();
    now += DAY;
    const reading = polis.hold({ call: 1, done: true });
    const enrolling = school.enroll(ANNA);
    await reading.reached;
    now += WAIT;
    const joining = polis.hold({ call: 1, done: false });
    reading.release();
    await joining.reached;

    expect(await finishSteps()).toEqual(NOTHING);

    joining.release();
    expectOk(await enrolling);
    expect(await begun()).toEqual([]);
  });

  describe('polis отвечает сбоем каждый раз одной записи или потоку', () => {
    /** Записались, а polis упал на самом шаге: записи «начаты». */
    const beginAll = async (deeds: readonly (() => Promise<Answer>)[]) => {
      polis.fail(({ uc }) => uc === JoinPolisUcDef.name);
      for (const deed of deeds) {
        expectErr(await deed(), StudentErrors.POLIS_SILENT.code);
      }
      polis.restore();
    };
    const sweeps = async (times: number) => {
      for (let i = 0; i < times; i++) {
        now += WAIT;
        await finishSteps();
      }
    };
    const begunBy = async () =>
      (await records()).flatMap((it) => (it.begun ? NAMES.get(it.userId) : []));

    test('падает на Анне — Борис доведён следующим прогоном, Анна ждёт', async () => {
      const school = new School();
      await school.create();
      await sync();
      now += DAY;
      await beginAll([() => school.enroll(ANNA), () => school.enroll(BORIS)]);
      polis.fail(({ uc, by }) => uc === JoinPolisUcDef.name && by === ANNA);

      await sweeps(2);

      expect(await begunBy()).toEqual(['Анна']);
      polis.restore();
      await sweeps(1);
      expect(await begunBy()).toEqual([]);
      expectOk(await school.launch());
    });

    test('участники одного потока не читаются — запись другого доведена', async () => {
      const [broken, other] = [new School(), new School()];
      await broken.create();
      await other.create(undefined, 'Осенний поток');
      await sync();
      now += DAY;
      await beginAll([() => broken.enroll(ANNA), () => other.enroll(BORIS)]);
      const { polisId } = new DerivedPolisIds(PARENT, broken.id);
      polis.fail(
        (call) =>
          call.uc === GetParticipantsUcDef.name && call.polisId === polisId,
      );

      await sweeps(2);

      expect(await begunBy()).toEqual(['Анна']);
    });

    test('polis лежит — прогон кончается на первом молчании', async () => {
      const school = new School();
      await school.create();
      await sync();
      now += DAY;
      await beginAll([() => school.enroll(ANNA), () => school.enroll(BORIS)]);

      for (let i = 0; i < 3; i++) {
        polis.break({ call: 1, lost: false });
        now += WAIT;
        expect(await finishSteps()).toEqual({ processed: 0, failed: 1 });
        expect(polis.calls).toBe(1);
      }
      polis.restore();
      await sweeps(1);
      expect(await begunBy()).toEqual([]);
    });
  });

  /**
   * Обе стороны перебирают порядок целиком: одна операция ждёт polis на каждом
   * своём обращении — до него и после, — а вторая проходит в это время вся.
   */
  describe('действие студента и перемена потока — в любом порядке', () => {
    /** Шаги урока теперь такие; в поток их вносит обновление. */
    const teach = async (...stepIds: string[]) => {
      const lessons = join(tmp.path, 'courses/lessons.json');
      const steps = join(tmp.path, 'courses/steps.json');
      const [lesson] = await Bun.file(lessons).json();
      const [step] = await Bun.file(steps).json();
      const known = [STEP, SECOND_STEP, NEW_STEP];
      await Bun.write(lessons, JSON.stringify([{ ...lesson, stepIds }]));
      await Bun.write(
        steps,
        JSON.stringify(known.map((uuid) => ({ ...step, uuid }))),
      );
    };
    // Борис в потоке всегда: без записей перемена потока polis не ждала бы
    const enrolling = async (school: School) => {
      expectOk(await school.enroll(BORIS));
    };
    const leftBefore = async (school: School) => {
      await enrolling(school);
      expectOk(await school.enroll(ANNA));
      expectOk(await school.drop(ANNA));
    };
    const running = async (school: School) => {
      expectOk(await school.launch());
      expectOk(await school.finish(BORIS, 'advanced'));
    };
    const requested = async (school: School) => {
      await enrolling(school);
      await running(school);
      expectOk(await school.enroll(ANNA));
    };
    const leftAfter = async (school: School) => {
      await enrolling(school);
      expectOk(await school.enroll(ANNA));
      await running(school);
      expectOk(await school.drop(ANNA));
    };

    /**
     * Гонка: что было, две операции и сколько раз студент зовёт polis; поток
     * всегда один — за участниками.
     */
    type Race = {
      readonly name: string;
      prepare(school: School): Promise<unknown>;
      /** В самый день гонки: занятие дня не живёт. */
      ready?(school: School): Promise<Answer>;
      deed(school: School): Promise<Answer>;
      readonly deedCalls: number;
      change(school: School): Promise<Answer>;
    };
    const RACES: readonly Race[] = [
      {
        name: 'запись и запуск',
        prepare: enrolling,
        deed: (school) => school.enroll(ANNA),
        deedCalls: 2,
        change: (school) => school.launch(),
      },
      {
        name: 'новая запись и запуск',
        prepare: leftBefore,
        deed: (school) => school.enroll(ANNA),
        deedCalls: 3,
        change: (school) => school.launch(),
      },
      {
        name: 'заявка и завершение',
        prepare: async (school) => {
          await enrolling(school);
          await running(school);
        },
        deed: (school) => school.enroll(ANNA),
        deedCalls: 0,
        change: (school) => school.complete(),
      },
      {
        name: 'возврат и завершение',
        prepare: leftAfter,
        deed: (school) => school.reinstate(ANNA),
        deedCalls: 3,
        change: (school) => school.complete(),
      },
      {
        name: 'приём и обновление',
        prepare: async (school) => {
          await requested(school);
          await teach(NEW_STEP);
        },
        deed: (school) => school.approve(ANNA),
        deedCalls: 2,
        change: (school) => school.syncContent(),
      },
      {
        name: 'возврат и обновление',
        prepare: async (school) => {
          await leftAfter(school);
          await teach(NEW_STEP);
        },
        deed: (school) => school.reinstate(ANNA),
        deedCalls: 3,
        change: (school) => school.syncContent(),
      },
      {
        // Анна на первом шаге, обновление меняет второй: её запись не трогает
        name: 'шаг урока и обновление',
        prepare: async (school) => {
          await enrolling(school);
          expectOk(await school.enroll(ANNA));
          await teach(STEP, SECOND_STEP);
          expectOk(await school.syncContent());
          await running(school);
          await teach(STEP, NEW_STEP);
        },
        ready: (school) => school.startSession(ANNA),
        deed: (school) => school.completeStep(ANNA, STEP),
        deedCalls: 1,
        change: (school) => school.syncContent(),
      },
      {
        name: 'просьба вернуться и завершение',
        prepare: leftAfter,
        deed: (school) => school.requestReturn(ANNA),
        deedCalls: 2,
        change: (school) => school.complete(),
      },
    ];

    /** Чего не бывает ни при каком порядке. */
    const broken = async (): Promise<string[]> => {
      const [stream] = await Bun.file(join(tmp.path, STREAMS)).json();
      const steps = JSON.stringify(stream.contentSnapshot);
      const all = await records();
      if (stream.status === 'completed' && all.some((it) => it.returnRequest)) {
        return ['просьба вернуться в завершённом'];
      }
      const living = all.filter(
        (it) =>
          it.request !== 'declined' &&
          it.completedAt === undefined &&
          it.stays.at(-1)?.goneAt === undefined,
      );
      return living.flatMap((it) => {
        if (stream.status === 'completed') return 'живая запись в завершённом';
        if (stream.status !== 'active' || it.request) return [];
        if (it.awaitsLaunch) return 'зачислен в идущем';
        if (it.steps.length === 0) return 'учится без первого шага';
        return steps.includes(it.currentStepId) ? [] : 'учится на снятом шаге';
      });
    };

    /** Одно место удержания; ответ — дошла ли до него операция. */
    const run = async (
      { prepare, ready, deed, change }: Race,
      hold: PolisHold,
      isDeedHeld: boolean,
    ): Promise<boolean> => {
      const school = new School();
      await school.create();
      await sync();
      now += DAY;
      await prepare(school);
      now += DAY;
      if (ready) expectOk(await ready(school));
      // Реакции подготовки тоже зовут polis: счёт — только гонки
      await world.bus.delivered();
      const [waiting, passing] = isDeedHeld ? [deed, change] : [change, deed];
      const held = polis.hold(hold);
      const first = waiting(school);
      const isReached = await Promise.race([
        held.reached.then(() => true),
        first.then(() => false),
      ]);
      if (isReached) await passing(school);
      held.release();
      await first;
      polis.release();
      return isReached;
    };

    for (const race of RACES) {
      for (const isDeedHeld of [true, false]) {
        const calls = isDeedHeld ? race.deedCalls : 1;
        const who = isDeedHeld ? 'студента' : 'поток';
        for (let call = 1; call <= calls; call++) {
          for (const done of [false, true]) {
            const when = `${call}, ${done ? 'после ответа' : 'до него'}`;
            test(`${race.name}: polis держит ${who} на обращении ${when}`, async () => {
              expect(await run(race, { call, done }, isDeedHeld)).toBe(true);

              expect(await begun()).toEqual([]);
              expect(await broken()).toEqual([]);
            });
          }
        }
      }
    }
  });

  test('два нажатия «записаться» сразу: запись одна — и заявка, и зачисление', async () => {
    const school = new School();
    await school.create();
    await sync();
    now += DAY;

    const enrolled = await Promise.all([
      school.enroll(ANNA),
      school.enroll(ANNA),
    ]);
    expectOk(await school.launch());
    const requested = await Promise.all([
      school.enroll(BORIS),
      school.enroll(BORIS),
    ]);

    const answers = [enrolled, requested].map((pair) =>
      pair.map((it) => (it.ok ? 'ok' : it.error.code)).toSorted(),
    );
    const { code } = CoreErrors.VERSION_CONFLICT;
    expect(answers).toEqual([
      [code, 'ok'],
      [code, 'ok'],
    ]);
    expect((await records()).map((it) => NAMES.get(it.userId))).toEqual([
      'Анна',
      'Борис',
    ]);
  });

  test('polis лежит до нажатия: ничего не начато, попытка кодового слова не потрачена', async () => {
    const school = new School();
    await school.create('слово');
    await sync();
    now += DAY;
    expect(expectOk(await school.enroll(ANNA, 'не то'))).toEqual({
      outcome: 'wrong_key',
      attemptsLeft: 2,
    });

    polis.break({ call: 1, lost: false });
    const res = await school.enroll(ANNA, 'слово');
    polis.restore();

    expectErr(res, CoreErrors.SERVICE_UNAVAILABLE.code);
    expect(await records()).toEqual([]);
    expect(expectOk(await school.attempts(ANNA)).attemptsLeft).toBe(2);
    expect(expectOk(await school.enroll(ANNA, 'слово')).outcome).toBe(
      'enrolled',
    );
  });

  test('polis лежит: запись студента не прочитать — операция и задание называют его, а не «внутреннюю ошибку»', async () => {
    const school = new School();
    await school.create();
    await sync();
    now += DAY;
    expectOk(await school.enroll(ANNA));

    polis.break({ call: 1, lost: false });
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    expect(await school.own(ANNA)).toEqual({ ok: false, error: silent });
    expect(await runJob(InactivitySweepJobDef)).toEqual({
      ok: false,
      error: silent,
    });
    polis.restore();

    expect(expectOk(await school.own(ANNA))).toHaveLength(1);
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
