import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  PeerReviewModuleDef,
  ReviewRound,
  ReviewSaid,
  RoundMarkEvents,
  SayOwnReviewWordUcDef,
  TellNightRoundsJobDef,
  WriteReviewUcDef,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  AnswerErrors,
  FinishAnswerUcDef,
  ListPersonAnswersUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  ReviseAnswerUcDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import {
  type AnyModuleDef,
  type Command,
  type EventOf,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { InProcEventBus, Trace } from 'dmg-core/app';
import {
  expectOk,
  SettlingBus,
  TempDir,
  testTrace,
  testUuid,
} from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import { OpenSchoolApp, TEST_SCHOOL, usersSource } from '../src';
import { ReviewRoundIds } from '../src/review-round-ids';
import { SilentLogger } from '../src/testing/silent-logger';
import { PolisService } from './polis-service';

// Отзывы по одному действием школы, до и после закрытия круга. Договор держит
// настоящий сервис polis: первый — о менторе — заканчивает ответ, остальные
// ложатся в законченный.

setDefaultTimeout(20_000);

const local = (text: string) => Date.parse(`${text}+05:00`);
const STREAM = testUuid('stream');
const [MENTOR, LEARNER, MATE, OTHER] = [
  ...['ментор', 'студент', 'соученик', 'другой соученик'].map((who) =>
    testUuid(`person:${who}`),
  ),
] as [string, string, string, string];
const { polisId } = new DerivedPolisIds(TEST_SCHOOL.polis.id, STREAM);
const KEY = {
  scopeId: STREAM,
  subjectId: LEARNER,
  fateKind: 'completed',
} as const;
const IDS = new ReviewRoundIds(KEY);
const { roundId } = IDS;
const askedId = IDS.askedId('student');

const BY_APP = new SystemCaller({
  ...{ kind: 'useCase', module: 'test', name: 'test' },
});
const as = (uuid: string) => new UserCaller(openSchoolSubject({ uuid }));

type Revised = EventOf<typeof RoundMarkEvents.revised>['payload'];
type OwnWord = EventOf<typeof RoundMarkEvents.ownWord>['payload'];

let at: number;
let tmp: TempDir;
let polis: PolisService;
let bus: SettlingBus;
let app: OpenSchoolApp;
let told: string[];
let revised: Revised[];
let own: OwnWord[];

const ask = <M extends AnyModuleDef, D extends M['useCases'][number]>(
  module: M,
  command: Command<D>,
  by: UserCaller | SystemCaller,
) => app.apiApp.dispatch(module, command, by, testTrace());

const finish = async (by: string, row: string) =>
  expectOk(
    await ask(
      QuestionnairesModuleDef,
      FinishAnswerUcDef.command({ askedId: row }),
      as(by),
    ),
  );
/** Студент пишет или правит отзыв. */
const tryWrite = (recipientId: string, text: string) =>
  ask(
    PeerReviewModuleDef,
    WriteReviewUcDef.command({ askedId, recipientId, text }),
    as(LEARNER),
  );
const write = async (recipientId: string, text = `о ${recipientId}`) =>
  expectOk(await tryWrite(recipientId, text));
/** Обо всех, начиная с ментора. */
const writeAll = async () => {
  for (const personId of [MENTOR, MATE, OTHER]) await write(personId);
};
const writeByMentor = async (text: string) =>
  expectOk(
    await ask(
      PeerReviewModuleDef,
      WriteReviewUcDef.command({
        ...{ askedId: IDS.askedId('mentor'), recipientId: LEARNER, text },
      }),
      as(MENTOR),
    ),
  );
/** Ответ на отзывы круга о себе. */
const sayOwn = async (by: string, text: string) =>
  expectOk(
    await ask(
      PeerReviewModuleDef,
      SayOwnReviewWordUcDef.command({ roundId, text }),
      as(by),
    ),
  );
const runNightJob = async () => {
  const { apiApp } = app;
  const report = expectOk(
    await apiApp.runJob(
      PeerReviewModuleDef,
      TellNightRoundsJobDef,
      Trace.forJob(TellNightRoundsJobDef),
    ),
  );
  await bus.delivered();
  return report;
};
/** Весть «круг закрыт»: ленты в этом мире нет, её шлёт тест. */
const hearClosed = async () => {
  await bus.publish({
    ...RoundNoticeEvents.closed.make({ app: SCHOOL_APP, roundId, polisId }),
    ...{ eventId: crypto.randomUUID(), occurredAt: at, aggregateId: roundId },
    ...testTrace().toEnvelope(),
  });
  await bus.delivered();
};
const listed = async () =>
  expectOk(
    await ask(
      QuestionnairesModuleDef,
      ListPersonAnswersUcDef.command({
        personIds: [MENTOR, MATE, OTHER],
        polisIds: [polisId],
      }),
      as(OTHER),
    ),
  );
const reviewOf = async (personId: string) => {
  const found = (await listed()).items.find((it) => it.personId === personId);
  return found && ReviewSaid.of(found);
};

beforeEach(async () => {
  at = local('2026-06-01T15:00');
  [told, revised, own] = [[], [], []];
  tmp = TempDir.create('open-school-app-review-sequels-');
  await mkdir(join(tmp.path, 'users'), { recursive: true });
  await Bun.write(
    join(tmp.path, 'users/users.json'),
    JSON.stringify(
      [MENTOR, LEARNER, MATE, OTHER].map((uuid, i) => ({
        ...{ uuid, name: `Имя ${i}`, telegramId: i + 1, createdAt: at },
      })),
    ),
  );
  const leader = { personId: MENTOR, name: 'Мария' };
  const { polis: school } = TEST_SCHOOL;
  polis = new PolisService(
    [
      company({
        ...{ polisId: school.id, name: 'Школа', ownerApp: SCHOOL_APP, leader },
      }),
      company({
        ...{ polisId, name: 'Поток', kind: 'project', parentId: school.id },
        ...{ ownerApp: SCHOOL_APP, leader },
      }),
    ],
    () => at,
  );
  const logger = new SilentLogger();
  bus = new SettlingBus(new InProcEventBus(logger));
  bus.subscribe(RoundMarkEvents.told, async ({ payload }) => {
    told.push(payload.recipientId);
  });
  bus.subscribe(RoundMarkEvents.revised, async ({ payload }) => {
    revised.push(payload);
  });
  bus.subscribe(RoundMarkEvents.ownWord, async ({ payload }) => {
    own.push(payload);
  });
  app = new OpenSchoolApp(
    {
      ...{ mode: 'test', dbDir: tmp.path },
      users: usersSource(tmp.path, undefined),
      openPolis: polis.source,
      communityGroup: { id: 1, url: 'https://t.me/comm' },
      studentGroup: { id: 2, inviteUrl: 'https://t.me/stud' },
    },
    {
      ...{ logger, eventBus: bus, jobStartDelayMs: 60_000, clock: () => at },
      school: { mentors: [MENTOR], organizers: [], polis: school },
    },
  );
  app.start();

  const round = new ReviewRound({
    ...{ roundId, polisId, key: KEY, mentorId: MENTOR, settledAt: at },
    askedIds: { mentor: IDS.askedId('mentor'), student: askedId },
    fate: { outcome: 'completed_passed', participantIds: [MATE, OTHER] },
    expiresAt: at + 3 * 86_400_000,
  }).input();
  expectOk(
    await ask(QuestionnairesModuleDef, OpenRoundUcDef.command(round), BY_APP),
  );
});
afterEach(async () => {
  await app.stop();
  await bus.delivered();
  await polis.stop();
  tmp.dispose();
});

/** Ментор пропустил студента: ответили оба — круг закрыт, и о нём сказано. */
const closeByMentor = async () => {
  await finish(MENTOR, IDS.askedId('mentor'));
  await hearClosed();
  at += 60_000;
};

describe('OpenSchoolApp: отзывы по одному', () => {
  test('о менторе, потом о соучениках: круг закрылся — видны все, адресатам сказано', async () => {
    expect(await write(MENTOR)).toEqual({ changed: true });
    expect(await write(MATE)).toEqual({ changed: true });
    expect(await write(OTHER)).toEqual({ changed: true });
    expect((await listed()).total).toBe(0);

    await closeByMentor();

    expect(told.toSorted()).toEqual([MENTOR, MATE, OTHER].toSorted());
    for (const personId of [MENTOR, MATE, OTHER]) {
      expect((await reviewOf(personId))?.text).toBe(`о ${personId}`);
    }
    expect(revised).toEqual([]);
  });

  test('о соученике раньше ментора — отказ, ничего не записано', async () => {
    const res = await tryWrite(MATE, 'Выручал весь поток');

    expect(res).toMatchObject({
      ...{ ok: false, error: { code: AnswerErrors.NOT_FINISHED.code } },
    });
    await write(MENTOR);
    await closeByMentor();
    expect(await reviewOf(MATE)).toBeUndefined();
  });

  test('ментора пропустил, о соученике написал — отзыв виден после закрытия', async () => {
    await finish(LEARNER, askedId);
    await write(MATE, 'Выручал весь поток');

    await closeByMentor();

    expect((await reviewOf(MATE))?.text).toBe('Выручал весь поток');
    expect(await reviewOf(MENTOR)).toBeUndefined();
    expect(told).toEqual([MATE]);
  });

  test('повтор тем же текстом безвреден', async () => {
    await write(MENTOR);

    expect(await write(MENTOR)).toEqual({ changed: false });
  });
});

describe('OpenSchoolApp: отзыв правят, когда круг закрыт', () => {
  test('виден новый текст, день — первого; сообщение — только адресату', async () => {
    const writtenAt = at;
    await writeAll();
    await closeByMentor();

    expect(await write(MATE, 'Подумал ещё')).toEqual({ changed: true });

    expect(await reviewOf(MATE)).toMatchObject({
      ...{ text: 'Подумал ещё', writtenAt: at, firstWrittenAt: writtenAt },
    });
    await bus.delivered();
    expect(revised).toMatchObject([{ recipientId: MATE, authorId: LEARNER }]);
    expect(revised[0]).not.toHaveProperty('isFirst');
  });

  test('сняли мимо школы — для неё отзыва нет, остальные целы', async () => {
    await writeAll();
    await closeByMentor();
    expectOk(
      await ask(
        QuestionnairesModuleDef,
        ReviseAnswerUcDef.command({
          ...{ askedId, part: 'classmates', personId: MATE, question: 'text' },
          said: null,
        }),
        as(LEARNER),
      ),
    );

    expect(await reviewOf(MATE)).toBeUndefined();
    expect(await reviewOf(OTHER)).toBeDefined();
    // Снятый polis в счёт берёт: вычитает школа
    expect((await listed()).total).toBe(3);
  });
});

describe('OpenSchoolApp: написал впервые уже после закрытия', () => {
  beforeEach(async () => {
    await write(MENTOR);
    await closeByMentor();
    told = [];
  });

  test('студент дописал соученику — тому отдельное сообщение о новом отзыве', async () => {
    await write(MATE, 'Выручал весь поток');
    await bus.delivered();

    expect(revised).toMatchObject([
      { recipientId: MATE, authorId: LEARNER, isFirst: true },
    ]);
    expect(told).toEqual([]);
    expect((await reviewOf(MATE))?.text).toBe('Выручал весь поток');
  });

  test('ментор дописал о студенте: сообщение — о новом, дальше — о правке', async () => {
    await writeByMentor('Молодец, старался');
    await writeByMentor('Молодец, но спешит');
    await bus.delivered();

    expect(revised).toHaveLength(2);
    expect(revised[0]).toMatchObject({ recipientId: LEARNER, isFirst: true });
    expect(revised[1]).not.toHaveProperty('isFirst');
  });

  test('ночью написал и поправил — утром одно, о новом', async () => {
    at = local('2026-06-01T23:30');
    await writeByMentor('Молодец, старался');
    await writeByMentor('Молодец, но спешит');
    expect(revised).toEqual([]);
    at = local('2026-06-02T09:00');
    await runNightJob();

    expect(revised).toHaveLength(1);
    expect(revised[0]).toMatchObject({ recipientId: LEARNER, isFirst: true });
  });
});

describe('OpenSchoolApp: в одном круге действуют разом', () => {
  beforeEach(async () => {
    await writeAll();
    await closeByMentor();
  });

  const all = () =>
    Promise.all([
      write(MATE, 'Правка о соученике'),
      write(OTHER, 'Правка о другом'),
      sayOwn(MATE, 'Слово соученика'),
      sayOwn(OTHER, 'Слово другого'),
    ]);
  const changed = { changed: true };

  test('днём: все четверо записаны, и сообщение уходит о каждом', async () => {
    expect(await all()).toEqual([changed, changed, changed, changed]);
    await bus.delivered();

    expect(revised.map((it) => it.recipientId).toSorted()).toEqual(
      [MATE, OTHER].toSorted(),
    );
    expect(own.map((it) => it.personId).toSorted()).toEqual(
      [MATE, OTHER].toSorted(),
    );
  });

  test('ночью: утром — о каждом по разу, и заданию действия не помеха', async () => {
    at = local('2026-06-01T23:30');
    expect(await all()).toEqual([changed, changed, changed, changed]);
    at = local('2026-06-02T09:00');

    const [report] = await Promise.all([
      runNightJob(),
      write(MENTOR, 'Утренняя правка'),
    ]);
    await bus.delivered();

    expect(report.failed).toBe(0);
    expect(revised.map((it) => it.recipientId).toSorted()).toEqual(
      [MENTOR, MATE, OTHER].toSorted(),
    );
    expect(own).toHaveLength(2);
  });
});
