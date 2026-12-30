import {
  afterEach,
  beforeEach,
  describe,
  expect,
  type Mock,
  setDefaultTimeout,
  spyOn,
  test,
} from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { DerivedPolisIds } from '@o-scl/be-stream';
import {
  OpenMissedWindowsJobDef,
  PeerReviewModuleDef,
  REVIEW_WINDOW_DAYS,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review/contract';
import {
  CloseEnrollmentUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  ListPolisesUcDef,
  PolisErrors,
  PolisModuleDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  AddGoalUcDef,
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  ListAppTasksUcDef,
  ListNestedGoalsUcDef,
  ListProjectsUcDef,
  ProjectErrors,
  ProjectsModuleDef,
  SCHOOL_APP,
  StartGoalUcDef,
  StopProjectUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import {
  ActivateStreamUcDef,
  ApproveEnrollmentRequestUcDef,
  ArchiveStreamUcDef,
  CompleteStepUcDef,
  CompleteStreamUcDef,
  CompleteStudentUcDef,
  CreateStreamUcDef,
  DropStudentUcDef,
  EditStreamUcDef,
  EnrollStudentUcDef,
  FinishPolisStepsJobDef,
  GetEnrollmentAttemptsUcDef,
  InactivitySweepJobDef,
  ListOwnStudentsUcDef,
  ListStreamsUcDef,
  ReinstateStudentUcDef,
  RequestReturnUcDef,
  STREAM_TASK_KINDS,
  STUDY_LESSON,
  StartSessionUcDef,
  StreamErrors,
  StreamEvents,
  StreamModuleDef,
  StudentErrors,
  StudentEvents,
  SyncStreamContentUcDef,
  SyncStreamTasksJobDef,
  SyncStudentTasksJobDef,
  SyncStudyLessonsJobDef,
} from '@o-scl/domain/stream/contract';
import type {
  StreamRecordState,
  StudentRecordState,
} from '@o-scl/domain/stream/testing';
import {
  type AnyModuleDef,
  type Command,
  CoreErrors,
  GuestCaller,
  ok,
  type Result,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { InProcEventBus, MemoryFeed, Trace } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  MemoryLogger,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company, polisEvents } from 'open-polis/connect';
import { OpenSchoolApp, TEST_SCHOOL, usersSource } from '../src';
import { JOB_RUNS_FILE, POLIS_FEED_FILE } from '../src/data-layout';
import { TASK_SYNCS } from '../src/polis-feed';
import { STREAM_RECORDS_FILE, TestOpenSchoolApp } from '../src/testing';
import { SilentLogger } from '../src/testing/silent-logger';
import { HoldingBus } from './holding-bus';
import { type PolisBreak, type PolisHold, PolisService } from './polis-service';

// Весь путь потока и его студентов против настоящего polis на своём порту:
// права, порядок шагов и дни проверяет сам polis. Шаги и отказы по одному — у
// тестов be-stream.

const HOUR = 60 * 60_000;
// До 80 записей на диск за случай: занятый диск тянет каждую до секунды, и 5 с
// мало. Повисшее обращение к polis оборвёт его собственный срок.
setDefaultTimeout(60_000);

const DAY = 24 * HOUR;
/** Сколько ждут отзывы: до этого поток не завершить. */
const REVIEWS = REVIEW_WINDOW_DAYS.streamFate;
/** Разбор берётся за начатое не раньше чем через 60 секунд после вызова. */
const WAIT = 60_000;
const T0 = Date.UTC(2026, 5, 1, 10);
const PARENT = testUuid('polis:U7 School');
const MODULE = testUuid('module');
const LESSON = testUuid('lesson');
const STEP = testUuid('step');
const SECOND_STEP = testUuid('second step');
const NEW_STEP = testUuid('new step');
const MENTOR = testUuid('person:ментор');
const MODERATOR = testUuid('person:модератор');
const OUTSIDER = testUuid('person:ментор не организатор');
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
  модератор: MODERATOR,
  посторонний: OUTSIDER,
};
/** Прежние файлы: с переездом в polis школа их не читает и не пишет. */
const OLD_STREAMS = 'streams/streams.json';
const OLD_STUDENTS = 'streams/students.json';
const RECORDS = 'streams/student-records.json';

const FILES = {
  'users/users.json': Object.entries(PEOPLE).map(([name, uuid], i) => ({
    uuid,
    name,
    telegramId: i + 1,
    createdAt: T0,
  })),
  'members/members.json': [
    { uuid: MODERATOR, roles: ['MODERATOR'], createdAt: T0 },
  ],
  [OLD_STREAMS]: [{ uuid: testUuid('прежний поток') }],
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
let bus: HoldingBus;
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
        members: [
          {
            personId: MODERATOR,
            name: 'Модератор',
            voice: true,
            organizer: true,
          },
        ],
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
          { personId: OUTSIDER, name: 'Посторонний', voice: false },
        ],
      }),
    ],
    () => now,
  );
  bus = new HoldingBus(new InProcEventBus(new MemoryLogger()));
  world = new TestOpenSchoolApp(
    tmp.path,
    {
      mentorIds: [MENTOR, OUTSIDER],
      organizerIds: [],
      polis: { id: PARENT, namePrefix: 'u7-school' },
    },
    { eventBus: bus, openPolis: polis.source, clock: () => now },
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
const finishSteps = async () => expectOk(await runJob(FinishPolisStepsJobDef));

/** Дело кончилось или встало в очередь: новых обращений к polis от него нет. */
const stalled = async (task: Promise<unknown>): Promise<void> => {
  let isDone = false;
  const watch = task.then(() => {
    isDone = true;
  });
  for (let seen = -1; !isDone && seen !== polis.calls; ) {
    seen = polis.calls;
    await Promise.race([watch, Bun.sleep(50)]);
  }
};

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
    | 'activeSince'
  >[]
> => {
  const file = Bun.file(join(tmp.path, RECORDS));
  return (await file.exists()) ? file.json() : [];
};
/** Школьные половины потоков. */
const streamRecords = async (): Promise<
  Pick<
    StreamRecordState,
    | 'uuid'
    | 'title'
    | 'number'
    | 'begun'
    | 'launchedAt'
    | 'completedAt'
    | 'archived'
    | 'contentSnapshot'
  >[]
> => {
  const file = Bun.file(join(tmp.path, STREAM_RECORDS_FILE));
  return (await file.exists()) ? file.json() : [];
};
const begun = async () =>
  [...(await streamRecords()), ...(await records())].flatMap(
    (it) => it.begun?.action ?? [],
  );

/** Действия школы: каждое отдаёт ответ, часов не двигает. */
class School {
  private streamId = '';

  get id(): string {
    return this.streamId;
  }

  async create(enrollmentKey?: string, title = 'Летний поток') {
    const res = await this.found({ enrollmentKey, title });
    this.streamId = expectOk(res).streamId;
    return res;
  }

  /** Создание, которое может и сорваться: id потока — из файла. */
  async tryCreate() {
    const res = await this.found({});
    this.streamId = (await streamRecords())[0]?.uuid ?? '';
    return res;
  }

  found = ({
    enrollmentKey,
    title = 'Летний поток',
    by = MENTOR,
  }: {
    enrollmentKey?: string | undefined;
    title?: string;
    by?: string;
  }) =>
    this.act(
      by,
      CreateStreamUcDef.command({
        title,
        description: 'Первый поток',
        moduleId: MODULE,
        startDate: T0 + 30 * DAY,
        result: 'Ядро освоено',
        ...(enrollmentKey === undefined ? {} : { enrollmentKey }),
      }),
    );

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
  launch = (by = MENTOR) =>
    this.act(by, ActivateStreamUcDef.command({ streamId: this.streamId }));
  complete = (by = MENTOR) =>
    this.act(by, CompleteStreamUcDef.command({ streamId: this.streamId }));
  rename = (title: string) =>
    this.act(MENTOR, EditStreamUcDef.command({ streamId: this.id, title }));
  archive = () =>
    this.act(MENTOR, ArchiveStreamUcDef.command({ streamId: this.streamId }));
  streams = () => this.act(MENTOR, ListStreamsUcDef.command({}));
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

/** Приложение без человека. */
const BY_APP = new SystemCaller({
  kind: 'useCase',
  module: 'test',
  name: 'test',
});

/** Обращение приложения к целям и задачам polis мимо действий школы. */
const askByApp = <D extends (typeof ProjectsModuleDef)['useCases'][number]>(
  command: Command<D>,
) => world.app.apiApp.dispatch(ProjectsModuleDef, command, BY_APP, testTrace());

const ask = <M extends AnyModuleDef, D extends M['useCases'][number]>(
  module: M,
  command: Command<D>,
) => world.app.apiApp.dispatch(module, command, new GuestCaller(), testTrace());

/** Проекты потоков в полисе школы. */
const polisProjects = async () =>
  expectOk(
    await ask(
      ProjectsModuleDef,
      ListProjectsUcDef.command({ polisId: PARENT }),
    ),
  );
const polisNames = async () => (await polisProjects()).map((it) => it.name);

/** Поток глазами polis: имя, набор, люди с периодами и исходами, проект. */
const inPolis = async () => {
  const projects = await polisProjects();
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

/** Учебные проекты внутри целей студентов. */
const nestedGoals = async (polisId: string) =>
  expectOk(
    await ask(ProjectsModuleDef, ListNestedGoalsUcDef.command({ polisId })),
  );

/** Учёба в полисе потока: цели с их ходом, вложенные — с путём, и открытые уроки. */
const studyInPolis = async () => {
  const polisId = (await polisProjects())[0]?.ownPolisId ?? '';
  const students = expectOk(
    await ask(ProjectsModuleDef, ListProjectsUcDef.command({ polisId })),
  );
  const nested = await nestedGoals(polisId);
  const goals = [
    ...students,
    ...nested.map(({ name, state, within }) => ({
      name: [...within.map((it) => it.name), name].join(' › '),
      state,
    })),
  ];
  const lessons = expectOk(
    await askByApp(
      ListAppTasksUcDef.command({ app: 'open-school', kind: STUDY_LESSON }),
    ),
  );
  return {
    goals: goals
      .toSorted((a, b) => (a.name < b.name ? -1 : 1))
      .map(({ name, state }) => [name, state]),
    lessons: lessons.map(({ text }) => text),
  };
};

/** Закрыть единственный открытый урок в polis мимо школы. */
const closeLesson = async () => {
  const kind = STUDY_LESSON;
  const [task] = expectOk(
    await askByApp(ListAppTasksUcDef.command({ app: 'open-school', kind })),
  );
  const key = task?.app?.key ?? '';
  const outcome = 'cancelled';
  expectOk(await askByApp(CloseAppTaskUcDef.command({ kind, key, outcome })));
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

/** Учёба того же потока: у вернувшегося цель новая, открытого не осталось. */
const STUDIED = {
  goals: [
    'анна — учёба',
    'анна — учёба › Введение',
    'борис — учёба',
    'борис — учёба (2)',
    'борис — учёба (2) › Введение',
    'борис — учёба › Введение',
    'вера — учёба',
    'вера — учёба › Введение',
    'глеб — учёба',
    'глеб — учёба › Введение',
  ].map((name) => [name, 'stopped']),
  lessons: [],
};

/** Школьная половина того же потока: моменты — нажатий, а не разбора. */
const KEPT = {
  title: 'Летний поток',
  number: 10,
  launchedAt: T0 + 6 * DAY,
  completedAt: T0 + (49 + REVIEWS) * DAY,
  archived: true,
};

/** События пути, которые говорят о записанном в polis, — каждое один раз. */
const TOLD = [
  'поток created',
  'enrolled Анна',
  'enrolled Борис',
  'enrolled Вера',
  'abandoned Борис',
  'enrolled Борис',
  'поток launched',
  'requested Глеб',
  'requestApproved Глеб',
  'abandoned Борис',
  'reinstated Борис',
  'completed Анна',
  'outcomeChanged Анна',
  'completed Борис',
  'abandoned Глеб',
  'abandoned Вера',
  'поток completed',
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
  const { created, launched, completed: over } = StreamEvents;
  const streams = { created, launched, completed: over };
  for (const [name, def] of Object.entries(streams)) {
    world.bus.subscribe(def, async () => {
      told.push(`поток ${name}`);
    });
  }
  // Снятых на этом пути нет: polis ни в чём не отказывает
  for (const def of [
    StreamEvents.actionCancelled,
    StudentEvents.actionCancelled,
  ]) {
    world.bus.subscribe(def, async ({ payload }) => {
      told.push(`снято ${payload.action}`);
    });
  }
  for (const [name, def] of Object.entries(heard)) {
    world.bus.subscribe(def, async ({ payload }) => {
      told.push(`${name} ${NAMES.get(payload.userId)}`);
    });
  }
  return told;
};

/** Больше всего обращений к polis — у запуска: по целям и уроку каждому из троих. */
const MOST_CALLS = 19;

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

/** Сверка отзывов: чей срок вышел, тот больше не держит поток. */
const settleReviews = async (): Promise<Answer> => {
  const job = SyncReviewTasksJobDef;
  const res = await world.app.apiApp.runJob(
    PeerReviewModuleDef,
    job,
    Trace.forJob(job),
  );
  if (!res.ok) return res;
  return res.value.failed === 0
    ? ok()
    : CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });
};

/** Поток от создания до архива; запускает не его ментор, а модератор. */
const deeds = (school: School): readonly Deed[] => [
  { name: 'создание', days: 0, run: () => school.tryCreate() },
  { name: 'запись Анны', run: () => school.enroll(ANNA) },
  { name: 'запись Бориса', run: () => school.enroll(BORIS) },
  { name: 'запись Веры', run: () => school.enroll(VERA) },
  { name: 'уход до старта', run: () => school.drop(BORIS) },
  { name: 'новая запись', run: () => school.enroll(BORIS) },
  { name: 'запуск', run: () => school.launch(MODERATOR) },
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
  { name: 'срок отзывов вышел', days: REVIEWS, run: settleReviews },
  { name: 'завершение', run: () => school.complete() },
  { name: 'архив', run: () => school.archive() },
];

/**
 * Проходит путь. `cut` рвёт связь в каждом действии; затем polis поднимается, и
 * начатое доводит разбор, а не начатое — человек вторым нажатием. Ответ —
 * имена действий, которых обрыв коснулся.
 */
const live = async (cut?: PolisBreak): Promise<string[]> => {
  const school = new School();
  const reached: string[] = [];
  let day = T0;
  for (const { name, days = 1, run } of deeds(school)) {
    // Реакции тоже зовут polis, а счёт и обрыв — только этого действия: прежние
    // доставлены ещё в свой день, его собственные ждут, пока polis поднимется
    await bus.delivered();
    day += days * DAY;
    now = day;
    bus.hold();
    if (cut) polis.break(cut);
    const res = await run();
    if (cut && polis.calls >= cut.call) reached.push(name);
    polis.restore();
    bus.release();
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
      // Ответ о деле новой заявки потерян, а у повтора ключ другой — снимет сверка
      expectOk(await runJob(SyncStudentTasksJobDef));
    }
    expect(await finishSteps()).toEqual(NOTHING);
  }
  await world.bus.delivered();
  return reached;
};

const oldFiles = () =>
  Promise.all(
    [OLD_STREAMS, OLD_STUDENTS].map((it) =>
      Bun.file(join(tmp.path, it)).text(),
    ),
  );

/** Один поток, полис и проект; студенты запущенного — с моментом запуска. */
const expectPassed = async () => {
  expect(await inPolis()).toEqual(PASSED);
  expect(await studyInPolis()).toEqual(STUDIED);
  expect(await streamRecords()).toMatchObject([KEPT]);
  const started = (await records()).filter(
    (it) => it.userId === ANNA || it.userId === VERA,
  );
  expect(started.map((it) => it.activeSince)).toEqual([
    KEPT.launchedAt,
    KEPT.launchedAt,
  ]);
};

/** Открытые уроки в polis как есть: своя задача у каждого студента. */
const openLessons = async () =>
  expectOk(
    await askByApp(
      ListAppTasksUcDef.command({ app: SCHOOL_APP, kind: STUDY_LESSON }),
    ),
  );

/**
 * Новая версия над тем же каталогом впервые читает шину: закладки нет — идёт
 * сверка всех дел, а все задания просрочены. Ответ — когда прошли и те и другие.
 */
const firstRun = async (): Promise<readonly string[]> => {
  const lastRuns = join(tmp.path, JOB_RUNS_FILE);
  const names = world.app.modules.flatMap((it) => it.jobs.map((j) => j.name));
  const old = now - 60 * DAY;
  const before = Object.fromEntries(names.map((name) => [name, old]));
  await mkdir(dirname(lastRuns), { recursive: true });
  await Bun.write(lastRuns, JSON.stringify({ version: 1, lastRuns: before }));
  const app = new OpenSchoolApp(
    {
      ...{ mode: 'test', dbDir: tmp.path, openPolis: polis.source },
      users: usersSource(tmp.path, undefined),
      feed: new MemoryFeed({ clock: () => now, alive: [polisEvents.name] }),
      communityGroup: TEST_SCHOOL.communityGroup,
      studentGroup: TEST_SCHOOL.studentGroup,
    },
    {
      ...{ logger: new SilentLogger(), clock: () => now, jobStartDelayMs: 0 },
      school: {
        ...{ mentors: [MENTOR], organizers: [] },
        polis: { id: PARENT, namePrefix: 'u7-school' },
      },
    },
  );
  app.start();
  const isDone = async () => {
    const { lastRuns: runs }: { lastRuns: Record<string, number> } =
      await Bun.file(lastRuns).json();
    const isRead = await Bun.file(join(tmp.path, POLIS_FEED_FILE)).exists();
    return isRead && names.every((name) => runs[name] !== old);
  };
  const until = Date.now() + 20_000;
  while (!(await isDone())) {
    if (Date.now() > until) throw new Error('первый запуск не дошёл до конца');
    await Bun.sleep(20);
  }
  await app.stop();
  return names;
};

describe('OpenSchoolApp: первый запуск с задачами в polis', () => {
  test('сверка шины и просроченные задания уроков не закрывают и лишних не открывают', async () => {
    const school = new School();
    expectOk(await school.create());
    for (const id of [ANNA, BORIS]) expectOk(await school.enroll(id));
    expectOk(await school.launch());
    await world.bus.delivered();
    const lessons = await openLessons();
    expect(lessons).toHaveLength(2);
    now += 3 * HOUR;
    const sent: string[] = [];
    polis.fail(({ uc }) => {
      sent.push(uc);
      return false;
    });

    const jobs = await firstRun();

    expect(jobs).toContain(SyncStudyLessonsJobDef.name);
    // Сверки дел: пять от шины, пять по расписанию — и одна уроков
    const syncs = sent.filter((uc) => uc === SyncAppTasksUcDef.name);
    expect(syncs.length).toBeGreaterThan(2 * TASK_SYNCS.length);
    expect(await openLessons()).toEqual(lessons);
  });
});

describe('OpenSchoolApp: поток школы в polis', () => {
  test('учёбу polis записывает от приложения, уход — от студента', async () => {
    const school = new School();
    expectOk(await school.create());
    expectOk(await school.enroll(ANNA));
    await world.bus.delivered();
    const sent: (readonly [string, string | undefined])[] = [];
    polis.fail(({ uc, by }) => {
      sent.push([uc, by]);
      return false;
    });

    expectOk(await school.launch());
    expect(await studyInPolis()).toEqual({
      goals: [
        ['анна — учёба', 'open'],
        ['анна — учёба › Введение', 'open'],
      ],
      lessons: ['Урок «Урок 1»'],
    });
    expectOk(await school.drop(ANNA));

    expect(await studyInPolis()).toEqual({
      goals: [
        ['анна — учёба', 'stopped'],
        ['анна — учёба › Введение', 'stopped'],
      ],
      lessons: [],
    });
    expect(sent).toContainEqual(['leaveParticipation', ANNA]);
    expect(sent).toContainEqual(['createProject', undefined]);
    expect(sent).toContainEqual(['addGoal', undefined]);
    expect(sent).toContainEqual(['startGoal', undefined]);
    expect(sent).toContainEqual(['openAppTask', undefined]);
    expect(sent).toContainEqual(['closeAppTask', undefined]);
    expect(sent).toContainEqual(['stopProject', undefined]);
  });

  test('вышел прямо в polis — цели закрывает завершение потока', async () => {
    const school = new School();
    expectOk(await school.create());
    expectOk(await school.enroll(ANNA));
    now += DAY;
    expectOk(await school.launch());
    now += DAY;
    const polisId = (await polisProjects())[0]?.ownPolisId ?? '';
    const anna = expectOk(await world.app.callers.resolve(ANNA, testTrace()));
    expectOk(
      await world.app.apiApp.dispatch(
        PolisModuleDef,
        LeaveParticipationUcDef.command({ polisId }),
        anna,
        testTrace(),
      ),
    );
    now += DAY;
    expect((await studyInPolis()).goals.map(([, state]) => state)).toEqual([
      'open',
      'open',
    ]);

    expectOk(await school.complete());

    const { goals, lessons } = await studyInPolis();
    expect(goals.map(([, state]) => state)).toEqual(['stopped', 'stopped']);
    expect(lessons).toEqual([]);
    expect(await begun()).toEqual([]);
  });

  describe('учебный проект внутри цели студента', () => {
    /** Цели студентов идущего потока: id и то, что в них вложено. */
    const goalsOf = async () => {
      const polisId = (await polisProjects())[0]?.ownPolisId ?? '';
      const students = expectOk(
        await ask(ProjectsModuleDef, ListProjectsUcDef.command({ polisId })),
      );
      return Promise.all(
        students
          .toSorted((a, b) => (a.name < b.name ? -1 : 1))
          .map(async ({ projectId, name }) => {
            const inside = expectOk(
              await ask(
                ProjectsModuleDef,
                ListNestedGoalsUcDef.command({ goalId: projectId }),
              ),
            );
            return { projectId, name, inside };
          }),
      );
    };
    const running = async (...studentIds: string[]) => {
      const school = new School();
      expectOk(await school.create());
      for (const id of studentIds) expectOk(await school.enroll(id));
      expectOk(await school.launch());
      return school;
    };
    /** Цель Анны и открытый проект в ней. */
    const goalOfAnna = async () => {
      const [goal] = await goalsOf();
      const [inner] = goal?.inside ?? [];
      if (!goal || !inner) throw new Error('цели Анны в polis нет');
      return { goalId: goal.projectId, innerId: inner.projectId };
    };
    const add = (goalId: string, projectId: string, name: string) =>
      askByApp(
        AddGoalUcDef.command({
          goalId,
          projectId,
          name,
          result: 'Готово',
          managerId: MENTOR,
        }),
      );
    const stop = (projectId: string) =>
      askByApp(StopProjectUcDef.command({ projectId, reason: 'Хватит' }));

    test('у двух студентов проект назван одинаково, без номера и имени внешней; ведёт ментор', async () => {
      await running(ANNA, BORIS);

      const goals = await goalsOf();

      expect(
        goals.map(({ name, inside }) => [
          name,
          inside.map((it) => [it.name, it.manager.personId, it.state]),
        ]),
      ).toEqual([
        ['анна — учёба', [['Введение', MENTOR, 'open']]],
        ['борис — учёба', [['Введение', MENTOR, 'open']]],
      ]);
    });

    test('выполненный проект дополнили — в той же цели студента новый, «(2)»', async () => {
      const school = await running(ANNA);
      expectOk(await school.startSession(ANNA));
      expectOk(await school.completeStep(ANNA, STEP));
      await teach(STEP, NEW_STEP);
      expectOk(await school.syncContent());
      expect((await goalsOf())[0]?.inside).toHaveLength(1);

      // Обновление само в polis не пишет: новый шаг выдаёт нажатие студента
      expectOk(await school.startSession(ANNA));
      expectOk(await school.completeStep(ANNA, STEP));

      const [goal, ...others] = await goalsOf();
      expect(others).toEqual([]);
      expect(goal?.inside.map((it) => [it.name, it.state, it.step])).toEqual([
        // Выполнило приложение: ни сдачи, ни приёмки
        ['Введение', 'completed', 'done'],
        ['Введение (2)', 'open', 'started'],
      ]);
      const { lessons } = await studyInPolis();
      expect(lessons).toEqual(['Урок «Урок 1»']);
    });

    test('прямое завершение внешней при открытом проекте — отказ, а исход школы закрывает изнутри', async () => {
      const school = await running(ANNA);
      const { goalId: projectId } = await goalOfAnna();
      const direct = CompleteProjectUcDef.command({ projectId });
      expectErr(await askByApp(direct), ProjectErrors.INSIDE_OPEN.code);

      expectOk(await school.finish(ANNA, 'advanced'));

      const { goals, lessons } = await studyInPolis();
      // Урок не пройден — остановлены, а не выполнены
      expect(goals.map(([, state]) => state)).toEqual(['stopped', 'stopped']);
      expect(lessons).toEqual([]);
      expect(await begun()).toEqual([]);
    });

    test('внешнюю остановили в polis: проект остановлен с ней, уход школы доведён сразу', async () => {
      const school = await running(ANNA);
      const { goalId, innerId } = await goalOfAnna();
      await closeLesson();
      expectOk(await stop(goalId));
      const stopped = [
        ['анна — учёба', 'stopped'],
        ['анна — учёба › Введение', 'stopped'],
      ];
      expect((await studyInPolis()).goals).toEqual(stopped);
      expectErr(await stop(innerId), ProjectErrors.CLOSED.code);

      expectOk(await school.drop(ANNA));

      expect(await begun()).toEqual([]);
      expect(await studyInPolis()).toEqual({ goals: stopped, lessons: [] });
    });

    test('проект начат приложением; повтор — `GOAL_WRONG_STATE` «в работе», у цели студента хода нет', async () => {
      await running(ANNA);
      const { goalId, innerId } = await goalOfAnna();
      const start = (projectId: string) =>
        askByApp(StartGoalUcDef.command({ projectId }));
      const { GOAL_WRONG_STATE, NOT_NESTED } = ProjectErrors;

      const again = expectErr(await start(innerId), GOAL_WRONG_STATE.code);

      expect(again.payload).toEqual({ step: 'started' });
      expectErr(await start(goalId), NOT_NESTED.code);
      const [goal] = await goalsOf();
      expect(goal?.inside.map(({ step }) => step)).toEqual(['started']);
      expect(goal).not.toHaveProperty('step');
    });

    test('`addGoal` в закрытую внешнюю — закрыта; тот же id — занят и тогда', async () => {
      const school = await running(ANNA);
      const { goalId, innerId } = await goalOfAnna();
      const { ID_TAKEN, CLOSED } = ProjectErrors;
      expectErr(await add(goalId, innerId, 'Другое имя'), ID_TAKEN.code);
      expectOk(await school.drop(ANNA));

      const fresh = testUuid('ещё цель');
      expectErr(await add(goalId, fresh, 'Лендинг'), CLOSED.code);
      expectErr(await add(goalId, innerId, 'Другое имя'), ID_TAKEN.code);
    });
  });

  describe('конец урока', () => {
    /** Анна на последнем шаге единственного урока. */
    const onLastStep = async () => {
      await teach(STEP, SECOND_STEP);
      const school = new School();
      await school.create();
      expectOk(await school.enroll(ANNA));
      expectOk(await school.launch());
      expectOk(await school.startSession(ANNA));
      await world.bus.delivered();
      const written: string[] = [];
      polis.fail(({ uc }) => {
        if (!/^(get|list)/.test(uc)) written.push(uc);
        return false;
      });
      expectOk(await school.completeStep(ANNA, STEP));
      return { school, written };
    };
    const DONE = {
      goals: [
        ['анна — учёба', 'open'],
        ['анна — учёба › Введение', 'completed'],
      ],
      lessons: [],
    };

    test('шаг внутри урока polis не пишет, последний — закрывает урок и проект, а цель студента — исход', async () => {
      const { school, written } = await onLastStep();
      expect(written).toEqual([]);

      expectOk(await school.completeStep(ANNA, SECOND_STEP));

      expect(written).toEqual([
        'closeAppTask',
        'completeProject',
        'openAppTask',
      ]);
      expect(await studyInPolis()).toEqual(DONE);

      expectOk(await school.finish(ANNA, 'advanced'));

      const [goal] = (await studyInPolis()).goals;
      expect(goal).toEqual(['анна — учёба', 'completed']);
      expect(await finishSteps()).toEqual(NOTHING);
    });

    test('сверка: записанное живой записью не трогает, закрытое мимо школы открывает снова', async () => {
      await onLastStep();
      const { lessons } = await studyInPolis();
      expect(lessons).toHaveLength(1);
      expect(expectOk(await runJob(SyncStudyLessonsJobDef))).toEqual(NOTHING);

      await closeLesson();
      expect((await studyInPolis()).lessons).toEqual([]);

      const synced = expectOk(await runJob(SyncStudyLessonsJobDef));

      expect(synced).toEqual({ processed: 1, failed: 0 });
      expect((await studyInPolis()).lessons).toEqual(lessons);
    });

    for (const lost of [false, true]) {
      for (const call of [4, 5]) {
        test(`обрыв на обращении ${call} (${lost ? 'ответ потерян' : 'не дошло'}): доводит разбор, шаг засчитан один раз`, async () => {
          const { school } = await onLastStep();
          polis.restore();
          polis.break({ call, lost });

          const res = await school.completeStep(ANNA, SECOND_STEP);
          expectErr(res, StudentErrors.POLIS_SILENT.code);
          polis.restore();
          expect(await begun()).toEqual(['completeStep']);
          now += WAIT;
          expect(await finishSteps()).toEqual({ processed: 1, failed: 0 });

          expect(await studyInPolis()).toEqual(DONE);
          expect(await begun()).toEqual([]);
          const [anna] = await records();
          expect(anna?.steps).toHaveLength(2);
        });
      }
    }
  });

  test('весь путь: каждое действие записано в polis сразу, разбору делать нечего', async () => {
    const before = await oldFiles();
    const told = listen();

    await live();

    await expectPassed();
    expect(told).toEqual(TOLD);
    expect(await oldFiles()).toEqual(before);
  });

  for (const lost of [false, true]) {
    const what = lost
      ? 'polis записал, а ответ потерян'
      : 'polis не получил обращения';
    // Последний проход обрыва не встречает и этим держит счёт: станет обращений
    // больше `MOST_CALLS` — покраснеет.
    for (let call = 1; call <= MOST_CALLS + 1; call++) {
      test(`обрыв на обращении ${call} каждого действия (${what}): то же участие, события по разу`, async () => {
        const told = listen();

        const reached = await live({ call, lost });

        expect(reached.length > 0).toBe(call <= MOST_CALLS);
        await expectPassed();
        expect(told).toEqual(TOLD);
      });
    }
  }

  test('пока запись студента «начата», поток не запустить и не завершить', async () => {
    const school = new School();
    await school.create();
    now += DAY;
    // Поток и полис прочитаны, вход выполнен, а ответ о нём потерян
    await world.bus.delivered();
    polis.break({ call: 3, lost: true });
    expectErr(await school.enroll(ANNA), StudentErrors.POLIS_SILENT.code);
    polis.restore();

    expectErr(await school.launch(), StreamErrors.STUDENTS_BEGUN.code);
    now += WAIT;
    await finishSteps();
    expectOk(await school.launch());

    now += DAY;
    // Запись, поток и полис прочитаны, уход до polis не дошёл
    await world.bus.delivered();
    polis.break({ call: 4, lost: false });
    expectErr(await school.drop(ANNA), StudentErrors.POLIS_SILENT.code);
    polis.restore();

    expectErr(await school.complete(), StreamErrors.STUDENTS_BEGUN.code);
    now += WAIT;
    await finishSteps();
    await world.bus.delivered();
    expectErr(await school.complete(), StreamErrors.REVIEWS_OPEN.code);
    now += REVIEWS * DAY;
    expectOk(await school.complete());
  });

  test('polis долго отвечал до «начато»: разбор не повторяет действие, пока операция ждёт ответа', async () => {
    const school = new School();
    await school.create();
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

  /**
   * `call` — решающее обращение к polis, его ответ и задержан. Разбор стоит в
   * той же очереди учёбы, поэтому операцию не обгоняет.
   */
  test.each([
    {
      name: 'запись',
      call: 3,
      ready: async () => {},
      deed: (school: School) => school.enroll(ANNA),
      event: 'enrolled Анна',
    },
    {
      name: 'уход',
      call: 4,
      ready: async (school: School) => {
        expectOk(await school.enroll(ANNA));
      },
      deed: (school: School) => school.drop(ANNA),
      event: 'abandoned Анна',
    },
    {
      name: 'исход',
      call: 4,
      ready: async (school: School) => {
        expectOk(await school.enroll(ANNA));
        expectOk(await school.launch());
      },
      deed: (school: School) => school.finish(ANNA, 'advanced'),
      event: 'completed Анна',
    },
  ])(
    '$name: ответ polis шёл дольше срока — разбор ждёт операцию, нажавшему успех, событие одно',
    async ({ call, ready, deed, event }) => {
      const school = new School();
      await school.create();
      await ready(school);
      now += DAY;
      await world.bus.delivered();
      const told = listen();
      const held = polis.hold({ call, done: true });
      const acting = deed(school);
      await held.reached;
      now += WAIT;
      const finishing = finishSteps();
      await stalled(finishing);

      held.release();

      expectOk(await acting);
      expect(await finishing).toEqual(NOTHING);
      expect(await begun()).toEqual([]);
      await world.bus.delivered();
      expect(told).toEqual([event]);
    },
  );

  test('создание потока: ответ polis шёл дольше срока, и действие довёл разбор — нажавшему успех, событие одно', async () => {
    const school = new School();
    const told = listen();
    // Удержан последний шаг: polis действие записал, ответа ещё нет
    const held = polis.hold({ call: 4, done: true });
    const acting = school.found({});
    await held.reached;
    now += WAIT;
    expect(await finishSteps()).toEqual({ processed: 1, failed: 0 });
    const settled = await streamRecords();

    held.release();

    expectOk(await acting);
    expect(await streamRecords()).toEqual(settled);
    await world.bus.delivered();
    expect(told).toEqual(['поток created']);
  });

  test('дела ментора о потоке: «Запустить» — в день старта, «Завершить» — когда закрыто последнее дело полиса', async () => {
    const { startDue, completable } = STREAM_TASK_KINDS;
    const school = new School();
    await school.create();
    expectOk(await school.enroll(ANNA));
    const own = async () => {
      const mine = ({ kind }: { kind: string }) =>
        kind === startDue || kind === completable;
      const open = await askByApp(
        ListAppTasksUcDef.command({ app: SCHOOL_APP }),
      );
      return expectOk(open).flatMap(({ app, text, people }) =>
        app && mine(app) ? [[text, people?.[0]?.person.personId]] : [],
      );
    };
    const sync = async () => expectOk(await runJob(SyncStreamTasksJobDef));
    await sync();
    expect(await own()).toEqual([]);

    now += 30 * DAY;
    await sync();
    expect(await own()).toEqual([['Запустить поток', MENTOR]]);

    expectOk(await school.launch());
    expect(await own()).toEqual([]);

    expectOk(await school.finish(ANNA, 'advanced'));
    await world.bus.delivered();
    now += DAY;
    await sync();
    expect(await own()).toEqual([]);
    expectErr(await school.complete(), StreamErrors.REVIEWS_OPEN.code);

    now += REVIEWS * DAY;
    expectOk(await settleReviews());
    // Ленту вестей polis этот мир не читает — открывает сверка
    await sync();
    expect(await own()).toEqual([['Завершить поток', MENTOR]]);

    expectOk(await school.complete());
    expect(await own()).toEqual([]);
  });

  /** Удержано закрытие набора или проекта. */
  test.each([
    {
      name: 'запуск',
      ready: async (school: School) => {
        await school.create();
        expectOk(await school.enroll(ANNA));
      },
      call: 5,
      deed: (school: School) => school.launch(MODERATOR),
      event: 'поток launched',
    },
    {
      name: 'завершение',
      ready: async (school: School) => {
        await school.create();
        expectOk(await school.enroll(ANNA));
        expectOk(await school.launch());
        expectOk(await school.finish(ANNA, 'advanced'));
        await world.bus.delivered();
        now += REVIEWS * DAY;
      },
      // До него — задачи полиса и два закрытых отзыва
      call: 8,
      deed: (school: School) => school.complete(MODERATOR),
      event: 'поток completed',
    },
  ])(
    '$name потока: ответ polis шёл дольше срока — разбор ждёт операцию, нажавшему успех, событие одно',
    async ({ call, ready, deed, event }) => {
      const school = new School();
      await ready(school);
      now += DAY;
      await world.bus.delivered();
      const told = listen();
      const held = polis.hold({ call, done: true });
      const acting = deed(school);
      await held.reached;
      now += WAIT;
      const finishing = finishSteps();
      await stalled(finishing);

      held.release();

      expectOk(await acting);
      expect(await finishing).toEqual(NOTHING);
      expect(await begun()).toEqual([]);
      await world.bus.delivered();
      expect(told).toEqual([event]);
    },
  );

  /**
   * «Ответ задерживается… не выйдет — напишем»: обещание держит событие
   * `actionCancelled` с нажавшим и причиной. Адресат уведомления — его `by`, а
   * доставку в чат проверяет `action-cancelled.e2e.test.ts` бота.
   */
  describe('polis замолчал, а повтору отказал — нажавшему говорят, что не вышло', () => {
    /** Перемена в самом polis, мимо школы. */
    const inPolisBy = <M extends AnyModuleDef, D extends M['useCases'][number]>(
      module: M,
      command: Command<D>,
    ) =>
      world.app.apiApp.dispatch(
        module,
        command,
        new UserCaller({ uuid: MENTOR }),
        testTrace(),
      );
    /** Дело внутри полиса потока: пока оно открыто, поток не завершить. */
    const openGoal = async (school: School) => {
      const { polisId } = new DerivedPolisIds(PARENT, school.id);
      const goal = { polisId, name: 'Итоги', result: 'Итоги подведены' };
      expectOk(
        await inPolisBy(
          ProjectsModuleDef,
          CreateProjectUcDef.command({ ...goal, managerId: MENTOR }),
        ),
      );
    };
    const cancelled = (): unknown[] => {
      const told: unknown[] = [];
      for (const def of [
        StreamEvents.actionCancelled,
        StudentEvents.actionCancelled,
      ]) {
        world.bus.subscribe(def, async ({ payload }) => {
          told.push(payload);
        });
      }
      return told;
    };
    const retry = async () => {
      now += WAIT;
      await finishSteps();
      await world.bus.delivered();
    };

    test('завершение потока: пишут модератору, который нажал, а не ментору', async () => {
      const school = new School();
      await school.create();
      expectOk(await school.launch());
      await world.bus.delivered();
      const told = cancelled();
      polis.fail(({ uc }) => uc === CompleteProjectUcDef.name);
      expectErr(
        await school.complete(MODERATOR),
        StreamErrors.POLIS_SILENT.code,
      );
      polis.restore();
      await openGoal(school);
      expect(told).toEqual([]);

      await retry();

      expect(told).toEqual([
        {
          streamId: school.id,
          streamTitle: 'Летний поток',
          by: MODERATOR,
          action: 'complete',
          reason: ProjectErrors.INSIDE_OPEN.label,
        },
      ]);
      expect(await begun()).toEqual([]);
    });

    test('запись студента: пишут студенту', async () => {
      const school = new School();
      await school.create();
      await world.bus.delivered();
      const told = cancelled();
      polis.fail(({ uc }) => uc === JoinPolisUcDef.name);
      expectErr(await school.enroll(ANNA), StudentErrors.POLIS_SILENT.code);
      polis.restore();
      const { polisId } = new DerivedPolisIds(PARENT, school.id);
      expectOk(
        await inPolisBy(
          PolisModuleDef,
          CloseEnrollmentUcDef.command({ polisId }),
        ),
      );

      await retry();

      expect(told).toEqual([
        expect.objectContaining({
          streamTitle: 'Летний поток',
          by: ANNA,
          action: 'enroll',
          reason: PolisErrors.ENROLLMENT_CLOSED.label,
        }),
      ]);
      expect(await begun()).toEqual([]);
    });

    test('отказ, которого школа не знает: ждёт разбора, отказал и ему — пишут студенту', async () => {
      const school = new School();
      await school.create();
      await world.bus.delivered();
      const told = cancelled();
      polis.refuse(({ uc }) => uc === JoinPolisUcDef.name, 'POLIS_NEW_RULE');
      expectErr(await school.enroll(ANNA), StudentErrors.POLIS_SILENT.code);
      expect(await begun()).toEqual(['enroll']);
      expect(told).toEqual([]);

      await retry();

      expect(told).toMatchObject([
        { by: ANNA, action: 'enroll', reason: 'Сейчас это сделать нельзя' },
      ]);
      expect(await begun()).toEqual([]);
    });

    test('отказ, которого школа не знает, повтору не повторился — действие доведено', async () => {
      const school = new School();
      await school.create();
      await world.bus.delivered();
      const told = cancelled();
      polis.refuse(
        ({ uc }) => uc === CloseEnrollmentUcDef.name,
        'POLIS_NEW_RULE',
      );
      expectErr(await school.launch(), StreamErrors.POLIS_SILENT.code);
      polis.restore();

      await retry();

      expect(await streamRecords()).toMatchObject([
        { launchedAt: expect.any(Number) },
      ]);
      expect(await begun()).toEqual([]);
      expect(told).toEqual([]);
    });

    test('polis отказал и самому нажатию, а срок разбора уже прошёл: отказ — нажавшему, уведомления нет', async () => {
      const school = new School();
      await school.create();
      expectOk(await school.launch());
      await openGoal(school);
      await world.bus.delivered();
      const told = cancelled();
      // Поток, список дел, его полис и вход модератора; пятое — закрытие проекта
      const held = polis.hold({ call: 5, done: true });
      const completing = school.complete(MODERATOR);
      await held.reached;
      now += WAIT;
      const finishing = finishSteps();
      await stalled(finishing);
      held.release();

      expectErr(await completing, ProjectErrors.INSIDE_OPEN.code);
      expect(await finishing).toEqual(NOTHING);
      await world.bus.delivered();
      expect(told).toEqual([]);
      expect(await begun()).toEqual([]);
    });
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

    test('падает на Анне больше часа — в журнале одна ошибка, доведена — больше ни одной', async () => {
      const said = () =>
        errors.mock.calls
          .map((args) => args.map(String).join(' '))
          .filter((line) => line.includes('Начатое действие не доводится'));
      const school = new School();
      await school.create();
      now += DAY;
      await beginAll([() => school.enroll(ANNA), () => school.enroll(BORIS)]);
      polis.fail(({ uc, by }) => uc === JoinPolisUcDef.name && by === ANNA);

      await sweeps(3);
      expect(said()).toEqual([]);
      now += HOUR;
      await sweeps(3);

      expect(said()).toHaveLength(1);
      expect(said()[0]).toContain('запись в поток «Летний поток» висит 1 ч');
      expect(said()[0]).not.toContain('Анна');
      expect(said()[0]).not.toContain(ANNA);
      polis.restore();
      now += HOUR;
      await sweeps(2);
      expect(await begunBy()).toEqual([]);
      expect(said()).toHaveLength(1);
    });

    test('участники одного потока не читаются — запись другого доведена', async () => {
      const [broken, other] = [new School(), new School()];
      await broken.create();
      await other.create(undefined, 'Осенний поток');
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

  describe('polis замолчал сразу после исхода или ухода — окно отзывов не потеряно', () => {
    /** Чем действие дописывает учёбу. */
    const STUDY: readonly string[] = [
      CloseAppTaskUcDef.name,
      CompleteProjectUcDef.name,
      StopProjectUcDef.name,
    ];
    /**
     * polis выполнил `last`, дописал учёбу и замолчал: школе записать исход уже
     * хватает.
     */
    const silentAfter = (last: string): void => {
      let isSilent = false;
      polis.fail(({ uc }) => {
        const wasSilent = isSilent && !STUDY.includes(uc);
        isSilent ||= uc === last;
        return wasSilent;
      });
    };
    const openMissed = async () => {
      const job = OpenMissedWindowsJobDef;
      const res = expectOk(
        await world.app.apiApp.runJob(
          PeerReviewModuleDef,
          job,
          Trace.forJob(job),
        ),
      );
      await world.bus.delivered();
      return res;
    };
    const windows = async (school: School) => {
      const found = await Promise.all(
        [ANNA, BORIS].flatMap((userId) =>
          (['completed', 'left'] as const).map((kind) =>
            world.reviewCampaignRepo.findByFate(school.id, userId, kind),
          ),
        ),
      );
      return found.flatMap((it) =>
        it ? [[NAMES.get(it.subjectId), it.view().payload.subjectOutcome]] : [],
      );
    };
    const studying = async () => {
      const school = new School();
      await school.create();
      now += DAY;
      expectOk(await school.enroll(ANNA));
      expectOk(await school.enroll(BORIS));
      expectOk(await school.launch());
      await world.bus.delivered();
      now += DAY;
      return school;
    };

    test('исход записан, реакция окна не прошла — polis ожил, задание открыло окно', async () => {
      const school = await studying();
      silentAfter(SetOutcomeUcDef.name);
      expectOk(await school.finish(ANNA, 'advanced'));
      await world.bus.delivered();
      expect(await windows(school)).toEqual([]);

      // Молчит и в прогон — тот кончается без сбоя, окно за следующим
      polis.break({ call: 1, lost: false });
      expect(await openMissed()).toEqual(NOTHING);
      polis.restore();
      now += DAY;
      expect(await openMissed()).toEqual({ processed: 1, failed: 0 });

      expect(await windows(school)).toEqual([['Анна', 'completed_passed']]);
      expect(await openMissed()).toEqual(NOTHING);
    });

    test('ушёл, а окно не открылось — открывает задание; вернувшемуся — нет', async () => {
      const school = await studying();
      silentAfter(LeaveParticipationUcDef.name);
      expectOk(await school.drop(ANNA));
      await world.bus.delivered();
      silentAfter(LeaveParticipationUcDef.name);
      expectOk(await school.drop(BORIS));
      await world.bus.delivered();
      polis.restore();
      now += DAY;
      expectOk(await school.reinstate(BORIS));
      await world.bus.delivered();
      expect(await windows(school)).toEqual([]);

      expect(await openMissed()).toEqual({ processed: 1, failed: 0 });

      expect(await windows(school)).toEqual([['Анна', 'never_started']]);
    });

    test('прошло 3 дня — окна уже не будет, и polis об этом не спрошен', async () => {
      const school = await studying();
      silentAfter(SetOutcomeUcDef.name);
      expectOk(await school.finish(ANNA, 'advanced'));
      await world.bus.delivered();
      polis.restore();
      now += REVIEWS * DAY;

      expect(await openMissed()).toEqual(NOTHING);

      expect(polis.calls).toBe(0);
      expect(await windows(school)).toEqual([]);
    });

    test('исход поправили через два месяца — окна за давнюю учёбу нет', async () => {
      const school = await studying();
      silentAfter(SetOutcomeUcDef.name);
      expectOk(await school.finish(ANNA, 'unfinished'));
      await world.bus.delivered();
      polis.restore();
      now += 60 * DAY;
      expect(await openMissed()).toEqual(NOTHING);

      expectOk(await school.finish(ANNA, 'advanced'));
      await world.bus.delivered();

      expect(await openMissed()).toEqual(NOTHING);
      expect(await windows(school)).toEqual([]);
    });

    test('исход поправили в те же 3 дня — пропущенное окно открыто с новым исходом', async () => {
      const school = await studying();
      silentAfter(SetOutcomeUcDef.name);
      expectOk(await school.finish(ANNA, 'unfinished'));
      await world.bus.delivered();
      polis.restore();
      now += DAY;
      expectOk(await school.finish(ANNA, 'advanced'));
      await world.bus.delivered();
      expect(await windows(school)).toEqual([]);

      expect(await openMissed()).toEqual({ processed: 1, failed: 0 });

      expect(await windows(school)).toEqual([['Анна', 'completed_passed']]);
    });

    test('ночью истёкшие дела сверка называет как есть — polis перемены не видит; в девять закрывает', async () => {
      const school = await studying();
      expectOk(await school.finish(ANNA, 'advanced'));
      await world.bus.delivered();
      const reviewTasks = async () =>
        expectOk(
          await world.app.apiApp.dispatch(
            ProjectsModuleDef,
            ListAppTasksUcDef.command({ app: SCHOOL_APP }),
            new SystemCaller({ kind: 'job', module: 'test', name: 'read' }),
            testTrace(),
          ),
        ).filter(({ app }) => app?.kind.startsWith('peer-review.'));
      const opened = await reviewTasks();
      expect(opened).toHaveLength(2);

      // Открыты в 15:00 по школе: через срок и 11 часов — два часа ночи
      now += REVIEWS * DAY + 11 * HOUR;
      expectOk(await settleReviews());
      expect(await reviewTasks()).toEqual(opened);

      now += 7 * HOUR;
      expectOk(await settleReviews());
      expect(await reviewTasks()).toEqual([]);
    });

    test('окна открыты вовремя — прогон ничего не открывает, polis спрошен о каждом потоке один раз', async () => {
      const school = await studying();
      expectOk(await school.finish(ANNA, 'advanced'));
      expectOk(await school.finish(BORIS, 'unfinished'));
      await world.bus.delivered();
      expect(await windows(school)).toHaveLength(2);
      polis.restore();

      expect(await openMissed()).toEqual(NOTHING);

      expect(polis.calls).toBe(1);
      expect(await windows(school)).toHaveLength(2);
    });
  });

  /**
   * Обе стороны перебирают порядок целиком: одна операция ждёт polis на каждом
   * своём обращении — до него и после, — а вторая проходит в это время вся.
   */
  describe('перемена потока и действие рядом — в любом порядке', () => {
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

    /** Срок отзывов вышел: завершение проходит, а не упирается в них. */
    const completable =
      (prepare: (school: School) => Promise<unknown>) =>
      async (school: School) => {
        await prepare(school);
        await world.bus.delivered();
        now += REVIEWS * DAY;
      };

    /**
     * Гонка: что было, две операции и сколько раз каждая зовёт polis.
     */
    type Race = {
      readonly name: string;
      prepare(school: School): Promise<unknown>;
      /** В самый день гонки: занятие дня не живёт. */
      ready?(school: School): Promise<Answer>;
      deed(school: School): Promise<Answer>;
      readonly deedCalls: number;
      change(school: School): Promise<Answer>;
      readonly changeCalls: number;
    };
    const RACES: readonly Race[] = [
      {
        name: 'два запуска',
        prepare: enrolling,
        deed: (school) => school.launch(MODERATOR),
        deedCalls: 11,
        change: (school) => school.launch(),
        changeCalls: 10,
      },
      {
        name: 'запись и запуск',
        prepare: enrolling,
        deed: (school) => school.enroll(ANNA),
        deedCalls: 3,
        change: (school) => school.launch(),
        changeCalls: 10,
      },
      {
        name: 'новая запись и запуск',
        prepare: leftBefore,
        deed: (school) => school.enroll(ANNA),
        deedCalls: 5,
        change: (school) => school.launch(),
        changeCalls: 10,
      },
      {
        name: 'заявка и завершение',
        prepare: completable(async (school) => {
          await enrolling(school);
          await running(school);
        }),
        deed: (school) => school.enroll(ANNA),
        deedCalls: 1,
        change: (school) => school.complete(),
        changeCalls: 7,
      },
      {
        name: 'возврат и завершение',
        prepare: completable(leftAfter),
        deed: (school) => school.reinstate(ANNA),
        deedCalls: 9,
        change: (school) => school.complete(),
        changeCalls: 9,
      },
      {
        name: 'приём и обновление',
        prepare: async (school) => {
          await requested(school);
          await teach(NEW_STEP);
        },
        deed: (school) => school.approve(ANNA),
        deedCalls: 7,
        change: (school) => school.syncContent(),
        changeCalls: 2,
      },
      {
        name: 'возврат и обновление',
        prepare: async (school) => {
          await leftAfter(school);
          await teach(NEW_STEP);
        },
        deed: (school) => school.reinstate(ANNA),
        deedCalls: 9,
        change: (school) => school.syncContent(),
        changeCalls: 2,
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
        deedCalls: 2,
        change: (school) => school.syncContent(),
        changeCalls: 2,
      },
      {
        // Урок у Анны последний, обновление добавляет в него шаг
        name: 'конец урока и обновление',
        prepare: async (school) => {
          await enrolling(school);
          expectOk(await school.enroll(ANNA));
          await running(school);
          await teach(STEP, NEW_STEP);
        },
        ready: (school) => school.startSession(ANNA),
        deed: (school) => school.completeStep(ANNA, STEP),
        deedCalls: 5,
        change: (school) => school.syncContent(),
        changeCalls: 2,
      },
      {
        name: 'просьба вернуться и завершение',
        prepare: completable(leftAfter),
        deed: (school) => school.requestReturn(ANNA),
        deedCalls: 3,
        change: (school) => school.complete(),
        changeCalls: 9,
      },
    ];

    /** Чего не бывает ни при каком порядке. */
    const broken = async (): Promise<string[]> => {
      const [stream] = await streamRecords();
      if (stream === undefined) return ['потока нет'];
      const isOver = stream.completedAt !== undefined;
      const isRunning = stream.launchedAt !== undefined && !isOver;
      const steps = JSON.stringify(stream.contentSnapshot);
      const all = await records();
      if (isOver && all.some((it) => it.returnRequest)) {
        return ['просьба вернуться в завершённом'];
      }
      const living = all.filter(
        (it) =>
          it.request !== 'declined' &&
          it.completedAt === undefined &&
          it.stays.at(-1)?.goneAt === undefined,
      );
      return living.flatMap((it) => {
        if (isOver) return 'живая запись в завершённом';
        if (!isRunning || it.request) return [];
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
      const second = isReached ? passing(school) : Promise.resolve();
      await stalled(second);
      held.release();
      await Promise.all([first, second]);
      polis.release();
      return isReached;
    };

    for (const race of RACES) {
      for (const isDeedHeld of [true, false]) {
        const calls = isDeedHeld ? race.deedCalls : race.changeCalls;
        const who = isDeedHeld ? 'действие' : 'перемену потока';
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
    expect(answers).toEqual([
      [StudentErrors.STUDYING_THIS_STREAM.code, 'ok'],
      [StudentErrors.REQUEST_PENDING.code, 'ok'],
    ]);
    expect((await records()).map((it) => NAMES.get(it.userId))).toEqual([
      'Анна',
      'Борис',
    ]);
  });

  test('polis лежит до нажатия: ничего не начато, попытка кодового слова не потрачена', async () => {
    const school = new School();
    await school.create('слово');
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

  test('записи в нескольких потоках: потоки читаются одним обращением к polis', async () => {
    const [summer, autumn] = [new School(), new School()];
    await summer.create();
    await autumn.create(undefined, 'Осенний поток');
    now += DAY;
    expectOk(await summer.enroll(ANNA));
    expectOk(await autumn.enroll(ANNA));
    await world.bus.delivered();
    const asked: string[] = [];
    polis.fail(({ uc }) => {
      asked.push(uc);
      return false;
    });

    const own = expectOk(await summer.own(ANNA));

    const titles = own.map(({ stream }) => stream?.title).toSorted();
    expect(titles).toEqual(['Летний поток', 'Осенний поток']);
    expect(asked.filter((it) => it === ListPolisesUcDef.name)).toHaveLength(1);
  });

  test('два ментора запускают сразу: поток запущен один раз', async () => {
    const school = new School();
    await school.create();
    now += DAY;
    expectOk(await school.enroll(ANNA));
    const told = listen();

    const answers = await Promise.all([
      school.launch(),
      school.launch(MODERATOR),
    ]);
    await world.bus.delivered();

    // Выиграть вправе любой из двух
    const outcomes: string[] = answers.map((it) =>
      it.ok ? 'ok' : it.error.code,
    );
    expect(outcomes.toSorted()).toEqual(
      ['ok', StreamErrors.NOT_ENROLLING.code].toSorted(),
    );
    expect(told).toEqual(['поток launched']);
    expect(await begun()).toEqual([]);
    expect(await streamRecords()).toMatchObject([{ launchedAt: now }]);
    expect(await records()).toMatchObject([{ activeSince: now }]);
  });

  test('создать дважды с одним названием: поток, полис и номер — одни', async () => {
    const school = new School();

    const answers = await Promise.all([school.tryCreate(), school.found({})]);
    expectErr(await school.found({}), StreamErrors.TITLE_TAKEN.code);

    expect(answers.filter((it) => it.ok)).toHaveLength(1);
    expect(await begun()).toEqual([]);
    expect((await streamRecords()).map((it) => it.number)).toEqual([10]);
    expect(await polisNames()).toEqual([NAME]);
  });

  test('пока создание ждёт polis, так назвали другой поток: название занято, номер не потрачен', async () => {
    const school = new School();
    await school.create(undefined, 'Осенний поток');
    await world.bus.delivered();
    const held = polis.hold({ call: 1, done: true });
    const creating = school.found({});
    await held.reached;
    expectOk(await school.rename('Летний поток'));
    held.release();

    expectErr(await creating, StreamErrors.TITLE_TAKEN.code);
    expect(await polisNames()).toEqual([NAME]);
    await school.create(undefined, 'Осенний поток');
    expect(await streamRecords()).toMatchObject([
      { title: 'Летний поток', number: 10 },
      { title: 'Осенний поток', number: 11 },
    ]);
  });

  test('создание «начато»: название занято, потока ещё не видно', async () => {
    const school = new School();
    // Организаторы и полис потока прочитаны, основание выполнено, ответа нет
    polis.break({ call: 3, lost: true });
    expectErr(await school.found({}), StreamErrors.POLIS_SILENT.code);
    polis.restore();

    expectErr(await school.found({}), StreamErrors.TITLE_TAKEN.code);
    expect(expectOk(await school.streams())).toEqual([]);

    now += WAIT;
    await finishSteps();
    expect(expectOk(await school.streams())).toHaveLength(1);
    expect(await polisNames()).toEqual([NAME]);
  });

  test('polis лежит до нажатия: поток не начат, номер не потрачен', async () => {
    const school = new School();

    polis.break({ call: 1, lost: false });
    const res = await school.found({});
    polis.restore();

    expectErr(res, CoreErrors.SERVICE_UNAVAILABLE.code);
    expect(await streamRecords()).toEqual([]);
    await school.create();
    expect(await streamRecords()).toMatchObject([{ number: 10 }]);

    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    for (const change of [school.launch, school.complete]) {
      await world.bus.delivered();
      polis.break({ call: 2, lost: false });
      expect(await change()).toEqual({ ok: false, error: silent });
      polis.restore();
      expect(await begun()).toEqual([]);
      expectOk(await change());
    }
  });

  test('ментор школы — не организатор её полиса: поток не начат, номер не потрачен', async () => {
    const school = new School();

    const res = await school.found({ by: OUTSIDER });

    expectErr(res, StreamErrors.NOT_ORGANIZER.code);
    expect(await streamRecords()).toEqual([]);
    expect(await polisNames()).toEqual([]);
    await school.create();
    expect(await streamRecords()).toMatchObject([{ number: 10 }]);
  });

  test('новый поток: набор открыт, ведёт ментор', async () => {
    await new School().create();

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
