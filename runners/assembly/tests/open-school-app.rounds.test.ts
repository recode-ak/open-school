import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import { mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { RoundOpening } from '@o-scl/be-peer-review';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { OpenSchoolAppDef } from '@o-scl/domain';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  CloseReturnedRoundsJobDef,
  ExpiryHours,
  type FateKey,
  ListPersonReviewsUcDef,
  ListStreamReviewsUcDef,
  PeerReviewModuleDef,
  REVIEW_ROUND_TASK_KINDS,
  RemindLastDayJobDef,
  RoundMarkEvents,
  RoundTerm,
  TellMissedRoundsJobDef,
  TellNightRoundsJobDef,
} from '@o-scl/domain/peer-review/contract';
import {
  CancelProjectUcDef,
  CreateProjectUcDef,
  ListAppTasksUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
  TaskNoticeEvents,
} from '@o-scl/domain/projects/contract';
import {
  CloseRoundUcDef,
  FinishAnswerUcDef,
  GetRoundUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  RoundErrors,
  RoundNoticeEvents,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  CompleteStudentUcDef,
  REVIEW_ROUND_TASKS,
  StreamModuleDef,
  type StudyEnding,
} from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import {
  type AnyJobDef,
  type AnyModuleDef,
  type Command,
  type EventOf,
  GuestCaller,
  ok,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { InProcEventBus, MemoryFeed, Trace } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  SettlingBus,
  TempDir,
  testAppContext,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company, polisEvents } from 'open-polis/connect';
import {
  FileReplayStore,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '../src';
import { OLD_ROUND_FILES, ROUNDS_MOVED_FILE } from '../src/data-layout';
import { PolisFeed, TASK_SYNCS } from '../src/polis-feed';
import { ReviewRoundIds } from '../src/review-round-ids';
import { SilentLogger } from '../src/testing/silent-logger';
import { OplogFiles } from './oplog-files';
import { PolisService } from './polis-service';

// Круг отзывов насквозь: школа открывает его в polis, ментор и студент отвечают,
// последнее «Готово» закрывает — и о каждом, о ком сказали, школа говорит один
// раз. С сервисом polis весть приходит лентой, без него её шлёт сборка. К судьбе
// студента круг ещё не подключён: открывает его тест.

// Ленту школа опрашивает раз в секунды; под нагрузкой гейта — ещё дольше
setDefaultTimeout(20_000);

const T0 = Date.UTC(2026, 5, 1, 10);
const STREAM = testUuid('stream');
const STEP = testUuid('step');
const [MENTOR, LEARNER, MATE] = ['ментор', 'студент', 'соученик'].map((who) =>
  testUuid(`person:${who}`),
) as [string, string, string];
const LEARNER_ROW = testUuid('row:студент');
const NAMES = { [MENTOR]: 'Мария', [LEARNER]: 'Лев', [MATE]: 'Пётр' };
const POLIS_IDS = new DerivedPolisIds(TEST_SCHOOL.polis.id, STREAM);

const KEY: FateKey = {
  ...{ scopeId: STREAM, subjectId: LEARNER, fateKind: 'completed' },
};
const IDS = new ReviewRoundIds(KEY);
const { roundId: ROUND } = IDS;
const [BY_MENTOR, BY_STUDENT] = [IDS.askedId('mentor'), IDS.askedId('student')];
const ENDING: StudyEnding = {
  ...{ kind: 'completed', outcome: 'advanced' },
  ...{ streamId: STREAM, userId: LEARNER, studentId: LEARNER_ROW },
};
/** Студент ушёл — а в потоке школы он учится: уже вернулся. */
const LEAVING: StudyEnding = {
  ...{ kind: 'abandoned', who: 'self' },
  ...{ streamId: STREAM, userId: LEARNER, studentId: LEARNER_ROW },
};
const { roundId: LEFT_ROUND } = new ReviewRoundIds({
  ...KEY,
  fateKind: 'left',
});
/** Время по часам школы. */
const local = (text: string) => Date.parse(`${text}+05:00`);
const TERM = new RoundTerm(new ExpiryHours(LocalZone.of('Asia/Almaty')));
/** Докуда школа дочитала вести polis. */
const BOOKMARK = 'feed/polis.json';
/** Слово-метка: по нему ищем ответ там, где его быть не должно. */
const WORD = 'словометка';

const BY_APP = new SystemCaller({
  ...{ kind: 'useCase', module: 'test', name: 'test' },
});
const as = (uuid: string) => new UserCaller(openSchoolSubject({ uuid }));

type Told = EventOf<typeof RoundMarkEvents.told>['payload'];
type Missed = EventOf<typeof RoundMarkEvents.missed>['payload'];
type LastDay = EventOf<typeof RoundMarkEvents.lastDay>['payload'];
type Notice = EventOf<typeof RoundNoticeEvents.closed>['payload'];

const CLOSED: Notice = {
  ...{ app: SCHOOL_APP, roundId: ROUND, polisId: POLIS_IDS.polisId },
};

const student = (uuid: string, userId: string) => ({
  ...{ uuid, userId, streamId: STREAM, enrolledAt: T0 },
  currentStepId: STEP,
  steps: [{ stepId: STEP, status: 'issued', issuedAt: T0 }],
  ...{ createdAt: T0, updatedAt: T0, version: 0 },
});

const STREAM_ROW = {
  ...{ uuid: STREAM, schoolId: TEST_SCHOOL.id, title: 'Поток' },
  ...{ description: 'Поток', startDate: T0, launchedAt: T0 },
  moduleId: testUuid('module'),
  contentSnapshot: [
    {
      ...{ projectId: testUuid('project'), projectTitle: 'Введение' },
      lessons: [
        {
          ...{ lessonId: testUuid('lesson'), lessonTitle: 'Урок 1' },
          stepIds: [STEP],
        },
      ],
    },
  ],
  ...{ createdAt: T0, updatedAt: T0, version: 0 },
};
const STUDENT_ROWS = [
  student(LEARNER_ROW, LEARNER),
  student(testUuid('row:соученик'), MATE),
];

/**
 * Записи школы: поток и двое в нём. Мир без сервиса хранит их целиком, а с
 * сервисом — школьную половину: этап и участие знает polis.
 */
const FILES = {
  'users/users.json': Object.entries(NAMES).map(([uuid, name], i) => ({
    ...{ uuid, name, telegramId: i + 1, createdAt: T0 },
  })),
  'streams/streams.json': [
    { ...STREAM_ROW, mentorId: MENTOR, status: 'active' },
  ],
  'streams/students.json': STUDENT_ROWS.map((row) => ({
    ...{ ...row, status: 'active' },
  })),
  'streams/stream-records.json': [STREAM_ROW],
  'streams/student-records.json': STUDENT_ROWS.map((row) => ({
    ...{ ...row, stays: [] },
  })),
};

const until = async <T>(read: () => Promise<T | undefined>): Promise<T> => {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const found = await read();
    if (found !== undefined) return found;
    await Bun.sleep(20);
  }
  throw new Error('не дождались');
};

/** Часы школы и polis одни: тест их переводит. */
class TestClock {
  at = local('2026-06-01T15:00');
  readonly read = () => this.at;
}

/** Школа и её polis: сервис с лентой вестей или память приложения. */
class World {
  readonly told: Told[] = [];
  readonly missed: Missed[] = [];
  readonly lastDay: LastDay[] = [];
  readonly notices: string[] = [];

  private constructor(
    readonly dir: string,
    readonly app: OpenSchoolApp,
    readonly clock: TestClock,
    private readonly bus: SettlingBus,
    readonly logger: SilentLogger,
    readonly live?: {
      readonly polis: PolisService;
      readonly feed: MemoryFeed;
    },
  ) {
    bus.subscribe(RoundMarkEvents.told, async ({ payload }) => {
      this.told.push(payload);
    });
    bus.subscribe(RoundMarkEvents.missed, async ({ payload }) => {
      this.missed.push(payload);
    });
    bus.subscribe(RoundMarkEvents.lastDay, async ({ payload }) => {
      this.lastDay.push(payload);
    });
    bus.subscribe(TaskNoticeEvents.opened, async ({ payload }) => {
      this.notices.push(`opened ${payload.kind} ${payload.personId}`);
    });
    bus.subscribe(TaskNoticeEvents.settled, async ({ payload }) => {
      this.notices.push(`settled ${payload.kind} ${payload.outcome}`);
    });
    bus.subscribe(RoundNoticeEvents.closed, async ({ payload }) => {
      this.notices.push(`closed ${payload.roundId}`);
    });
  }

  /** `isStarted: false` — вести читает сам тест, `PolisFeed.catchUp`. */
  static async open(
    dir: string,
    hasService: boolean,
    { isStarted = true } = {},
  ): Promise<World> {
    const clock = new TestClock();
    const live = hasService
      ? {
          polis: new PolisService(World.companies(), clock.read),
          feed: new MemoryFeed({
            ...{ clock: clock.read, alive: [polisEvents.name] },
          }),
        }
      : undefined;
    const logger = new SilentLogger();
    const bus = new SettlingBus(new InProcEventBus(logger));
    const app = new OpenSchoolApp(
      {
        ...{ mode: 'test', dbDir: dir },
        users: usersSource(dir, undefined),
        openPolis: live?.polis.source ?? polisSource(undefined),
        ...(live && { feed: live.feed }),
        communityGroup: { id: 1, url: 'https://t.me/comm' },
        studentGroup: { id: 2, inviteUrl: 'https://t.me/stud' },
        // Как у бота: ответы команд для отсева повторов лежат на диске
        replay: await FileReplayStore.open({
          ...{ dir: join(dir, 'replay'), clock: clock.read },
        }),
      },
      {
        ...{ logger, eventBus: bus, jobStartDelayMs: 60_000 },
        clock: clock.read,
        school: {
          ...{ mentors: [MENTOR], organizers: [], polis: TEST_SCHOOL.polis },
        },
      },
    );
    const world = new World(dir, app, clock, bus, logger, live);
    if (!isStarted) return world;
    app.start();
    if (live) {
      await until(async () =>
        (await Bun.file(join(dir, BOOKMARK)).exists()) ? true : undefined,
      );
    }
    return world;
  }

  /** Те же полисы, что мир без сервиса собирает по файлам. */
  private static companies() {
    const leader = { personId: MENTOR, name: 'Мария' };
    const { polis } = TEST_SCHOOL;
    return [
      company({
        ...{ polisId: polis.id, name: 'U7 School', ownerApp: SCHOOL_APP },
        leader,
      }),
      company({
        ...{ polisId: POLIS_IDS.polisId, name: 'Поток', kind: 'project' },
        ...{ parentId: polis.id, ownerApp: SCHOOL_APP, leader },
      }),
    ];
  }

  get polis(): PolisService {
    if (!this.live) throw new Error('polis в памяти');
    return this.live.polis;
  }

  /** Состав потока — готовый: кого спрашивать, решают тесты `RoundOpening`. */
  openRound(ending = ENDING) {
    const status = ending.kind === 'abandoned' ? 'abandoned' : 'advanced';
    return new RoundOpening({
      members: async () =>
        ok({
          mentorId: MENTOR,
          students: [
            {
              ...{ studentId: LEARNER_ROW, userId: LEARNER },
              ...{ status, neverStarted: false, inProgress: false },
            },
            {
              ...{ studentId: testUuid('row:соученик'), userId: MATE },
              ...{ status: 'active', neverStarted: false, inProgress: true },
            },
          ],
        }),
      openRound: (input) =>
        this.app.apiApp.dispatch(
          QuestionnairesModuleDef,
          OpenRoundUcDef.command(input),
          BY_APP,
          testTrace(),
        ),
      polisOf: (streamId) =>
        new DerivedPolisIds(TEST_SCHOOL.polis.id, streamId).polisId,
      roundIdsOf: (key) => new ReviewRoundIds(key),
      term: TERM,
    }).open(ending, this.clock.at);
  }

  async say(by: string, part: string, about: string): Promise<void> {
    expectOk(
      await this.ask(
        QuestionnairesModuleDef,
        SaveAnswerUcDef.command({
          askedId: by === MENTOR ? BY_MENTOR : BY_STUDENT,
          ...{ part, personId: about, question: 'text' },
          said: { words: `${WORD} о ${part}` },
        }),
        by,
      ),
    );
  }

  /** «Готово»; закрыт ли этим круг. `heard: false` — весть сервиса ещё в пути. */
  async finish(by: string, { heard = true } = {}): Promise<boolean> {
    const { roundClosed } = expectOk(
      await this.ask(
        QuestionnairesModuleDef,
        FinishAnswerUcDef.command({
          askedId: by === MENTOR ? BY_MENTOR : BY_STUDENT,
        }),
        by,
      ),
    );
    // Весть живого polis: в тесте его модули на шину не выходят
    if (roundClosed && heard && this.live) await this.hear();
    return roundClosed;
  }

  /** Приложение закрывает круг само; закрыт ли этим вызовом. */
  async close(roundId = ROUND): Promise<boolean> {
    const command = CloseRoundUcDef.command({ roundId, reason: 'Не нужен' });
    const { apiApp } = this.app;
    return expectOk(
      await apiApp.dispatch(
        ...([QuestionnairesModuleDef, command, BY_APP, testTrace()] as const),
      ),
    ).closed;
  }

  /** Ментор сказал о студенте, студент — о менторе и соученике; оба закончили. */
  async answerAll(how?: { readonly heard: boolean }): Promise<void> {
    await this.say(MENTOR, 'student', LEARNER);
    await this.finish(MENTOR);
    await this.say(LEARNER, 'mentor', MENTOR);
    await this.say(LEARNER, 'classmates', MATE);
    await this.finish(LEARNER, how);
  }

  /** Весть «круг закрыт», каждый раз — новым событием. */
  async hear(): Promise<void> {
    const envelope = this.envelope();
    if (!this.live) return this.bus.publish(envelope);
    const read = await this.bookmark();
    await this.live.feed.put(polisEvents.name, envelope);
    // Место сдвигается, когда весть разобрана
    await until(async () =>
      (await this.bookmark()) === read ? undefined : true,
    );
  }

  /** Место в ленте; рядом с ним файл держит ход разбора — он меняется раньше. */
  private async bookmark(): Promise<number | undefined> {
    const text = await readFile(join(this.dir, BOOKMARK), 'utf8');
    return JSON.parse(text).cursor?.seq;
  }

  /** Часы переведены за срок: polis закрывает круг и шлёт весть. */
  async expire(at: number): Promise<void> {
    this.clock.at = at;
    if (!this.live) return;
    await this.live.polis.closeDue();
    await this.hear();
  }

  /** Прогон задания отзывов; сколько кругов оно изменило. */
  async run(job: AnyJobDef, module: AnyModuleDef = PeerReviewModuleDef) {
    const { apiApp } = this.app;
    const res = await apiApp.runJob(module, job, Trace.forJob(job));
    await this.settled();
    return expectOk(res).processed;
  }

  /** Весть пришла, а разбор не ждём. */
  hearLater(): void {
    this.bus.publish(this.envelope());
  }

  /** Чтение вестей по зову теста: без пауз, на которые настоящее уходит минута. */
  feed(): PolisFeed {
    if (!this.live) throw new Error('polis в памяти');
    return new PolisFeed(this.app.apiApp, {
      ...{ app: SCHOOL_APP, feed: this.live.feed, dbDir: this.dir },
      context: {
        ...testAppContext().app,
        ...{ bus: this.bus, logger: this.logger, clock: this.clock.read },
      },
    });
  }

  /** Полис отдал весть шине; школа её ещё не читала. */
  async send(): Promise<void> {
    await this.live?.feed.put(polisEvents.name, this.envelope());
  }

  private envelope() {
    return {
      ...RoundNoticeEvents.closed.make(CLOSED),
      ...{ eventId: crypto.randomUUID(), occurredAt: this.clock.at },
      aggregateId: ROUND,
      ...testTrace().toEnvelope(),
    };
  }

  /** Реакции на всё, что уже на шине школы, кончились. */
  settled(): Promise<void> {
    return this.bus.delivered();
  }

  /** Открытые задачи круга: чья и какого вида. */
  async tasks(roundId = ROUND): Promise<string[]> {
    const tasks = expectOk(
      await this.app.apiApp.dispatch(
        ProjectsModuleDef,
        ListAppTasksUcDef.command({ app: SCHOOL_APP }),
        new GuestCaller(),
        testTrace(),
      ),
    );
    return tasks
      .filter(({ app }) => app?.refs?.roundId === roundId)
      .map(({ app, people }) =>
        [app?.kind, ...(people ?? []).map((it) => it.person.personId)].join(
          ' ',
        ),
      )
      .toSorted();
  }

  ask<M extends AnyModuleDef, D extends M['useCases'][number]>(
    module: M,
    command: Command<D>,
    by: string,
  ) {
    return this.app.apiApp.dispatch(module, command, as(by), testTrace());
  }

  round() {
    return this.ask(
      QuestionnairesModuleDef,
      GetRoundUcDef.command({ roundId: ROUND }),
      MENTOR,
    );
  }

  async stop(): Promise<void> {
    await this.app.stop();
    await this.bus.delivered();
    await this.live?.polis.stop();
  }
}

/** Весть о круге другого приложения: издатель снова на связи, школе она ни о чём. */
const OTHER_NOTICE = {
  ...RoundNoticeEvents.closed.make({
    ...{ app: 'другое', roundId: testUuid('чужой круг') },
    polisId: testUuid('чужой полис'),
  }),
  ...{ eventId: crypto.randomUUID(), occurredAt: T0 },
  aggregateId: testUuid('чужой круг'),
  ...testTrace().toEnvelope(),
};

const BOTH_TASKS = [
  `peer-review.ended ${MENTOR}`,
  `peer-review.ended ${LEARNER}`,
].toSorted();

const told = (
  recipientId: string,
  personId: string,
  relation: Told['authors'][number]['relation'],
): Told => ({
  ...{ roundId: ROUND, recipientId, authors: [{ personId, relation }] },
  ...{ streamId: STREAM, subjectId: LEARNER },
  subjectOutcome: 'completed_passed',
});
const ABOUT_ALL = [
  told(LEARNER, MENTOR, 'mentor'),
  told(MENTOR, LEARNER, 'student'),
  told(MATE, LEARNER, 'classmate'),
];

let tmp: TempDir;
let world: World;

const put = async (file: string, text: string) => {
  await mkdir(join(tmp.path, file, '..'), { recursive: true });
  await Bun.write(join(tmp.path, file), text);
};

const prepare = (
  hasService: boolean,
  how?: { readonly isStarted: boolean },
) => {
  beforeEach(async () => {
    tmp = TempDir.create('open-school-app-rounds-');
    for (const [file, rows] of Object.entries(FILES)) {
      await put(file, JSON.stringify(rows));
    }
    world = await World.open(tmp.path, hasService, how);
  });
  afterEach(async () => {
    await world.stop();
    tmp.dispose();
  });
};

// Своему списку поток верит на слово: словарь отзывов он взять не может
test('поток ждёт задач кругов тех же видов, что ставит круг', () => {
  expect(REVIEW_ROUND_TASKS.toSorted()).toEqual(
    Object.values(REVIEW_ROUND_TASK_KINDS).toSorted(),
  );
});

describe.each([
  ['с сервисом polis', true],
  ['без сервиса', false],
] as const)('OpenSchoolApp: круг отзывов, %s', (_, hasService) => {
  prepare(hasService);

  test('оба ответили и закончили: событие — на каждого, о ком сказали, задач не осталось', async () => {
    expect(expectOk(await world.openRound())).toBe('opened');
    expect(await world.tasks()).toEqual(BOTH_TASKS);

    await world.answerAll();
    await world.settled();

    expect(world.told).toEqual(ABOUT_ALL);
    expect(await world.tasks()).toEqual([]);
  });

  test('чтения агента: пока круг открыт, отзывов нет; закрылся — видит и посторонний', async () => {
    const read = async () => {
      const [aboutMentor, ofStream] = await Promise.all([
        world.ask(
          PeerReviewModuleDef,
          ListPersonReviewsUcDef.command({ userId: MENTOR }),
          MATE,
        ),
        world.ask(
          PeerReviewModuleDef,
          ListStreamReviewsUcDef.command({ streamId: STREAM }),
          MATE,
        ),
      ]);
      return [expectOk(aboutMentor), expectOk(ofStream)] as const;
    };
    expectOk(await world.openRound());
    await world.say(MENTOR, 'student', LEARNER);
    await world.finish(MENTOR);
    for (const { total } of await read()) expect(total).toBe(0);

    await world.say(LEARNER, 'mentor', MENTOR);
    await world.say(LEARNER, 'classmates', MATE);
    await world.finish(LEARNER);
    const [aboutMentor, ofStream] = await read();

    expect(aboutMentor).toMatchObject({ total: 1, skipped: 0 });
    expect(aboutMentor.reviews).toMatchObject([
      {
        ...{ streamId: STREAM, streamTitle: 'Поток', as: 'mentor' },
        ...{ authorId: LEARNER, personId: MENTOR, text: `${WORD} о mentor` },
      },
    ]);
    expect(ofStream.reviews.map(({ as, personId }) => [as, personId])).toEqual(
      expect.arrayContaining([
        ['student', LEARNER],
        ['mentor', MENTOR],
        ['classmate', MATE],
      ]),
    );
    expect(ofStream.total).toBe(3);
  });

  test('закончил один — событий нет, даже если весть пришла раньше срока', async () => {
    expectOk(await world.openRound());
    await world.say(MENTOR, 'student', LEARNER);
    expect(await world.finish(MENTOR)).toBe(false);
    await world.hear();
    await world.settled();
    expect(world.told).toEqual([]);

    // Ранняя весть ничего не отметила: настоящая доходит
    expect(await world.finish(LEARNER)).toBe(true);
    await world.settled();
    expect(world.told).toEqual([told(LEARNER, MENTOR, 'mentor')]);
  });

  test('последний закончил молча — событие только о том, о ком сказали', async () => {
    expectOk(await world.openRound());
    await world.say(LEARNER, 'classmates', MATE);
    await world.finish(LEARNER);
    await world.finish(MENTOR);
    await world.settled();

    expect(world.told).toEqual([told(MATE, LEARNER, 'classmate')]);
  });

  test('две вести разом и ещё одна потом — события одни', async () => {
    expectOk(await world.openRound());
    await world.answerAll({ heard: false });
    world.hearLater();
    world.hearLater();
    await world.settled();
    await world.hear();
    await world.settled();

    expect(world.told).toEqual(ABOUT_ALL);
  });

  test('весть и сверка разом — события одни', async () => {
    expectOk(await world.openRound());
    await world.answerAll({ heard: false });
    world.hearLater();
    await world.run(TellMissedRoundsJobDef);

    expect(world.told).toEqual(ABOUT_ALL);
  });

  test('открыли дважды — круг и задачи одни', async () => {
    expectOk(await world.openRound());
    expect(expectOk(await world.openRound())).toBe('exists');
    expect(await world.tasks()).toEqual(BOTH_TASKS);
  });

  test('срок — три дня; выпал на ночь — девять утра', async () => {
    world.clock.at = local('2026-06-01T22:30');
    expectOk(await world.openRound());

    const { expiresAt } = expectOk(await world.round());
    expect(expiresAt).toBe(local('2026-06-05T09:00'));
  });

  test('круг закрылся ночью — о нём скажут в девять, один раз', async () => {
    expectOk(await world.openRound());
    world.clock.at = local('2026-06-01T23:30');
    await world.answerAll();
    await world.settled();
    expect(await world.run(TellNightRoundsJobDef)).toBe(0);
    expect(world.told).toEqual([]);

    world.clock.at = local('2026-06-02T09:00');
    expect(await world.run(TellNightRoundsJobDef)).toBe(1);
    expect(world.told).toEqual(ABOUT_ALL);

    expect(await world.run(TellNightRoundsJobDef)).toBe(0);
    await world.hear();
    await world.settled();
    expect(world.told).toEqual(ABOUT_ALL);
  });

  test('последний день — одно напоминание тому, кто начал и не отправил; закончившему — ничего', async () => {
    expectOk(await world.openRound());
    await world.say(LEARNER, 'mentor', MENTOR);
    await world.finish(MENTOR);
    world.clock.at = local('2026-06-03T14:59');
    expect(await world.run(RemindLastDayJobDef)).toBe(0);

    world.clock.at = local('2026-06-03T15:00');
    expect(await world.run(RemindLastDayJobDef)).toBe(1);
    expect(await world.run(RemindLastDayJobDef)).toBe(0);

    expect(world.lastDay).toEqual([
      {
        ...{ roundId: ROUND, askedId: BY_STUDENT, personId: LEARNER },
        ...{ progress: 'not_sent', expiresAt: local('2026-06-04T15:00') },
        ...{ streamId: STREAM, subjectId: LEARNER },
      },
    ]);
  });

  test('срок вышел: задач нет, о человеке сказано по тому, что успели', async () => {
    expectOk(await world.openRound());
    await world.say(MENTOR, 'student', LEARNER);
    await world.finish(MENTOR);

    await world.expire(local('2026-06-04T15:00'));
    const { closed } = expectOk(await world.round());
    expect(await world.tasks()).toEqual([]);
    await world.settled();

    expect(world.told).toEqual([told(LEARNER, MENTOR, 'mentor')]);
    // Кто не нажал «Готово», узнаёт об этом один раз
    expect(world.missed).toEqual([
      {
        ...{ roundId: ROUND, askedId: BY_STUDENT, personId: LEARNER },
        closedAt: local('2026-06-04T15:00'),
        ...{ streamId: STREAM, subjectId: LEARNER },
      },
    ]);
    expect(closed).toEqual({ by: 'expired', at: local('2026-06-04T15:00') });
  });

  test('полная сверка задач школы задачи круга не трогает', async () => {
    expectOk(await world.openRound());

    for (const [module, job] of TASK_SYNCS) await world.run(job, module);

    expect(await world.tasks()).toEqual(BOTH_TASKS);
  });

  test('полис потока закрыт — круга не будет', async () => {
    const { projectId, parentId, polisId } = POLIS_IDS;
    expectOk(
      await world.ask(
        ProjectsModuleDef,
        CreateProjectUcDef.command({
          ...{ projectId, polisId: parentId, ownPolisId: polisId },
          ...{ name: 'Поток', result: 'Поток учится' },
        }),
        MENTOR,
      ),
    );
    expectOk(
      await world.ask(
        ProjectsModuleDef,
        CancelProjectUcDef.command({ projectId, reason: 'Поток не нужен' }),
        MENTOR,
      ),
    );

    expect(expectOk(await world.openRound())).toBe('closed');
    expectErr(await world.round(), RoundErrors.NOT_FOUND.code);
  });

  test('слов ответа у школы нет: ни в файлах, ни в журнале, ни в журнале операций', async () => {
    expectOk(await world.openRound());
    await world.answerAll();
    await world.settled();
    const { answers } = expectOk(await world.round());
    expect(JSON.stringify(answers)).toContain(WORD);

    const names = await readdir(tmp.path, { recursive: true });
    const files = await Promise.all(
      names.map(async (name) => {
        const text = await readFile(join(tmp.path, name), 'utf8').catch(
          () => '',
        );
        return [name, text] as const;
      }),
    );
    const withWord = files
      .filter(([, text]) => text.includes(WORD))
      .map(([name]) => name);

    expect(withWord).toEqual([]);
    expect(JSON.stringify(world.logger.records)).not.toContain(WORD);
    // Журнал операций не пуст: разбор круга в нём есть
    const operations = await new OplogFiles(tmp.path).records();
    expect(operations.map(({ op }) => op)).toContain('tellRound');
  });
});

describe('OpenSchoolApp: круг отзывов, обрыв связи с polis', () => {
  prepare(true);

  test('ответ об открытии потерян — повтор: круг и задачи одни', async () => {
    world.polis.lose(({ uc }) => uc === OpenRoundUcDef.name);
    expectErr(await world.openRound(), 'SERVICE_UNAVAILABLE');
    world.polis.restore();

    expect(expectOk(await world.openRound())).toBe('exists');
    expect(await world.tasks()).toEqual(BOTH_TASKS);
  });
});

describe('OpenSchoolApp: весть о конце круга пропала', () => {
  let feed: PolisFeed;

  prepare(true, { isStarted: false });
  beforeEach(async () => {
    feed = world.feed();
    // Первая сверка — о запуске; дальше поводы только свои
    await feed.catchUp();
    expectOk(await world.openRound());
  });
  const catchUp = async () => {
    await feed.catchUp();
    await world.settled();
  };

  test('polis ответил на весть позже срока — о круге скажет сверка, один раз', async () => {
    await world.answerAll({ heard: false });
    await world.send();
    const { reached, release } = world.polis.hold({ call: 1, done: true });
    const caught = catchUp();
    await reached;
    // Ответа ждут 5 секунд, потом 10 к polis не ходят: повторы попадают туда
    world.clock.at += 5000;
    await caught;
    release();
    expect(world.told).toEqual([]);

    world.clock.at += 11_000;
    await catchUp();
    expect(world.told).toEqual(ABOUT_ALL);

    await catchUp();
    expect(world.told).toEqual(ABOUT_ALL);
  }, 15_000);

  test('шина лежала, когда круг закрылся, — вернулась, и о нём сказано; весть потом молчит', async () => {
    world.live?.feed.silence(polisEvents.name);
    await world.answerAll({ heard: false });
    await catchUp();
    expect(world.told).toEqual([]);

    await world.live?.feed.put(polisEvents.name, OTHER_NOTICE);
    await catchUp();
    expect(world.told).toEqual(ABOUT_ALL);

    await world.send();
    await catchUp();
    expect(world.told).toEqual(ABOUT_ALL);
  });

  test('школа стояла сутки — говорит при запуске; весть потом молчит', async () => {
    await world.answerAll({ heard: false });
    world.clock.at = local('2026-06-02T15:00');
    feed = world.feed();
    await catchUp();
    expect(world.told).toEqual(ABOUT_ALL);

    await world.send();
    await catchUp();
    expect(world.told).toEqual(ABOUT_ALL);
  });

  test('polis закрыл круг задним числом — говорит следующий прогон, один раз', async () => {
    await world.say(MENTOR, 'student', LEARNER);
    await world.finish(MENTOR);
    // Срок вышел в 15:00, прогон в 18:00 о круге ещё не знал
    world.clock.at = local('2026-06-04T18:30');
    await world.polis.closeDue();
    const { closed } = expectOk(await world.round());
    expect(closed?.at).toBe(local('2026-06-04T15:00'));

    expect(await world.run(TellMissedRoundsJobDef)).toBe(1);
    expect(await world.run(TellMissedRoundsJobDef)).toBe(0);
    expect(world.told).toEqual([told(LEARNER, MENTOR, 'mentor')]);
  });
});

describe('OpenSchoolApp: круг ушедшего, который вернулся', () => {
  prepare(true);

  test('polis молчал — после ответа задание закрывает круг, задач нет ни у кого', async () => {
    expect(expectOk(await world.openRound(LEAVING))).toBe('opened');
    expect(await world.tasks(LEFT_ROUND)).toHaveLength(2);
    world.polis.fail(() => true);
    expect(await world.run(CloseReturnedRoundsJobDef)).toBe(0);
    world.polis.restore();
    expect(await world.tasks(LEFT_ROUND)).toHaveLength(2);

    expect(await world.run(CloseReturnedRoundsJobDef)).toBe(1);

    expect(await world.tasks(LEFT_ROUND)).toEqual([]);
    expect(await world.run(CloseReturnedRoundsJobDef)).toBe(0);
    // Ушёл снова — второго окна нет
    expect(expectOk(await world.openRound(LEAVING))).toBe('exists');
    expect(await world.tasks(LEFT_ROUND)).toEqual([]);
  });
});

describe('OpenSchoolApp: круг отзывов в мире без сервиса', () => {
  prepare(false);

  test('срок вышел — вести о двух задачах и одна о круге', async () => {
    expectOk(await world.openRound());
    await world.expire(local('2026-06-04T15:00'));
    // Вести уходят с первым обращением к анкетам после срока
    await world.round();
    await world.round();
    await world.settled();

    expect(world.notices.slice(2).toSorted()).toEqual([
      `closed ${ROUND}`,
      'settled peer-review.ended expired',
      'settled peer-review.ended expired',
    ]);
  });

  test('круг закрылся до срока — в срок второй вести нет', async () => {
    expectOk(await world.openRound());
    await world.answerAll();
    await world.settled();
    const before = world.notices.length;

    await world.expire(local('2026-06-04T15:00'));
    await world.round();
    await world.settled();

    expect(world.notices).toHaveLength(before);
  });

  test('вести polis о задачах и круге шлёт сборка, о круге — одну', async () => {
    expectOk(await world.openRound());
    await world.settled();
    expect(world.notices.toSorted()).toEqual(
      BOTH_TASKS.map((task) => `opened ${task}`),
    );

    await world.finish(MENTOR);
    await world.settled();
    expect(world.notices.slice(2)).toEqual(['settled peer-review.ended done']);

    await world.finish(LEARNER);
    // «Готово» ещё раз: polis отвечает то же, а вести второй нет
    await world.finish(LEARNER);
    await world.settled();
    expect(world.notices.slice(3).toSorted()).toEqual([
      `closed ${ROUND}`,
      'settled peer-review.ended done',
    ]);
  });

  test('круг закрыло приложение — задачи кончились, весть о круге одна', async () => {
    expectOk(await world.openRound());
    expect(await world.close()).toBe(true);
    // Повтор ничего не закрыл — и сказать не о чем
    expect(await world.close()).toBe(false);
    await world.settled();

    expect(world.notices.slice(2).toSorted()).toEqual([
      `closed ${ROUND}`,
      'settled peer-review.ended cancelled',
      'settled peer-review.ended cancelled',
    ]);
    expect(world.told).toEqual([]);
  });

  test('студент закончил — круг открыт в polis, прежнего окна нет', async () => {
    expectOk(
      await world.ask(
        StreamModuleDef,
        CompleteStudentUcDef.command({
          ...{ streamId: STREAM, studentId: LEARNER_ROW, outcome: 'advanced' },
        }),
        MENTOR,
      ),
    );
    await world.settled();

    expect(expectOk(await world.round())).toMatchObject({ roundId: ROUND });
    expect(await world.tasks()).toEqual(BOTH_TASKS);
    expect(await readdir(tmp.path)).not.toContain('peer-review');
  });
});

describe('OpenSchoolApp: круги отзывов в production', () => {
  prepare(true, { isStarted: false });

  /** Прогон сверки в production над тем же polis; часы там — системные. */
  const tellMissed = async () => {
    const logger = new SilentLogger();
    const app = new OpenSchoolApp(
      {
        ...{ mode: 'production', dbDir: tmp.path },
        users: usersSource(tmp.path, 'http://127.0.0.1:9'),
        openPolis: world.polis.source,
        communityGroup: { id: 1, url: 'https://t.me/comm' },
        studentGroup: { id: 2, inviteUrl: 'https://t.me/stud' },
      },
      { logger },
    );
    const said: string[] = [];
    for (const event of Object.values(RoundMarkEvents)) {
      app.eventBus.subscribe(event, async () => {
        said.push(event.name);
      });
    }
    const job = TellMissedRoundsJobDef;
    const res = await app.apiApp
      .runJob(PeerReviewModuleDef, job, Trace.forJob(job))
      .catch((error: unknown) => error);
    await app.stop();
    return { res, said, logger };
  };
  const MARKS = 'peer-review/round-marks.json';

  test('отметки о переносе нет — сверка со сбоем, о круге ни слова; появилась — круг сверен', async () => {
    world.clock.at = Date.now();
    expectOk(await world.openRound());
    await world.answerAll({ heard: false });

    const without = await tellMissed();
    expect(without.res).toMatchObject({ ok: false });
    expect(without.said).toEqual([]);
    expect(await Bun.file(join(tmp.path, MARKS)).exists()).toBeFalse();
    // Сбой виден в журнале — с путём к отметке, которой нет
    expect(Bun.inspect(without.logger.records, { depth: 9 })).toContain(
      ROUNDS_MOVED_FILE,
    );

    await put(
      ROUNDS_MOVED_FILE,
      JSON.stringify({
        ...{ at: world.clock.at - 1, polisUrl: 'http://127.0.0.1:9' },
        numbers: { rounds: 0, reviews: 0, questionnaires: 0, answers: 0 },
      }),
    );
    const after = await tellMissed();
    expect(after.res).toMatchObject({ ok: true, value: { failed: 0 } });
    // Ночью о круге скажут утром, поэтому смотрим отметку, а не сообщения
    expect(await readFile(join(tmp.path, MARKS), 'utf8')).toContain(ROUND);
  });
});

describe('OpenSchoolApp: прежние файлы отзывов и анкет', () => {
  prepare(false);

  // Отступы не те, что пишет школа: перезапись видна и без новых строк
  const old = (rows: readonly object[]) => JSON.stringify(rows, null, 7);
  const WINDOW = testUuid('прежнее окно');
  const OLD_TEXT = 'Прежний отзыв: объяснял терпеливо и с примерами.';
  const OLD_FILES = {
    // Окно той же судьбы и ещё открыто: прежняя школа дописывала бы в него
    [OLD_ROUND_FILES.windows]: old([
      {
        ...{ uuid: WINDOW, context: 'stream_fate' },
        ...{ scopeId: STREAM, subjectId: LEARNER, participants: [MATE] },
        ...{ createdAt: T0, expiresAt: T0 + 30 * 86_400_000 },
        payload: { subjectOutcome: 'completed_passed', mentorId: MENTOR },
      },
    ]),
    [OLD_ROUND_FILES.reviews]: old([
      {
        ...{ uuid: testUuid('прежний отзыв'), campaignId: WINDOW },
        ...{ scopeId: STREAM, authorId: MENTOR, recipientId: LEARNER },
        ...{ direction: 'mentor_student', text: OLD_TEXT, createdAt: T0 },
      },
    ]),
    [OLD_ROUND_FILES.questionnaires]: old([
      { uuid: testUuid('прежняя анкета'), userId: LEARNER },
    ]),
  };
  /** Текст и сам файл: запись заменяет его новым, даже тем же текстом. */
  const lying = () =>
    Promise.all(
      Object.keys(OLD_FILES).map(async (file) => {
        const path = join(tmp.path, file);
        const { ino, mtimeMs } = await stat(path);
        return { file, text: await readFile(path, 'utf8'), ino, mtimeMs };
      }),
    );

  test('школа стартует, ведёт круг, гоняет все задания и останавливается — файлы те же побайтно', async () => {
    await world.stop();
    for (const [file, text] of Object.entries(OLD_FILES)) await put(file, text);
    const before = await lying();
    world = await World.open(tmp.path, false);

    expectOk(
      await world.ask(
        StreamModuleDef,
        CompleteStudentUcDef.command({
          ...{ streamId: STREAM, studentId: LEARNER_ROW, outcome: 'advanced' },
        }),
        MENTOR,
      ),
    );
    await world.settled();
    await world.answerAll();
    await world.settled();
    expect(world.told).toHaveLength(ABOUT_ALL.length);

    const jobs = OpenSchoolAppDef.modules.flatMap((module) =>
      module.jobs.map((job) => [job, module] as const),
    );
    expect(jobs.length).toBeGreaterThan(10);
    for (const [job, module] of jobs) await world.run(job, module);

    const read = expectOk(
      await world.ask(
        PeerReviewModuleDef,
        ListPersonReviewsUcDef.command({ userId: LEARNER }),
        MATE,
      ),
    );
    expect(JSON.stringify(read)).toContain(WORD);
    expect(JSON.stringify(read)).not.toContain(OLD_TEXT);

    await world.stop();
    expect(await lying()).toEqual(before);
    expect((await readdir(join(tmp.path, 'peer-review'))).toSorted()).toEqual([
      'campaigns.json',
      'reviews.json',
      'round-marks.json',
    ]);
  });
});
