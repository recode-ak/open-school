import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from 'bun:test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GroupParticipantId } from '@o-scl/be-stream';
import type { ContentSnapshot } from '@o-scl/domain/course/contract';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import {
  AbandonUcDef,
  AnswerUcDef,
  GetQuestionnairesByUserUcDef,
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireModuleDef,
  type QuestionnairePool,
  StartQuestionnaireUcDef,
  SyncQuestionnaireTasksJobDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  AcceptGroupJoinUcDef,
  ApproveJoinRequestUcDef,
  CreateStreamUcDef,
  KeepOutsiderUcDef,
  RequestGroupJoinUcDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream/contract';
import {
  ListMyTasksUcDef,
  RemindTasksJobDef,
  TaskModuleDef,
} from '@o-scl/domain/task/contract';
import {
  GetUsersByIdsUcDef,
  UserModuleDef,
  type UserView,
} from '@o-scl/domain/user/contract';
import {
  CancelWishUcDef,
  CreateCourseWishUcDef,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import {
  GuestCaller,
  type OperationRef,
  ok,
  SystemCaller,
  type Timestamp,
  UserCaller,
} from 'dmg-core';
import {
  type OperationRecord,
  type ReplayClaim,
  type ReplayStore,
  Trace,
} from 'dmg-core/app';
import { TempDir, testTrace } from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import * as Shared from '../src';
import { ConsoleLogger } from '../src/console-logger';
import { STREAM_EXAMPLES_FILE } from '../src/data-layout';
import type { OpenSchoolApp } from '../src/open-school-app';
import type { OpenSchoolAppEnv } from '../src/open-school-app.types';
import { polisSource } from '../src/polis-source';
import { TEST_SCHOOL } from '../src/school';
import { usersSource } from '../src/users-source';
import { OplogFiles } from './oplog-files';
import { PolisService } from './polis-service';
import { SettlingApps } from './settling-apps';

/** Пользователь-субъект для вызовов UC через `dispatch`. */
const ACTOR: UserView = {
  uuid: '22222222-2222-4222-8222-222222222222',
  name: 'Тестовый актор',
  telegramId: 1,
  createdAt: Date.UTC(2026, 5, 1),
};

/** Сборки файла: уборка каталога — после их реакций (`delivered()`). */
const apps = new SettlingApps();

/** Минимальное окружение для сборки приложения (как прежний тестовый `BotConfig`). */
function makeEnv(dbDir: string): OpenSchoolAppEnv {
  return {
    mode: 'test',
    dbDir,
    users: usersSource(dbDir, undefined),
    openPolis: polisSource(undefined),
    communityGroup: { id: 1, url: 'https://t.me/test-comm' },
    studentGroup: { id: 2, inviteUrl: 'https://t.me/test-stud' },
  };
}

describe('OpenSchoolApp: окружение сборки', () => {
  let tmp: TempDir;
  let dir: string;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-');
    dir = tmp.path;
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('приложение собирается: школа и резолвер из окружения', () => {
    const bundle = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
    });

    expect(bundle.school.communityGroup.url).toBe('https://t.me/test-comm');
    expect(bundle.appResolver.mode).toBe('test');
    expect(bundle.appResolver.school.studentGroup.inviteUrl).toBe(
      'https://t.me/test-stud',
    );
  });
});

// ══ Корень сборки (D-50): поля для UI раннера, wish через ApiApp, фасады по dependsOn ══

describe('OpenSchoolApp: сборка', () => {
  let tmp: TempDir;
  let dir: string;
  let app: OpenSchoolApp;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-assembly-');
    dir = tmp.path;
    app = apps.build(makeEnv(dir), { logger: new ConsoleLogger() });
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('eventBus — шина DMG: конверт доходит до подписки по Def', async () => {
    const received: string[] = [];
    const unsubscribe = app.eventBus.subscribe(
      WishEvents.confirmed,
      async (envelope) => {
        received.push(envelope.payload.courseId);
      },
    );

    app.eventBus.publish({
      name: WishEvents.confirmed.name,
      payload: { userId: ACTOR.uuid, courseId: COURSE },
      eventId: crypto.randomUUID(),
      occurredAt: Date.now(),
      aggregateId: crypto.randomUUID(),
      cause: { kind: 'request', requestId: crypto.randomUUID() },
      correlationId: crypto.randomUUID(),
    });
    unsubscribe();

    expect(received).toEqual([COURSE]);
  });

  test('wish вызывает course через фасад по dependsOn: неизвестный курс — отказ', async () => {
    const res = await app.apiApp.dispatch(
      WishModuleDef,
      CreateCourseWishUcDef.command({ courseId: COURSE }),
      new UserCaller(ACTOR),
      testTrace(),
    );

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe('WISH_COURSE_NOT_FOUND');
  });
});

// ══ Отсев повторов команд DMG: хранилище даёт раннер (D-56) ══

describe('OpenSchoolApp: хранилище отсева повторов команд', () => {
  let tmp: TempDir;
  let dir: string;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-replay-');
    dir = tmp.path;
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('команда с requestId клиента идёт через переданное хранилище', async () => {
    const claimed: string[] = [];
    const replay: ReplayStore = {
      claim: async (key): Promise<ReplayClaim> => {
        claimed.push(key);
        return { kind: 'claimed', token: 't' };
      },
      complete: async () => {},
      release: async () => {},
    };
    const bundle = apps.build(
      { ...makeEnv(dir), replay },
      { logger: new ConsoleLogger() },
    );

    await bundle.apiApp.dispatch(
      WishModuleDef,
      CancelWishUcDef.command({ kind: 'course', courseId: COURSE }),
      new UserCaller(ACTOR),
      Trace.fromRequest({
        requestId: 'tg:1#1',
        channel: { name: 'telegram', visitorId: '1' },
      }),
    );

    expect(claimed).toHaveLength(1);
    expect(claimed[0]).toContain('tg:1#1');
  });
});

// ══ Сосуществование: legacy-события → ER DMG-модуля wish ══

const RESPONDENT = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';
const QUITTER = '6f4e2d3c-8b7a-4f9e-8a1b-b2c3d4e5f6a7';
const COURSE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const STREAM = '7a5f3e4d-9c8b-4a0f-9b2c-c3d4e5f6a7b8';
const MODULE = '770e8400-e29b-41d4-a716-446655440003';
const STEP = '33333333-3333-4333-8333-333333333333';

const pool: QuestionnairePool = {
  inviteText: 'Приглашаем пройти опрос',
  whyText: 'Это улучшит твои метрики',
  questions: [
    {
      question: 'Единственный вопрос',
      questionCode: 'q1',
      type: 'choice',
      multiple: false,
      answers: [{ answer: 'Да', answerCode: 'yes' }],
    },
  ],
};

const snapshot: ContentSnapshot = [
  {
    projectId: '11111111-1111-4111-8111-111111111111',
    projectTitle: 'Введение',
    lessons: [
      {
        lessonId: '22222222-2222-4222-8222-222222222222',
        lessonTitle: 'Урок 1',
        stepIds: [STEP],
      },
    ],
  },
];

/** Опубликованный модуль и урок — снимок для `createStream`. */
const legacyModule = {
  uuid: MODULE,
  title: 'Основы JS',
  description: 'Синтаксис языка',
  authorId: RESPONDENT,
  status: 'published',
  projects: [
    {
      uuid: snapshot[0]?.projectId,
      title: 'Введение',
      status: 'published',
      lessonIds: [snapshot[0]?.lessons[0]?.lessonId],
    },
  ],
  createdAt: Date.UTC(2026, 5, 1, 10),
};
const legacyLesson = {
  uuid: snapshot[0]?.lessons[0]?.lessonId,
  moduleId: MODULE,
  title: 'Урок 1',
  status: 'published',
  createdAt: Date.UTC(2026, 5, 1, 10),
  stepIds: [STEP],
  mentorStepIds: [],
};

/** Желание в анкетной ветке (pending) — запись wishes.json. */
const pendingWish = (uuid: string, userId: string) => ({
  uuid,
  userId,
  target: { kind: 'course', courseId: COURSE },
  status: 'pending',
  createdAt: Date.UTC(2026, 2, 1, 10),
});

/** Вызов владельца анкеты (`system`) — как `createCourseWish` в модуле `wish`. */
const FROM_WISH: OperationRef = {
  kind: 'useCase',
  module: 'wish',
  name: 'createCourseWish',
};

/** Запускает анкету курса за респондента модулем Def; возвращает её uuid. */
async function startQuestionnaire(
  bundle: OpenSchoolApp,
  respondentId: string,
): Promise<string> {
  const started = await bundle.apiApp.dispatch(
    QuestionnaireModuleDef,
    StartQuestionnaireUcDef.command({ pool, ownerInfo: { courseId: COURSE } }),
    new SystemCaller(
      FROM_WISH,
      new UserCaller({ ...ACTOR, uuid: respondentId }),
    ),
    testTrace(),
  );
  if (!started.ok) throw new Error('startQuestionnaire не выполнен');

  const list = await bundle.apiApp.dispatch(
    QuestionnaireModuleDef,
    GetQuestionnairesByUserUcDef.command({ userId: respondentId }),
    new UserCaller({ ...ACTOR, uuid: respondentId }),
    testTrace(),
  );
  if (!list.ok) throw new Error('getQuestionnairesByUser не выполнен');
  const [own] = list.value;
  if (own === undefined) throw new Error('анкета респондента не найдена');
  return own.uuid;
}

/** Опубликованный шаг: снимок берёт только published-шаги (висячий шаг пропускается). */
const legacyStep = {
  uuid: STEP,
  moduleId: MODULE,
  kind: 'text',
  description: 'Шаг 1',
  content: 'Текст шага',
  status: 'published',
  createdAt: Date.UTC(2026, 5, 1, 10),
};

/** Курс из файлов — источник снимка для `createStream`. */
async function seedCourse(dbDir: string): Promise<void> {
  await mkdir(join(dbDir, 'courses'), { recursive: true });
  await Bun.write(
    join(dbDir, 'courses', 'modules.json'),
    JSON.stringify([legacyModule]),
  );
  await Bun.write(
    join(dbDir, 'courses', 'lessons.json'),
    JSON.stringify([legacyLesson]),
  );
  await Bun.write(
    join(dbDir, 'courses', 'steps.json'),
    JSON.stringify([legacyStep]),
  );
}

const MENTOR = new UserCaller(
  openSchoolSubject({ uuid: ACTOR.uuid, school: ['MENTOR'] }),
);

/** Поток создаёт ментор (Def UC `createStream`); возвращает его uuid. */
async function createStream(bundle: OpenSchoolApp): Promise<string> {
  const created = await bundle.apiApp.dispatch(
    StreamModuleDef,
    CreateStreamUcDef.command({
      title: 'Поток JS-1',
      description: 'Основной поток курса JavaScript',
      moduleId: MODULE,
      startDate: Date.UTC(2099, 0, 1, 14),
    }),
    MENTOR,
    testTrace(),
  );
  if (!created.ok) throw new Error('createStream не выполнен');
  return created.value.streamId;
}

/** Ждёт, пока в логе операций появятся реакции wish с именами `names`. */
async function waitReactions(
  dbDir: string,
  names: readonly string[],
): Promise<string[]> {
  const deadline = Date.now() + 3000;
  let seen: string[] = [];
  while (Date.now() < deadline) {
    seen = (await new OplogFiles(dbDir).records())
      .filter((r) => r.module === 'wish' && r.kind === 'eventReaction')
      .map((r) => r.op);
    if (names.every((n) => seen.includes(n))) break;
    await new Promise((r) => setTimeout(r, 20));
  }
  return seen.sort();
}

describe('OpenSchoolApp: события потока и анкет доходят до ER DMG-модуля wish', () => {
  let tmp: TempDir;
  let dir: string;
  let bundle: OpenSchoolApp;
  const CONFIRMED = '44444444-4444-4444-8444-444444444444';
  const ABANDONED = '55555555-5555-4555-8555-555555555555';

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-dmg-');
    dir = tmp.path;
    await mkdir(join(dir, 'wish'), { recursive: true });
    await Bun.write(
      join(dir, 'wish', 'wishes.json'),
      JSON.stringify([
        pendingWish(CONFIRMED, RESPONDENT),
        pendingWish(ABANDONED, QUITTER),
      ]),
    );
    await seedCourse(dir);
    bundle = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      school: { mentors: [ACTOR.uuid] },
    });
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('createStream, answer/abandon анкеты → inviteWishers, confirmWish, abandonWish', async () => {
    await createStream(bundle);

    const completed = await startQuestionnaire(bundle, RESPONDENT);
    const answered = await bundle.apiApp.dispatch(
      QuestionnaireModuleDef,
      AnswerUcDef.command({
        questionnaireId: completed,
        questionCode: 'q1',
        answer: 'yes',
      }),
      new UserCaller({ ...ACTOR, uuid: RESPONDENT }),
      testTrace(),
    );
    expect(answered.ok).toBe(true);

    const abandoned = await startQuestionnaire(bundle, QUITTER);
    const interrupted = await bundle.apiApp.dispatch(
      QuestionnaireModuleDef,
      AbandonUcDef.command({ questionnaireId: abandoned }),
      new UserCaller({ ...ACTOR, uuid: QUITTER }),
      testTrace(),
    );
    expect(interrupted.ok).toBe(true);

    const names = ['abandonWish', 'confirmWish', 'inviteWishers'];
    expect(await waitReactions(dir, names)).toEqual(names);

    const rows = JSON.parse(
      await readFile(join(dir, 'wish', 'wishes.json'), 'utf8'),
    ) as Array<{ uuid: string; status: string }>;
    expect(rows.map((r) => [r.uuid, r.status]).sort()).toEqual([
      [CONFIRMED, 'confirmed'],
      [ABANDONED, 'abandoned'],
    ]);
  });
});

// ══ Тема потока: слот порта тем и ER createStreamTopic ══

/** Ждёт запись реакции `op` модуля stream в логе операций (не дольше 3 с). */
function waitStreamReaction(
  dbDir: string,
  op: string,
): Promise<OperationRecord | undefined> {
  return waitModuleReaction(dbDir, 'stream', op);
}

/** Ждёт запись реакции `op` модуля `module` в логе операций (не дольше 3 с). */
async function waitModuleReaction(
  dbDir: string,
  module: string,
  op: string,
): Promise<OperationRecord | undefined> {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const found = (await new OplogFiles(dbDir).records()).find(
      (r) => r.module === module && r.kind === 'eventReaction' && r.op === op,
    );
    if (found) return found;
    await new Promise((r) => setTimeout(r, 20));
  }
  return undefined;
}

describe('OpenSchoolApp: заявка в группу открывает и закрывает задачи организаторов', () => {
  // Связь stream → polis → task: команда группы пишет дело в polis под настоящей
  // очередью `tasks`, «На мне» читает его оттуда — сразу, без реакций. Двое
  // организаторов из порта школы.
  const ORGANIZER_A = '81818181-8181-4818-8818-818181818181';
  const ORGANIZER_B = '82828282-8282-4828-8828-828282828282';
  const APPLICANT = '83838383-8383-4838-8838-838383838383';
  let tmp: TempDir;
  let dir: string;
  let bundle: OpenSchoolApp;

  const organizer = (uuid: string) =>
    new UserCaller(openSchoolSubject({ uuid, school: ['ORGANIZER'] }));

  const myTasks = async (uuid: string) => {
    const res = await bundle.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({}),
      organizer(uuid),
      testTrace(),
    );
    if (!res.ok) throw new Error(`listMyTasks: ${res.error.code}`);
    return res.value;
  };

  beforeAll(() => {
    tmp = TempDir.create('open-school-app-tasks-');
    dir = tmp.path;
    bundle = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      school: { organizers: [ORGANIZER_A, ORGANIZER_B] },
    });
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('заявка → задача у обоих; А принял → у Б задач нет', async () => {
    const requested = await bundle.apiApp.dispatch(
      StreamModuleDef,
      RequestGroupJoinUcDef.command({ userId: APPLICANT }),
      new SystemCaller({ kind: 'useCase', module: 'bot', name: 'chatJoin' }),
      testTrace(),
    );
    expect(requested.ok).toBe(true);

    const a = await myTasks(ORGANIZER_A);
    expect([a.total, (await myTasks(ORGANIZER_B)).total]).toEqual([1, 1]);

    const participantId = a.task?.refs.participantId ?? '';
    const approved = await bundle.apiApp.dispatch(
      StreamModuleDef,
      ApproveJoinRequestUcDef.command({ participantId }),
      organizer(ORGANIZER_A),
      testTrace(),
    );
    expect(approved.ok).toBe(true);

    expect((await myTasks(ORGANIZER_B)).total).toBe(0);
  });
});

describe('OpenSchoolApp: начатая анкета — задача «Завершить анкету» респондента', () => {
  // Связь questionnaire → polis → task: команда анкеты пишет дело в polis под
  // настоящей очередью `tasks`, «На мне» читает его оттуда — сразу, без реакций.
  // Анкета запущена — задача у респондента; прервана — задача ушла.
  let tmp: TempDir;
  let dir: string;
  let bundle: OpenSchoolApp;

  const respondent = new UserCaller({ ...ACTOR, uuid: QUITTER });

  const myTasks = async () => {
    const res = await bundle.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({}),
      respondent,
      testTrace(),
    );
    if (!res.ok) throw new Error(`listMyTasks: ${res.error.code}`);
    return res.value;
  };

  beforeAll(() => {
    tmp = TempDir.create('open-school-app-questionnaire-tasks-');
    dir = tmp.path;
    bundle = apps.build(makeEnv(dir), { logger: new ConsoleLogger() });
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('startQuestionnaire → одна задача вида questionnaire.complete у респондента; abandon → задач нет', async () => {
    const questionnaireId = await startQuestionnaire(bundle, QUITTER);

    const opened = await myTasks();
    expect([opened.total, opened.task?.kind, opened.task?.refs]).toEqual([
      1,
      QUESTIONNAIRE_TASK_KINDS.complete,
      { questionnaireId, courseId: COURSE },
    ]);

    const abandoned = await bundle.apiApp.dispatch(
      QuestionnaireModuleDef,
      AbandonUcDef.command({ questionnaireId }),
      respondent,
      testTrace(),
    );
    expect(abandoned.ok).toBe(true);

    expect((await myTasks()).total).toBe(0);
  });
});

describe('OpenSchoolApp: участник без основания открывает и закрывает задачи организаторов', () => {
  // Та же связь по второму виду: вступление без основания открывает задачу
  // у каждого организатора, «Оставить» закрывает её у всех.
  const ORGANIZER_A = '84848484-8484-4848-8848-848484848484';
  const ORGANIZER_B = '85858585-8585-4858-8858-858585858585';
  const OUTSIDER = '86868686-8686-4868-8868-868686868686';
  let tmp: TempDir;
  let dir: string;
  let bundle: OpenSchoolApp;

  const organizer = (uuid: string) =>
    new UserCaller(openSchoolSubject({ uuid, school: ['ORGANIZER'] }));

  const myTasks = async (uuid: string) => {
    const res = await bundle.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({}),
      organizer(uuid),
      testTrace(),
    );
    if (!res.ok) throw new Error(`listMyTasks: ${res.error.code}`);
    return res.value;
  };

  beforeAll(() => {
    tmp = TempDir.create('open-school-app-outsider-tasks-');
    dir = tmp.path;
    bundle = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      school: { organizers: [ORGANIZER_A, ORGANIZER_B] },
    });
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('вступление без основания → задача у обоих; А оставил → у Б задач нет', async () => {
    const joined = await bundle.apiApp.dispatch(
      StreamModuleDef,
      AcceptGroupJoinUcDef.command({ userId: OUTSIDER }),
      new SystemCaller({ kind: 'useCase', module: 'bot', name: 'chatJoin' }),
      testTrace(),
    );
    expect(joined.ok).toBe(true);

    const a = await myTasks(ORGANIZER_A);
    expect([a.total, (await myTasks(ORGANIZER_B)).total]).toEqual([1, 1]);
    expect(a.task?.kind).toBe(STREAM_TASK_KINDS.groupOutsider);

    const participantId = a.task?.refs.participantId ?? '';
    const kept = await bundle.apiApp.dispatch(
      StreamModuleDef,
      KeepOutsiderUcDef.command({ participantId }),
      organizer(ORGANIZER_A),
      testTrace(),
    );
    expect(kept.ok).toBe(true);

    expect((await myTasks(ORGANIZER_B)).total).toBe(0);
  });
});

describe('OpenSchoolApp: сверка заводит и закрывает задачи организаторов', () => {
  // Задачи, которых команды не завели (ждали до выпуска), и задачи, которые ушли
  // мимо команд: сверка приводит задачи «На мне» к тому, что ждёт в группе.
  const DAY = 86_400_000;
  const ORGANIZER_A = '87878787-8787-4878-8878-878787878787';
  const ORGANIZER_B = '88888888-8888-4888-8888-888888888888';
  const ORGANIZER_C = '89898989-8989-4989-8989-898989898989';
  const APPLICANT = '8a8a8a8a-8a8a-48a8-88a8-8a8a8a8a8a8a';
  const OUTSIDER = '8b8b8b8b-8b8b-48b8-88b8-8b8b8b8b8b8b';
  let tmp: TempDir;
  let dir: string;
  /** Один на все сборки теста, как живой: дела лежат в нём, а не у школы. */
  let polis: PolisService;

  const organizer = (uuid: string) =>
    new UserCaller(openSchoolSubject({ uuid, school: ['ORGANIZER'] }));

  const assemble = (organizers: string[]) =>
    apps.build(
      { ...makeEnv(dir), openPolis: polis.source },
      {
        logger: new ConsoleLogger(),
        school: { organizers, polis: TEST_SCHOOL.polis },
      },
    );

  const myTasks = async (bundle: OpenSchoolApp, uuid: string, page = 0) => {
    const res = await bundle.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({ page }),
      organizer(uuid),
      testTrace(),
    );
    if (!res.ok) throw new Error(`listMyTasks: ${res.error.code}`);
    return res.value;
  };

  const sync = async (bundle: OpenSchoolApp) => {
    const res = await bundle.apiApp.runJob(
      StreamModuleDef,
      SyncOrganizerTasksJobDef,
      Trace.forJob(SyncOrganizerTasksJobDef),
    );
    if (!res.ok) throw new Error(`syncOrganizerTasks: ${res.error.code}`);
    return res.value;
  };

  /** Дела школы, какими их видит polis. */
  const inPolis = async (bundle: OpenSchoolApp) => {
    const res = await bundle.apiApp.dispatch(
      ProjectsModuleDef,
      ListAppTasksUcDef.command({ app: SCHOOL_APP }),
      new GuestCaller(),
      testTrace(),
    );
    if (!res.ok) throw new Error(`listAppTasks: ${res.error.code}`);
    return res.value;
  };

  beforeEach(async () => {
    tmp = TempDir.create('open-school-app-sync-tasks-');
    dir = tmp.path;
    const [first, ...others] = [
      ORGANIZER_A,
      ORGANIZER_B,
      ORGANIZER_C,
      APPLICANT,
      OUTSIDER,
    ].map((personId) => ({ personId, name: 'Человек' }));
    if (first === undefined) throw new Error('некому вести полис');
    polis = new PolisService(
      [
        company({
          polisId: TEST_SCHOOL.polis.id,
          name: 'U7 School',
          ownerApp: 'open-school',
          leader: first,
          members: others.map((it) => ({ ...it, voice: false })),
        }),
      ],
      Date.now,
    );
    // Каталог засеян до сборки, свой у каждого теста: заявка (подана за 3 дня)
    // и вход без основания (за 9 дней) — команды их не видели, задач нет.
    const bundle = assemble([ORGANIZER_A]);
    const at = Date.now();
    const row = (userId: string, extra: object) => ({
      uuid: GroupParticipantId.of(bundle.school.id, userId),
      userId,
      createdAt: at - 9 * DAY,
      updatedAt: at - 9 * DAY,
      version: 0,
      ...extra,
    });
    await mkdir(join(dir, 'streams'), { recursive: true });
    await writeFile(
      join(dir, 'streams', 'group-participants.json'),
      JSON.stringify([
        row(APPLICANT, {
          request: { status: 'pending', requestedAt: at - 3 * DAY },
        }),
        row(OUTSIDER, { outsider: { since: at - 9 * DAY } }),
      ]),
    );
  });

  afterEach(async () => {
    await apps.delivered();
    await polis.stop();
    tmp.dispose();
  });

  test('К-8 и состав организаторов: ждавшее до выпуска видно по давности, повтор ничего не пишет, смена состава переносит задачи', async () => {
    const first = assemble([ORGANIZER_A, ORGANIZER_B]);

    await sync(first);

    const a = await myTasks(first, ORGANIZER_A);
    expect([a.total, (await myTasks(first, ORGANIZER_B)).total]).toEqual([
      2, 2,
    ]);
    // Давняя задача первой: вход без основания (9 дней), затем заявка (3 дня)
    expect(a.task?.kind).toBe(STREAM_TASK_KINDS.groupOutsider);
    expect((await myTasks(first, ORGANIZER_A, 1)).task?.kind).toBe(
      STREAM_TASK_KINDS.groupJoinRequest,
    );
    const before = await inPolis(first);
    const taskIdB = (await myTasks(first, ORGANIZER_B)).task?.taskId;

    await sync(first);

    expect(await inPolis(first)).toEqual(before);

    const second = assemble([ORGANIZER_B, ORGANIZER_C]);
    await sync(second);

    expect((await myTasks(second, ORGANIZER_A)).total).toBe(0);
    expect((await myTasks(second, ORGANIZER_C)).total).toBe(2);
    const b = await myTasks(second, ORGANIZER_B);
    expect([b.total, b.task?.taskId]).toEqual([2, taskIdB]);
  });

  test('К-3 мимо команды: вошедший без основания вышел сам — сверка закрывает его задачу', async () => {
    await sync(assemble([ORGANIZER_B]));

    // Выход, о котором polis не узнал: запись участника — как после `noteLeft`
    // (без `outsider`), но мимо команды. Саму команду держит
    // `group-tasks.wiring.test.ts`.
    const file = join(dir, 'streams', 'group-participants.json');
    const rows = JSON.parse(await readFile(file, 'utf8')) as {
      userId: string;
      version: number;
      updatedAt: number;
      outsider?: unknown;
    }[];
    // `outsider: undefined` — поля нет в JSON.
    const left = rows.map((row) =>
      row.userId === OUTSIDER
        ? {
            ...row,
            outsider: undefined,
            version: row.version + 1,
            updatedAt: Date.now(),
          }
        : row,
    );
    await writeFile(file, JSON.stringify(left));

    const bundle = assemble([ORGANIZER_B]);
    // Событий нет — задача ещё открыта
    expect((await myTasks(bundle, ORGANIZER_B)).total).toBe(2);

    await sync(bundle);

    const b = await myTasks(bundle, ORGANIZER_B);
    expect([b.total, b.task?.kind]).toEqual([
      1,
      STREAM_TASK_KINDS.groupJoinRequest,
    ]);
  });
});

describe('OpenSchoolApp: утренняя сводка — задачи со своей цепочкой касаний в неё не входят', () => {
  // Сборка передаёт модулю задач виды владельцев со своими напоминаниями
  // (К-8): «Учёба стоит», «не занимается», «Завершить анкету». Остальные
  // давние задачи исполнителя — в сводке.
  const DAY = 86_400_000;
  const EXECUTOR = '8c8c8c8c-8c8c-48c8-88c8-8c8c8c8c8c8c';
  let tmp: TempDir;
  let dir: string;
  let at: Timestamp;

  beforeEach(() => {
    tmp = TempDir.create('open-school-app-remind-tasks-');
    dir = tmp.path;
    at = Date.now();
  });

  afterEach(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('К-8: напомнена только задача без своей цепочки', async () => {
    const bundle = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      clock: () => at,
      school: { organizers: [EXECUTOR] },
    });
    const system = new SystemCaller({
      kind: 'job',
      module: 'stream',
      name: 'syncOrganizerTasks',
    });
    for (const kind of [
      STREAM_TASK_KINDS.groupJoinRequest,
      STREAM_TASK_KINDS.studyStalled,
      STREAM_TASK_KINDS.studentIdle,
      QUESTIONNAIRE_TASK_KINDS.complete,
    ]) {
      const opened = await bundle.apiApp.dispatch(
        ProjectsModuleDef,
        OpenAppTaskUcDef.command({
          kind,
          key: 'case-1',
          text: 'Дело',
          refs: { caseId: 'case-1' },
          personIds: [EXECUTOR],
          polisId: bundle.school.polis.id,
          since: at,
        }),
        system,
        testTrace(),
      );
      expect(opened.ok).toBe(true);
    }
    await apps.delivered();
    // Полдень по школе (UTC+5) через десять дней: сводка идёт с 9 до 21
    at += 10 * DAY;
    at += 7 * 3_600_000 - (at % DAY);

    const res = await bundle.apiApp.runJob(
      TaskModuleDef,
      RemindTasksJobDef,
      Trace.forJob(RemindTasksJobDef),
    );

    expect(res.ok).toBe(true);
    const rows = JSON.parse(
      await readFile(join(dir, 'task', 'marks.json'), 'utf8'),
    ) as { kind: string; remindedAt?: number }[];
    expect(
      rows.filter((r) => r.remindedAt !== undefined).map((r) => r.kind),
    ).toEqual([STREAM_TASK_KINDS.groupJoinRequest]);
  });
});

describe('OpenSchoolApp: сверка заводит задачи «Завершить анкету» анкетам, начатым до выпуска', () => {
  // Анкеты начаты до выпуска — реакции их не видели, задач нет. Сверка анкет
  // заводит каждому респонденту задачу его анкеты; завершённая задачей не
  // становится; повтор ничего не пишет.
  const DAY = 86_400_000;
  const FIRST = '9a9a9a9a-9a9a-49a9-89a9-9a9a9a9a9a9a';
  const SECOND = '9b9b9b9b-9b9b-49b9-89b9-9b9b9b9b9b9b';
  const DONE = '9c9c9c9c-9c9c-49c9-89c9-9c9c9c9c9c9c';
  const FIRST_RESPONDENT = '9d9d9d9d-9d9d-49d9-89d9-9d9d9d9d9d9d';
  const SECOND_RESPONDENT = '9e9e9e9e-9e9e-49e9-89e9-9e9e9e9e9e9e';
  const DONE_RESPONDENT = '9f9f9f9f-9f9f-49f9-89f9-9f9f9f9f9f9f';
  let tmp: TempDir;
  let dir: string;
  let bundle: OpenSchoolApp;

  const myTasks = async (uuid: string) => {
    const res = await bundle.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({}),
      new UserCaller({ ...ACTOR, uuid }),
      testTrace(),
    );
    if (!res.ok) throw new Error(`listMyTasks: ${res.error.code}`);
    return res.value;
  };

  const sync = async () => {
    const res = await bundle.apiApp.runJob(
      QuestionnaireModuleDef,
      SyncQuestionnaireTasksJobDef,
      Trace.forJob(SyncQuestionnaireTasksJobDef),
    );
    if (!res.ok) throw new Error(`syncQuestionnaireTasks: ${res.error.code}`);
    return res.value;
  };

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-sync-questionnaire-tasks-');
    dir = tmp.path;
    const at = Date.now();
    const row = (
      uuid: string,
      respondentId: string,
      startedAt: number,
      done = false,
    ) => ({
      uuid,
      kind: 'standard',
      respondentId,
      status: done ? 'completed' : 'in_progress',
      currentQuestionCode: done ? null : 'q1',
      answers: done
        ? [{ questionCode: 'q1', answerCode: 'yes', answeredAt: startedAt }]
        : [],
      questionPool: pool,
      ownerInfo: { courseId: COURSE },
      completedAt: done ? startedAt : null,
      createdAt: startedAt,
      updatedAt: startedAt,
      version: 0,
    });
    await mkdir(join(dir, 'questionnaires'), { recursive: true });
    await writeFile(
      join(dir, 'questionnaires', 'questionnaires.json'),
      JSON.stringify([
        row(FIRST, FIRST_RESPONDENT, at - 5 * DAY),
        row(SECOND, SECOND_RESPONDENT, at - 2 * DAY),
        row(DONE, DONE_RESPONDENT, at - DAY, true),
      ]),
    );
    bundle = apps.build(makeEnv(dir), { logger: new ConsoleLogger() });
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('К-8: две анкеты в работе — по задаче у своих респондентов, у завершённой задачи нет; повтор задач не меняет', async () => {
    await sync();

    const first = await myTasks(FIRST_RESPONDENT);
    const second = await myTasks(SECOND_RESPONDENT);
    expect([first.total, first.task?.kind, first.task?.refs]).toEqual([
      1,
      QUESTIONNAIRE_TASK_KINDS.complete,
      { questionnaireId: FIRST, courseId: COURSE },
    ]);
    expect([second.total, second.task?.refs]).toEqual([
      1,
      { questionnaireId: SECOND, courseId: COURSE },
    ]);
    expect((await myTasks(DONE_RESPONDENT)).total).toBe(0);

    await sync();

    // Та же задача, а не новая вместо прежней
    expect(await myTasks(FIRST_RESPONDENT)).toEqual(first);
    expect(await myTasks(SECOND_RESPONDENT)).toEqual(second);
  });
});

describe('OpenSchoolApp: тема потока — слот порта тем', () => {
  let tmp: TempDir;
  let dir: string;

  beforeEach(async () => {
    tmp = TempDir.create('open-school-app-topic-');
    dir = tmp.path;
    await seedCourse(dir);
  });

  afterEach(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  const assemble = () =>
    apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      school: { mentors: [ACTOR.uuid] },
    });
  const streamRows = async () =>
    JSON.parse(
      await readFile(join(dir, STREAM_EXAMPLES_FILE), 'utf8'),
    ) as Array<{ topic?: { handle: string } }>;

  test('порт привязан к слоту: createStream → тема создана по названию потока, ссылка записана в поток', async () => {
    const app = assemble();
    const titles: string[] = [];
    app.streamTopics.bind({
      create: async (title) => {
        titles.push(title);
        return ok('-1001234567890:7');
      },
      rename: async () => ok(),
      remove: async () => ok(),
    });

    await createStream(app);
    await waitStreamReaction(dir, 'createStreamTopic');

    expect(titles).toEqual(['Поток JS-1']);
    const [row] = await streamRows();
    expect(row?.topic?.handle).toBe('-1001234567890:7');
  });

  test('unsubscribe ждёт начатую реакцию: тема, созданная за это время, записана в поток', async () => {
    const app = assemble();
    const creating = Promise.withResolvers<void>();
    const created = Promise.withResolvers<void>();
    app.streamTopics.bind({
      create: async () => {
        creating.resolve();
        await created.promise;
        return ok('-1001234567890:7');
      },
      rename: async () => ok(),
      remove: async () => ok(),
    });
    await createStream(app);
    await creating.promise;

    let isDone = false;
    const off = app.unsubscribe().then(() => {
      isDone = true;
    });
    await Bun.sleep(20);
    expect(isDone).toBe(false);

    created.resolve();
    await off;

    const [row] = await streamRows();
    expect(row?.topic?.handle).toBe('-1001234567890:7');
  });
});

// ══ Планировщик заданий пакета: start()/stop() (D-71) ══

/** Прогон давно в прошлом: у каждого задания — упущенный запуск (misfire). */
const LONG_AGO: Timestamp = Date.UTC(2026, 0, 1);

/** Задания модулей бота — история прогонов ведётся по их именам (D-71). */
const JOBS = [
  'announceTopicRemovals',
  'checkStudentGroup',
  'closeReturnedRounds',
  'finishPolisSteps',
  'inactivitySweep',
  'noticeLingeringRequests',
  'openMissedWindows',
  'remindCourseQuestionnaires',
  'remindIdleQuestionnaires',
  'remindLastDay',
  'removeStreamTopics',
  'requestGroupReview',
  'sendDaySummaries',
  'sendWeekSummaries',
  'sessionSweep',
  'syncCourseRounds',
  'syncOrganizerTasks',
  'syncQuestionnaireTasks',
  'syncReviewTasks',
  'syncStreamTasks',
  'syncStudentTasks',
  'syncStudyLessons',
  'tellMissedRounds',
  'tellNightRounds',
] as const;

/**
 * Задания с `runAtStart` в расписании (Def модулей): без истории прогонов
 * идут при `start()`, не дожидаясь интервала. Сверки задач — выпуск вида
 * задач заводит их задачи в первые секунды после выкатки.
 */
const RUN_AT_START_JOBS = [
  'checkStudentGroup',
  'closeReturnedRounds',
  'finishPolisSteps',
  'openMissedWindows',
  'remindCourseQuestionnaires',
  'remindLastDay',
  'sessionSweep',
  'syncCourseRounds',
  'syncOrganizerTasks',
  'syncQuestionnaireTasks',
  'syncReviewTasks',
  'syncStreamTasks',
  'syncStudentTasks',
  'syncStudyLessons',
  'tellMissedRounds',
  'tellNightRounds',
] as const;

/** Файл истории прогонов приложения (`<dbDir>/jobs/last-runs.json`). */
const lastRunsPath = (dir: string) => join(dir, 'jobs', 'last-runs.json');

/** Записывает историю «все задания упущены» — даты давно в прошлом. */
async function seedLongAgoRuns(dir: string): Promise<void> {
  await mkdir(join(dir, 'jobs'), { recursive: true });
  await Bun.write(
    lastRunsPath(dir),
    JSON.stringify({
      version: 1,
      lastRuns: Object.fromEntries(JOBS.map((name) => [name, LONG_AGO])),
    }),
  );
}

/** История прогонов из файла: имя задания → Timestamp. */
async function readLastRuns(dir: string): Promise<Record<string, number>> {
  const parsed = JSON.parse(await readFile(lastRunsPath(dir), 'utf8')) as {
    lastRuns: Record<string, number>;
  };
  return parsed.lastRuns;
}

/**
 * Ждёт, пока даты заданий `names` (по умолчанию — всех) станут новее `after`;
 * файла истории ещё нет — прогонов нет. Не дождался за 3 с — ошибка с
 * отставшими заданиями.
 */
async function waitRunsAfter(
  dir: string,
  after: Timestamp,
  names: readonly string[] = JOBS,
): Promise<void> {
  const deadline = Date.now() + 3000;
  let pending: string[] = [...names];
  while (Date.now() < deadline) {
    const runs = (await Bun.file(lastRunsPath(dir)).exists())
      ? await readLastRuns(dir)
      : {};
    pending = names.filter((name) => (runs[name] ?? 0) <= after);
    if (pending.length === 0) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(
    `Задания не прогнались за 3 с: ${pending.join(', ')} (${lastRunsPath(dir)})`,
  );
}

// Свой каталог на тест: прогоны одного теста не протекают в историю другого.
describe('OpenSchoolApp: планировщик заданий', () => {
  let tmp: TempDir;
  let dir: string;

  beforeEach(() => {
    tmp = TempDir.create('open-school-app-jobs-');
    dir = tmp.path;
  });

  afterEach(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('start() запускает упущенные задания модулей и обновляет историю прогонов', async () => {
    await seedLongAgoRuns(dir);
    const app = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
    });

    app.start();
    await waitRunsAfter(dir, LONG_AGO);
    await app.stop();

    const runs = await readLastRuns(dir);
    expect(Object.keys(runs).sort()).toEqual([...JOBS].sort());
    for (const name of JOBS) {
      expect(runs[name] ?? 0).toBeGreaterThan(LONG_AGO);
    }
  });

  test('stop() до стартовой задержки: прогонов нет; после stop() start() снова возможен', async () => {
    await seedLongAgoRuns(dir);
    const before = await readLastRuns(dir);
    const app = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 100,
    });

    app.start();
    await app.stop();
    await new Promise((r) => setTimeout(r, 250));
    expect(await readLastRuns(dir)).toEqual(before);

    app.start();
    await waitRunsAfter(dir, LONG_AGO);
    await app.stop();

    const runs = await readLastRuns(dir);
    for (const name of JOBS) {
      expect(runs[name] ?? 0).toBeGreaterThan(LONG_AGO);
    }
  });

  test('нет истории прогонов: start() сразу прогоняет задания с runAtStart, остальные ждут расписания', async () => {
    const app = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
    });

    app.start();
    try {
      await waitRunsAfter(dir, 0, RUN_AT_START_JOBS);
    } finally {
      await app.stop();
    }

    expect(Object.keys(await readLastRuns(dir)).sort()).toEqual([
      ...RUN_AT_START_JOBS,
    ]);
  });

  test('конструктор планировщик не запускает', async () => {
    await seedLongAgoRuns(dir);
    const before = await readLastRuns(dir);
    apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
    });

    await new Promise((r) => setTimeout(r, 100));
    expect(await readLastRuns(dir)).toEqual(before);
  });
});

// ══ Часы корня сборки: заморозка now() действует и на DMG ══

describe('OpenSchoolApp: часы', () => {
  let tmp: TempDir;
  let dir: string;
  let nowSpy: ReturnType<typeof spyOn> | undefined;

  beforeAll(async () => {
    tmp = TempDir.create('open-school-app-clock-');
    dir = tmp.path;
  });

  afterEach(async () => {
    nowSpy?.mockRestore();
  });

  afterAll(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('часы OpenSchoolApp следуют now(): запись oplog несёт замороженное время', async () => {
    const frozen = new Date(Date.UTC(2026, 9, 20, 12, 0));
    nowSpy = spyOn(Shared, 'now').mockReturnValue(frozen);
    const app = apps.build(makeEnv(dir), {
      logger: new ConsoleLogger(),
    });

    const res = await app.apiApp.dispatch(
      UserModuleDef,
      GetUsersByIdsUcDef.command({ userIds: [ACTOR.uuid] }),
      new UserCaller(openSchoolSubject({ uuid: ACTOR.uuid })),
      testTrace(),
    );
    expect(res.ok).toBe(true);

    const records = (await new OplogFiles(dir).records()).filter(
      (r) => r.module === 'user' && r.op === 'getUsersByIds',
    );
    expect(records).toHaveLength(1);
    expect(records[0]?.at).toBe(frozen.getTime());
  });
});

describe('OpenSchoolApp: порт часов', () => {
  let tmp: TempDir;

  beforeEach(() => {
    tmp = TempDir.create('open-school-app-clock-port-');
  });

  afterEach(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('модули идут по переданным часам: запись oplog несёт их время', async () => {
    const at = Date.UTC(2026, 9, 20, 12, 0);
    const app = apps.build(makeEnv(tmp.path), {
      logger: new ConsoleLogger(),
      clock: () => at,
    });

    await app.apiApp.dispatch(
      UserModuleDef,
      GetUsersByIdsUcDef.command({ userIds: [ACTOR.uuid] }),
      new UserCaller(openSchoolSubject({ uuid: ACTOR.uuid })),
      testTrace(),
    );

    const records = await new OplogFiles(tmp.path).records();
    expect(records.map((r) => r.at)).toEqual([at]);
    expect(app.now()).toBe(at);
  });

  test('планировщик идёт по переданным часам: догнанный прогон записан их временем', async () => {
    let at = Date.UTC(2030, 0, 1, 12, 0);
    const app = apps.build(makeEnv(tmp.path), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
      clock: () => at,
    });
    app.start();
    try {
      at += 2 * 24 * 60 * 60 * 1000;
      await app.runDueJobs();
    } finally {
      await app.stop();
    }

    const runs = await readLastRuns(tmp.path);
    for (const name of JOBS) expect(runs[name]).toBe(at);
  });

  test('в production порт часов — отказ', () => {
    expect(
      () =>
        new Shared.OpenSchoolApp(
          { ...makeEnv(tmp.path), mode: 'production' },
          { logger: new ConsoleLogger(), clock: () => 0 },
        ),
    ).toThrow('Порт clock в production');
  });
});

describe('OpenSchoolApp: перевод часов мира (dev `/clock`)', () => {
  let tmp: TempDir;
  /** Сдвиг часов сборки. */
  let shift: number;
  const clock = () => Shared.appClock() + shift;

  beforeEach(() => {
    tmp = TempDir.create('open-school-app-clock-');
    shift = 0;
  });

  afterEach(async () => {
    await apps.delivered();
    tmp.dispose();
  });

  test('runDueJobs: задания без истории считают от момента до перевода и догоняются после скачка часов', async () => {
    const app = apps.build(makeEnv(tmp.path), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
      clock,
    });
    app.start();
    try {
      shift += 2 * 24 * 60 * 60 * 1000;
      await app.runDueJobs();
    } finally {
      await app.stop();
    }

    const runs = await readLastRuns(tmp.path);
    for (const name of JOBS) {
      expect(runs[name] ?? 0).toBeGreaterThan(clock() - 60_000);
    }
  });

  test('runDueJobs после stop() — отказ: прогонов нет, start() снова возможен', async () => {
    await seedLongAgoRuns(tmp.path);
    const runs = await readLastRuns(tmp.path);
    const app = apps.build(makeEnv(tmp.path), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
      clock,
    });
    app.start();
    await app.stop();

    await expect(app.runDueJobs()).rejects.toThrow('Планировщик не запущен');
    await new Promise((r) => setTimeout(r, 100));
    expect(await readLastRuns(tmp.path)).toEqual(runs);

    app.start();
    await app.stop();
  });

  test('runDueJobs дважды подряд без ожидания — задания догоняются', async () => {
    const app = apps.build(makeEnv(tmp.path), {
      logger: new ConsoleLogger(),
      jobStartDelayMs: 10,
      clock,
    });
    app.start();
    const before = clock();
    try {
      shift += 24 * 60 * 60 * 1000;
      const first = app.runDueJobs();
      shift += 24 * 60 * 60 * 1000;
      const second = app.runDueJobs();
      await Promise.all([first, second]);
    } finally {
      await app.stop();
    }

    const runs = await readLastRuns(tmp.path);
    for (const name of JOBS) expect(runs[name] ?? 0).toBeGreaterThan(before);
  });
});
