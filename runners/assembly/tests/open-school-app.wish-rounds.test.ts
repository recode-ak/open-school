import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CourseRoundOpening } from '@o-scl/be-wish';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  ListAppTasksUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import {
  AnswerErrors,
  CloseRoundUcDef,
  GetRoundUcDef,
  ListRoundProgressUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  RoundNoticeEvents,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  AbandonCourseQuestionnaireUcDef,
  FinishCourseQuestionnaireUcDef,
  GetOpenCourseQuestionnaireUcDef,
  RemindCourseQuestionnairesJobDef,
  SyncCourseRoundsJobDef,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import {
  type AnyModuleDef,
  type Command,
  GuestCaller,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { InProcEventBus, MemoryFeed, Trace } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  SettlingBus,
  TempDir,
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
import { CourseRoundIds } from '../src/course-round-ids';
import { SilentLogger } from '../src/testing/silent-logger';
import { OplogFiles } from './oplog-files';
import { PolisService } from './polis-service';

// Анкета желающего насквозь: круг в polis, желание в школе — и всё, чем они
// расходятся: желание не записалось, снятие оборвалось, весть потерялась. «Хочу»
// к кругам ещё не подключено: открывает их тест, а желание лежит в файле.

// Ленту школа опрашивает раз в секунды; под нагрузкой гейта — ещё дольше
setDefaultTimeout(20_000);

const HOUR = 60 * 60 * 1000;
/** Полдень по школе. */
const T0 = Date.UTC(2026, 5, 1, 7);
const COURSE = testUuid('course');
const [PERSON, OTHER, MENTOR] = ['желающий', 'другой', 'ментор'].map((who) =>
  testUuid(`person:${who}`),
) as [string, string, string];
const attempt = (n: number) =>
  CourseRoundIds.attempt({ personId: PERSON, courseId: COURSE, n });
const WISHES = 'wish/wishes.json';
/** Докуда школа дочитала вести polis. */
const BOOKMARK = 'feed/polis.json';
/** Слово-метка: по нему ищем ответ там, где его быть не должно. */
const WORD = 'словометка';

const BY_APP = new SystemCaller({
  ...{ kind: 'useCase', module: 'test', name: 'test' },
});

const waiting = (roundId?: string) => ({
  ...{ uuid: testUuid('wish'), userId: PERSON, status: 'pending' },
  target: { kind: 'course', courseId: COURSE },
  ...(roundId && { roundId }),
  ...{ createdAt: T0, updatedAt: T0, version: 0 },
});

const until = async <T>(read: () => Promise<T | undefined>): Promise<T> => {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const found = await read();
    if (found !== undefined) return found;
    await Bun.sleep(20);
  }
  throw new Error('не дождались');
};

/** Школа и её polis: сервис с лентой вестей или память приложения. */
class World {
  /** События желаний, которые школа объявила. */
  readonly events: string[] = [];
  readonly logger = new SilentLogger();
  private readonly bus = new SettlingBus(new InProcEventBus(this.logger));
  private readonly live:
    | { readonly polis: PolisService; readonly feed: MemoryFeed }
    | undefined;
  private now = T0;
  private app!: OpenSchoolApp;

  constructor(
    private readonly dir: string,
    hasService: boolean,
  ) {
    const clock = () => this.now;
    if (hasService) {
      this.live = {
        polis: new PolisService([World.school()], clock),
        feed: new MemoryFeed({ clock, alive: [polisEvents.name] }),
      };
    }
    this.bus.subscribe(WishEvents.confirmed, async () => {
      this.events.push('confirmed');
    });
    this.bus.subscribe(WishEvents.reminded, async ({ payload }) => {
      this.events.push(`reminded ${payload.questionnaireId}`);
    });
  }

  async start(): Promise<void> {
    const { dir, live, logger } = this;
    const clock = () => this.now;
    this.app = new OpenSchoolApp(
      {
        ...{ mode: 'test', dbDir: dir },
        users: usersSource(dir, undefined),
        openPolis: live?.polis.source ?? polisSource(undefined),
        ...(live && { feed: live.feed }),
        communityGroup: { id: 1, url: 'https://t.me/comm' },
        studentGroup: { id: 2, inviteUrl: 'https://t.me/stud' },
        replay: await FileReplayStore.open({
          ...{ dir: join(dir, 'replay'), clock },
        }),
      },
      {
        ...{ logger, clock, eventBus: this.bus, jobStartDelayMs: 60_000 },
        school: {
          ...{ mentors: [MENTOR], organizers: [], polis: TEST_SCHOOL.polis },
        },
      },
    );
    this.app.start();
    if (live) {
      await until(async () =>
        (await Bun.file(join(dir, BOOKMARK)).exists()) ? true : undefined,
      );
    }
  }

  /** Полис школы — такой же мир без сервиса собирает сам. */
  private static school() {
    return company({
      ...{ polisId: TEST_SCHOOL.polis.id, name: 'U7 School' },
      ...{ ownerApp: SCHOOL_APP, leader: { personId: MENTOR, name: 'Мария' } },
    });
  }

  get polis(): PolisService {
    if (!this.live) throw new Error('polis в памяти');
    return this.live.polis;
  }

  pass(ms: number): void {
    this.now += ms;
  }

  private byApp<M extends AnyModuleDef, D extends M['useCases'][number]>(
    module: M,
    command: Command<D>,
  ) {
    return this.app.apiApp.dispatch(module, command, BY_APP, testTrace());
  }

  ask<M extends AnyModuleDef, D extends M['useCases'][number]>(
    module: M,
    command: Command<D>,
    by: string,
  ) {
    const caller = new UserCaller(openSchoolSubject({ uuid: by }));
    return this.app.apiApp.dispatch(module, command, caller, testTrace());
  }

  /** Анкета для «Хочу»; `pastWishes` — сколько желаний на курс уже было. */
  open(pastWishes = 0) {
    const polis = QuestionnairesModuleDef;
    return new CourseRoundOpening({
      progress: () => this.byApp(polis, ListRoundProgressUcDef.command({})),
      openRound: (input) => this.byApp(polis, OpenRoundUcDef.command(input)),
      getRound: (roundId) =>
        this.byApp(polis, GetRoundUcDef.command({ roundId })),
      idsOf: (about) => CourseRoundIds.attempt(about),
      polisId: TEST_SCHOOL.polis.id,
    }).open({
      ...{ personId: PERSON, courseId: COURSE, pastWishes },
      questions: [{ type: 'text', question: 'Зачем?', questionCode: 'goal' }],
    });
  }

  async say(askedId: string): Promise<void> {
    const command = SaveAnswerUcDef.command({
      ...{ askedId, part: 'answers', question: 'goal' },
      said: { words: `${WORD}, а не дело` },
    });
    expectOk(await this.ask(QuestionnairesModuleDef, command, PERSON));
  }

  finish(questionnaireId: string, by = PERSON) {
    const command = FinishCourseQuestionnaireUcDef.command({ questionnaireId });
    return this.ask(WishModuleDef, command, by);
  }

  abandon(questionnaireId: string, by = PERSON) {
    const command = AbandonCourseQuestionnaireUcDef.command({
      questionnaireId,
    });
    return this.ask(WishModuleDef, command, by);
  }

  /** «Прервать», оборванное посередине: круг закрыт, желание не тронуто. */
  async closeOnly(roundId: string): Promise<void> {
    const command = CloseRoundUcDef.command({ roundId, reason: 'Обрыв' });
    expectOk(await this.byApp(QuestionnairesModuleDef, command));
  }

  /** Весть «круг закрыт»: лентой, если polis — сервис, и на шину, если в памяти. */
  async hear(roundId: string): Promise<void> {
    const envelope = {
      ...RoundNoticeEvents.closed.make({
        ...{ app: SCHOOL_APP, roundId, polisId: TEST_SCHOOL.polis.id },
      }),
      ...{ eventId: crypto.randomUUID(), occurredAt: this.now },
      ...{ aggregateId: roundId, ...testTrace().toEnvelope() },
    };
    if (this.live) {
      const read = await this.bookmark();
      await this.live.feed.put(polisEvents.name, envelope);
      // Место сдвигается, когда весть разобрана
      await until(async () =>
        (await this.bookmark()) === read ? undefined : true,
      );
    } else {
      this.bus.publish(envelope);
    }
    await this.settled();
  }

  private async bookmark(): Promise<number | undefined> {
    const text = await readFile(join(this.dir, BOOKMARK), 'utf8');
    return JSON.parse(text).cursor?.seq;
  }

  async run(job: (typeof WishModuleDef)['jobs'][number]) {
    const { apiApp } = this.app;
    const res = await apiApp.runJob(WishModuleDef, job, Trace.forJob(job));
    await this.settled();
    return expectOk(res);
  }

  /** Реакции на всё, что уже на шине школы, кончились. */
  settled(): Promise<void> {
    return this.bus.delivered();
  }

  /** Желание человека, как оно лежит на диске. */
  async wish() {
    const text = await readFile(join(this.dir, WISHES), 'utf8');
    const [{ status, roundId }] = JSON.parse(text);
    return { status, roundId };
  }

  /** Открытая анкета глазами человека. */
  async questionnaire(): Promise<string | undefined> {
    const command = GetOpenCourseQuestionnaireUcDef.command({
      courseId: COURSE,
    });
    const res = await this.ask(WishModuleDef, command, PERSON);
    return expectOk(res).questionnaire?.questionnaireId;
  }

  /** Задачи анкет: чьих строк. */
  async tasks(): Promise<unknown[]> {
    const tasks = expectOk(
      await this.app.apiApp.dispatch(
        ProjectsModuleDef,
        ListAppTasksUcDef.command({ app: SCHOOL_APP }),
        new GuestCaller(),
        testTrace(),
      ),
    );
    return tasks
      .filter(({ app }) => app?.kind === 'wish.questionnaire')
      .map(({ app }) => app?.refs?.askedId);
  }

  async stop(): Promise<void> {
    await this.app.stop();
    await this.bus.delivered();
    await this.live?.polis.stop();
  }
}

let tmp: TempDir;
let world: World;

const start = async (hasService: boolean, ...wishes: object[]) => {
  const files = {
    [WISHES]: wishes,
    'users/users.json': [PERSON, OTHER, MENTOR].map((uuid, i) => ({
      ...{ uuid, name: `Человек ${i}`, telegramId: i + 1, createdAt: T0 },
    })),
  };
  for (const [file, rows] of Object.entries(files)) {
    await mkdir(join(tmp.path, file, '..'), { recursive: true });
    await Bun.write(join(tmp.path, file), JSON.stringify(rows));
  }
  world = new World(tmp.path, hasService);
  await world.start();
};

beforeEach(() => {
  tmp = TempDir.create('open-school-app-wish-rounds-');
});
afterEach(async () => {
  await world.stop();
  tmp.dispose();
});

describe.each([
  ['с сервисом polis', true],
  ['без сервиса', false],
] as const)('OpenSchoolApp: анкета желающего, %s', (_, hasService) => {
  test('«Готово» закрепляет желание, повтор и весть второй раз — нет', async () => {
    await start(hasService, waiting(attempt(1).roundId));
    const { roundId, askedId } = expectOk(await world.open());
    expect(await world.questionnaire()).toBe(askedId);
    expect(await world.tasks()).toEqual([askedId]);

    expectErr(await world.finish(askedId), AnswerErrors.NOT_WHOLE.code);
    await world.say(askedId);
    expectOk(await world.finish(askedId));
    expectOk(await world.finish(askedId));
    await world.settled();
    await world.hear(roundId);

    expect(await world.wish()).toEqual({ status: 'confirmed', roundId });
    expect(world.events).toEqual(['confirmed']);
    expect(await world.tasks()).toEqual([]);
    expect(await world.questionnaire()).toBeUndefined();
  });

  test('желание не записалось: повтор берёт тот же круг, без повтора через час он закрыт', async () => {
    await start(hasService);
    const first = expectOk(await world.open());
    expect(expectOk(await world.open())).toEqual(first);
    expect(await world.tasks()).toEqual([first.askedId]);

    await world.run(SyncCourseRoundsJobDef);
    expect(await world.questionnaire()).toBe(first.askedId);
    world.pass(HOUR);
    await world.run(SyncCourseRoundsJobDef);
    expect(await world.questionnaire()).toBeUndefined();
    expect(await world.tasks()).toEqual([]);

    // Желаний так и нет, а первая попытка занята — номер следующий
    const next = expectOk(await world.open());
    expect(next).toMatchObject({ ...attempt(2) });
  });

  test('«Прервать»: круг закрыт, желание снято, повтор безвреден', async () => {
    await start(hasService, waiting(attempt(1).roundId));
    const { roundId, askedId } = expectOk(await world.open());

    expectOk(await world.abandon(askedId));
    expectOk(await world.abandon(askedId));
    await world.settled();

    expect(await world.wish()).toEqual({ status: 'abandoned', roundId });
    expect(await world.tasks()).toEqual([]);
  });

  test('«Прервать» оборвалось до желания — его снимает весть', async () => {
    await start(hasService, waiting(attempt(1).roundId));
    const { roundId } = expectOk(await world.open());
    await world.closeOnly(roundId);
    await world.hear(roundId);

    expect(await world.wish()).toEqual({ status: 'abandoned', roundId });
    expect(world.events).toEqual([]);
  });

  test('желание начато до переноса, круг в нём не записан: не сирота, «Готово» закрепляет', async () => {
    await start(hasService, waiting());
    const { roundId, askedId } = expectOk(await world.open());
    world.pass(2 * HOUR);
    await world.run(SyncCourseRoundsJobDef);

    // «Хочу» ещё раз — та же анкета, второго круга нет
    expect(expectOk(await world.open(1))).toEqual({ roundId, askedId });
    await world.say(askedId);
    expectOk(await world.finish(askedId));

    expect(await world.wish()).toEqual({ status: 'confirmed', roundId });
  });

  test('прошлая попытка — ни вестью, ни «Готово», ни «Прервать» новое желание не решает', async () => {
    await start(hasService, waiting(attempt(2).roundId));
    const past = expectOk(await world.open());
    await world.closeOnly(past.roundId);
    const next = expectOk(await world.open(1));
    expect(next).toMatchObject({ ...attempt(2) });

    await world.hear(past.roundId);
    expectOk(await world.abandon(past.askedId));
    await world.run(SyncCourseRoundsJobDef);
    await world.settled();

    expect(await world.wish()).toMatchObject({ status: 'pending' });
    expect(await world.questionnaire()).toBe(next.askedId);
  });

  test('чужую анкету не закончить и не прервать', async () => {
    await start(hasService, waiting(attempt(1).roundId));
    const { askedId } = expectOk(await world.open());
    await world.say(askedId);

    const { code } = AnswerErrors.NOT_ASKED;
    expectErr(await world.finish(askedId, OTHER), code);
    expectErr(await world.abandon(askedId, OTHER), code);

    expect(await world.wish()).toMatchObject({ status: 'pending' });
    expect(await world.questionnaire()).toBe(askedId);
  });

  test('сутки молчания — одно напоминание', async () => {
    await start(hasService, waiting(attempt(1).roundId));
    const { askedId } = expectOk(await world.open());
    await world.run(RemindCourseQuestionnairesJobDef);
    world.pass(24 * HOUR);
    await world.run(RemindCourseQuestionnairesJobDef);
    await world.run(RemindCourseQuestionnairesJobDef);

    expect(world.events).toEqual([`reminded ${askedId}`]);
  });

  test('слов ответа у школы нет: ни в файлах, ни в журнале', async () => {
    await start(hasService, waiting(attempt(1).roundId));
    const { askedId } = expectOk(await world.open());
    await world.say(askedId);
    expectOk(await world.finish(askedId));
    await world.settled();

    const names = await readdir(tmp.path, { recursive: true });
    const files = await Promise.all(
      names.map(async (name) => {
        const file = join(tmp.path, name);
        return [name, await readFile(file, 'utf8').catch(() => '')] as const;
      }),
    );
    expect(
      files.filter(([, text]) => text.includes(WORD)).map(([name]) => name),
    ).toEqual([]);
    expect(JSON.stringify(world.logger.records)).not.toContain(WORD);
    // Журнал операций не пуст: «Готово» в нём есть
    const operations = await new OplogFiles(tmp.path).records();
    expect(operations.map(({ op }) => op)).toContain(
      FinishCourseQuestionnaireUcDef.name,
    );
  });
});

describe('OpenSchoolApp: анкета желающего, обрыв связи с polis', () => {
  test('«Прервать» оборвалось, весть потеряна — желание снимает сверка', async () => {
    await start(true, waiting(attempt(1).roundId));
    const { roundId, askedId } = expectOk(await world.open());
    world.polis.lose(({ uc }) => uc === CloseRoundUcDef.name);
    expectErr(await world.abandon(askedId), 'SERVICE_UNAVAILABLE');
    world.polis.restore();
    expect(await world.wish()).toMatchObject({ status: 'pending' });

    await world.run(SyncCourseRoundsJobDef);

    expect(await world.wish()).toEqual({ status: 'abandoned', roundId });
  });

  test('ответ на «Готово» потерян — повтор закрепляет', async () => {
    await start(true, waiting(attempt(1).roundId));
    const { roundId, askedId } = expectOk(await world.open());
    await world.say(askedId);
    world.polis.lose(({ uc }) => uc === 'finishAnswer');
    expectErr(await world.finish(askedId), 'SERVICE_UNAVAILABLE');
    world.polis.restore();

    expectOk(await world.finish(askedId));

    expect(await world.wish()).toEqual({ status: 'confirmed', roundId });
  });
});
