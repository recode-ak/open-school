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
  ReviseReviewUcDef,
  RoundMarkEvents,
  SayOwnReviewWordUcDef,
  TellNightRoundsJobDef,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  FinishAnswerUcDef,
  GetRoundUcDef,
  ListPersonAnswersUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  RoundNoticeEvents,
  SaveAnswerUcDef,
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

// Отзыв после «Готово»: автор снял один из трёх, потом написал заново. Договор
// держит настоящий сервис polis — школа своей отметки «снят» не заводит и
// выводит её из прежнего текста.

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

const say = async (by: string, row: string, part: string, about: string) =>
  expectOk(
    await ask(
      QuestionnairesModuleDef,
      SaveAnswerUcDef.command({
        ...{ askedId: row, part, personId: about, question: 'text' },
        said: { words: `о ${part}` },
      }),
      as(by),
    ),
  );
const finish = async (by: string, row: string) =>
  expectOk(
    await ask(
      QuestionnairesModuleDef,
      FinishAnswerUcDef.command({ askedId: row }),
      as(by),
    ),
  );
/** Правка автором отзыва; `null` — «Снять». Без адресата — о соученике. */
const revise = async (text: string | null, recipientId = MATE) =>
  expectOk(
    await ask(
      PeerReviewModuleDef,
      ReviseReviewUcDef.command({ askedId, recipientId, text }),
      as(LEARNER),
    ),
  );
/** Ментор «Готово» нажал, а о студенте не написал: пишет после закрытия. */
const reviseByMentor = async (text: string | null) =>
  expectOk(
    await ask(
      PeerReviewModuleDef,
      ReviseReviewUcDef.command({
        ...{ askedId: IDS.askedId('mentor'), recipientId: LEARNER, text },
      }),
      as(MENTOR),
    ),
  );
/** Своё слово рядом с отзывами круга; `null` — «Снять». */
const sayOwn = async (by: string, text: string | null) =>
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
  if (!found) throw new Error('записи нет');
  return found;
};
const roundOf = async () =>
  expectOk(
    await ask(
      QuestionnairesModuleDef,
      GetRoundUcDef.command({ roundId }),
      as(OTHER),
    ),
  );
const roundAnswer = async () => {
  const { answers } = await roundOf();
  const found = answers?.find((answer) => answer.askedId === askedId);
  if (!found) throw new Error('ответа нет');
  return found;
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
  await say(LEARNER, askedId, 'mentor', MENTOR);
  await say(LEARNER, askedId, 'classmates', MATE);
  await say(LEARNER, askedId, 'classmates', OTHER);
  await finish(LEARNER, askedId);
});
afterEach(async () => {
  await app.stop();
  await bus.delivered();
  await polis.stop();
  tmp.dispose();
});

const close = () => finish(MENTOR, IDS.askedId('mentor'));

describe('OpenSchoolApp: автор снял один отзыв из трёх', () => {
  test('запись остаётся: слов нет, прежний текст и день снятия есть; остальные отзывы целы', async () => {
    await close();
    await hearClosed();
    at += 60_000;

    expect(await revise(null)).toEqual({ changed: true });

    const taken = await reviewOf(MATE);
    expect(taken.said).toMatchObject([
      { question: 'text', previous: [{ words: 'о classmates', until: at }] },
    ]);
    expect(taken.said[0]).not.toHaveProperty('words');
    expect(taken).not.toHaveProperty('erasedAt');
    expect(ReviewSaid.of(taken)).toMatchObject({ takenBackAt: at });
    // Снятый polis считает и в total, и в answered: вычитает школа
    expect((await listed()).total).toBe(3);
    expect(taken.answered).toBe(1);

    for (const personId of [MENTOR, OTHER]) {
      const whole = ReviewSaid.of(await reviewOf(personId));
      expect(whole.text).toBeDefined();
      expect(whole.takenBackAt).toBeUndefined();
    }
    // Круг о снятии по одному прямо не говорит, день — тот же
    const inRound = ReviewSaid.inRound(await roundAnswer(), MATE);
    expect((await roundAnswer()).previous?.[0]).not.toHaveProperty('erased');
    expect(inRound).toMatchObject({ takenBackAt: at });
    expect(inRound?.text).toBeUndefined();

    expect(await revise(null)).toEqual({ changed: false });
    await bus.delivered();
    expect(revised).toEqual([]);
  });

  test('написал заново: слова с новым днём, прежнее рядом; сообщение — как о правке', async () => {
    await close();
    await hearClosed();
    expect(told.toSorted()).toEqual([MENTOR, MATE, OTHER].toSorted());
    at += 60_000;
    const takenBackAt = at;
    await revise(null);
    at += 60_000;

    expect(await revise('Написал заново')).toEqual({ changed: true });

    const said = ReviewSaid.of(await reviewOf(MATE));
    expect(said).toMatchObject({ text: 'Написал заново', writtenAt: at });
    expect(said.takenBackAt).toBeUndefined();
    expect(ReviewSaid.inRound(await roundAnswer(), MATE)?.past).toEqual([
      { text: 'о classmates', until: takenBackAt, isTakenBack: true },
    ]);
    await bus.delivered();
    expect(revised).toMatchObject([{ recipientId: MATE, authorId: LEARNER }]);
  });

  test('снял, пока круг открыт: «Новый отзыв» о нём не приходит, запись — со снятым', async () => {
    at += 60_000;
    await revise(null);
    const takenBackAt = at;
    at += 60_000;
    await close();
    await hearClosed();

    expect(told.toSorted()).toEqual([MENTOR, OTHER].toSorted());
    expect(ReviewSaid.of(await reviewOf(MATE))).toMatchObject({ takenBackAt });
  });

  test('ночью исправил и снял — утром сообщать не о чем', async () => {
    await close();
    await hearClosed();
    at = local('2026-06-01T23:30');
    await revise('Правка ночью');
    await revise(null);
    at = local('2026-06-02T09:00');

    await runNightJob();

    expect(revised).toEqual([]);
  });
});

describe('OpenSchoolApp: написал впервые уже после закрытия', () => {
  beforeEach(async () => {
    await close();
    await hearClosed();
    at += 60_000;
  });

  test('сообщение — о новом отзыве; дальше — об изменённом', async () => {
    await reviseByMentor('Молодец, старался');
    await bus.delivered();
    expect(revised).toMatchObject([
      { recipientId: LEARNER, authorId: MENTOR, isFirst: true },
    ]);

    await reviseByMentor('Молодец, но спешит');
    await bus.delivered();
    expect(revised).toHaveLength(2);
    expect(revised[1]).not.toHaveProperty('isFirst');
  });

  test('снял и написал заново — об изменённом: прежний текст есть', async () => {
    await reviseByMentor('Молодец, старался');
    await reviseByMentor(null);
    await reviseByMentor('Молодец, но спешит');
    await bus.delivered();

    expect(revised).toHaveLength(2);
    expect(revised[1]).not.toHaveProperty('isFirst');
  });

  test('ночью написал и поправил — утром одно, о новом', async () => {
    at = local('2026-06-01T23:30');
    await reviseByMentor('Молодец, старался');
    await reviseByMentor('Молодец, но спешит');
    expect(revised).toEqual([]);
    at = local('2026-06-02T09:00');
    await runNightJob();

    expect(revised).toHaveLength(1);
    expect(revised[0]).toMatchObject({ recipientId: LEARNER, isFirst: true });
  });

  test('ночью написал и снял — утром тишина', async () => {
    at = local('2026-06-01T23:30');
    await reviseByMentor('Молодец, старался');
    await reviseByMentor(null);
    at = local('2026-06-02T09:00');
    await runNightJob();

    expect(revised).toEqual([]);
  });
});

describe('OpenSchoolApp: в одном круге действуют разом', () => {
  const all = () =>
    Promise.all([
      revise('Правка о соученике'),
      revise('Правка о другом', OTHER),
      sayOwn(MATE, 'Слово соученика'),
      sayOwn(OTHER, 'Слово другого'),
    ]);
  const changed = { changed: true };

  test('днём: все четверо записаны, и сообщение уходит о каждом', async () => {
    await close();
    await hearClosed();
    at += 60_000;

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
    await close();
    await hearClosed();
    at = local('2026-06-01T23:30');
    expect(await all()).toEqual([changed, changed, changed, changed]);
    at = local('2026-06-02T09:00');

    const [report] = await Promise.all([
      runNightJob(),
      revise('Утренняя правка', MENTOR),
    ]);
    await bus.delivered();

    expect(report.failed).toBe(0);
    expect(revised.map((it) => it.recipientId).toSorted()).toEqual(
      [MENTOR, MATE, OTHER].toSorted(),
    );
    expect(own).toHaveLength(2);
  });
});

describe('OpenSchoolApp: своё слово сняли', () => {
  test('дописал ночью и до утра снял — авторам утром не пишем', async () => {
    await close();
    await hearClosed();
    at = local('2026-06-01T23:30');
    await sayOwn(MATE, 'Спасибо');
    await sayOwn(OTHER, 'И от меня');
    expect(await sayOwn(MATE, null)).toEqual({ changed: true });
    at = local('2026-06-02T09:00');
    await runNightJob();

    expect(own).toMatchObject([{ recipientId: LEARNER, personId: OTHER }]);
    // Слова в круге нет, прежнее — рядом
    const { ownWords } = await roundOf();
    const mine = ownWords?.find((it) => it.personId === MATE);
    expect(mine?.text).toBeUndefined();
    expect(mine?.previous).toMatchObject([{ text: 'Спасибо' }]);
  });
});
