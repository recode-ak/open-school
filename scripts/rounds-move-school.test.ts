import { afterEach, describe, expect, it, setDefaultTimeout } from 'bun:test';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { RoundsMovedMark, TEST_SCHOOL } from '@o-scl/assembly';
import { DerivedPolisIds, TestOpenSchoolApp } from '@o-scl/assembly/testing';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  PeerReviewModuleDef,
  RemindLastDayJobDef,
  ReviewRound,
  RoundMarkEvents,
  TellMissedRoundsJobDef,
  TellNightRoundsJobDef,
} from '@o-scl/domain/peer-review/contract';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  FinishAnswerUcDef,
  ListRoundsUcDef,
  OpenRoundUcDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  CreateCourseWishUcDef,
  FinishCourseQuestionnaireUcDef,
  RemindCourseQuestionnairesJobDef,
  SyncCourseRoundsJobDef,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { UserCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk, testTrace, testUuid, useTempDir } from 'dmg-core/testing';
import { LIVE_POLIS_TIMEOUT_MS } from './rounds-move/live-polis.test-kit';
import { MovedWorld } from './rounds-move/moved-world.test-kit';
import { PolisRounds } from './rounds-move/polis-rounds';
import {
  COURSE,
  day,
  MENTOR,
  oldReview,
  oldWindow,
  person,
  SCHOOL_POLIS,
  STREAM,
} from './rounds-move/rounds-move.test-kit';

// Школа на перенесённых данных: `export` → перенос polis → `check` → `mark` →
// боевая сборка с тем же polis по HTTP. И она же после возврата.

setDefaultTimeout(LIVE_POLIS_TIMEOUT_MS);

const dir = useTempDir('rounds-move-school-');
const DAY = 86_400_000;
const COURSES = join(import.meta.dir, '../data/fixtures/courses');
let world: MovedWorld;
afterEach(async () => {
  await world.polis.stop();
});

/** Школа над каталогом мира; часы — на два дня позже: и напоминать пора. */
const school = () => {
  const now = Date.now() + 2 * DAY;
  // Полдень по школе: напоминания — только днём
  const clock = () => now - (now % DAY) + 7 * 3_600_000;
  const { app, bus } = new TestOpenSchoolApp(
    world.dbDir,
    { polis: { ...TEST_SCHOOL.polis, id: SCHOOL_POLIS } },
    { openPolis: { url: world.url, app: SCHOOL_APP }, clock },
  );
  const events: string[] = [];
  for (const event of Object.values(WishEvents)) {
    bus.subscribe(event, async ({ name }) => {
      events.push(name);
    });
  }
  const { apiApp } = app;
  return {
    events,
    /** Оба задания об анкетах, как в первый же час. */
    hour: async () => {
      for (const job of [
        SyncCourseRoundsJobDef,
        RemindCourseQuestionnairesJobDef,
      ]) {
        const res = await apiApp.runJob(WishModuleDef, job, Trace.forJob(job));
        expect(expectOk(res).failed).toBe(0);
      }
      await bus.delivered();
    },
    /** «Хочу» на курс: какую анкету дали. */
    want: async (uuid: string) => {
      const command = CreateCourseWishUcDef.command({ courseId: COURSE });
      const by = new UserCaller(openSchoolSubject({ uuid }));
      return expectOk(
        await apiApp.dispatch(WishModuleDef, command, by, testTrace()),
      );
    },
    finish: async (uuid: string, questionnaireId: string) => {
      const command = FinishCourseQuestionnaireUcDef.command({
        questionnaireId,
      });
      const by = new UserCaller(openSchoolSubject({ uuid }));
      expectOk(await apiApp.dispatch(WishModuleDef, command, by, testTrace()));
      await bus.delivered();
    },
  };
};

describe('школа после переноса', () => {
  it('о прежней анкете — ни слова, а «Готово» прежней анкеты закрепляет желание', async () => {
    world = await MovedWorld.start(dir());
    const [asked] = MovedWorld.goingOn().asked;
    if (!asked) throw new Error('в открытой анкете никого не спросили');
    const { askedId, personId } = asked;
    const name = 'сомневающаяся';
    expect(personId).toBe(person(name));
    await world.addWish(name, { target: { kind: 'course', courseId: COURSE } });

    // Молчат обе анкеты; зовут только в новую
    await world.started('молчит');

    const app = school();
    await app.hour();
    expect(app.events).toEqual([WishEvents.reminded.name]);
    expect(await world.wishes(name)).toEqual(['pending']);

    await world.say(personId, askedId, {
      base_days: { options: ['mon'] },
      base_time: { options: ['18_20'] },
      goal_text: { words: 'Сменить работу' },
    });
    await app.finish(personId, askedId);
    expect(await world.wishes(name)).toEqual(['confirmed']);
  });

  it('«Хочу» у начатой прежней анкеты ведёт в неё же: вопросы прежние, второго круга нет', async () => {
    world = await MovedWorld.start(dir());
    cpSync(COURSES, dir().file('courses'), { recursive: true });
    const [asked] = MovedWorld.goingOn().asked;
    if (!asked) throw new Error('в открытой анкете никого не спросили');
    const { askedId, personId } = asked;
    const polis = new PolisRounds(world.call);
    const before = (await polis.all()).length;

    const { questionnaireId } = await school().want(personId);

    expect(questionnaireId).toBe(askedId);
    expect(await polis.all()).toHaveLength(before);
    expect(await world.wishes('сомневающаяся')).toEqual(['pending']);
    const mine = await polis.mine(askedId, personId);
    const left = mine?.answer.steps.filter(({ state }) => state === 'empty');
    expect(left?.map(({ question }) => question)).toEqual([
      'base_days',
      'base_time',
      'goal_text',
    ]);
  });

  it('желание, чья анкета закончена до переноса: сверка закрепляет его, и ментор узнаёт', async () => {
    world = await MovedWorld.start(dir());
    await world.addWish('студент');
    // Столько `export` и `check` и обещали
    expect((await world.check()).out).toContain('законченных — 1');

    const app = school();
    await app.hour();
    expect(app.events).toEqual([WishEvents.confirmed.name]);
    expect(await world.wishes('студент')).toEqual(['confirmed']);
  });

  it('назад и снова вперёд: закрытый круг чужого желания не решает', async () => {
    world = await MovedWorld.start(dir());
    await world.started('вернулся');
    expect((await world.back()).err).toBe('');
    await world.polis.undo();
    expect((await world.unmark()).err).toBe('');

    // Прежняя версия новых полей не знает и стирает их первой же записью
    await world.editWishes((rows) => rows.map(({ roundId: _, ...row }) => row));
    await world.addWish('вернулся', {
      ...{ uuid: testUuid('новое желание'), createdAt: Date.now() },
    });
    await world.move();

    const app = school();
    await app.hour();
    expect(app.events).toEqual([]);
    expect(await world.wishes('вернулся')).toEqual(['abandoned', 'pending']);
  });
});

/** Школа на второй день после переноса, полдень; что она скажет об отзывах. */
const reviewSchool = () => {
  const { app, bus } = new TestOpenSchoolApp(
    world.dbDir,
    { polis: { ...TEST_SCHOOL.polis, id: SCHOOL_POLIS } },
    {
      openPolis: { url: world.url, app: SCHOOL_APP },
      clock: () => day(91, -3),
    },
  );
  const said: string[] = [];
  for (const event of Object.values(RoundMarkEvents)) {
    bus.subscribe(event, async ({ name, aggregateId }) => {
      said.push(`${name} ${aggregateId}`);
    });
  }
  return {
    /** Всё, чем школа сама говорит об отзывах, — как в первый же час. */
    hour: async () => {
      for (const job of [
        TellMissedRoundsJobDef,
        TellNightRoundsJobDef,
        RemindLastDayJobDef,
      ]) {
        const res = await app.apiApp.runJob(
          PeerReviewModuleDef,
          job,
          Trace.forJob(job),
        );
        expect(expectOk(res).failed).toBe(0);
      }
      await bus.delivered();
      return said.splice(0).toSorted();
    },
  };
};

/** Окна, закрытые за дни до переноса: одно — все написали, другое — по сроку. */
const closedLately = () => {
  const student = person('студент');
  const all = oldWindow('написали все', 'студент', {
    createdAt: day(82),
  });
  const expired = oldWindow('написал ментор', 'ушедший', {
    createdAt: day(82),
    payload: { subjectOutcome: 'dropped', mentorId: MENTOR, leftBy: 'self' },
  });
  return {
    windows: [all, expired],
    reviews: [
      oldReview('о студенте', all, {
        ...{ authorId: MENTOR, recipientId: student, createdAt: day(87) },
        direction: 'mentor_student',
      }),
      oldReview('о менторе', all, {
        ...{ authorId: student, recipientId: MENTOR, createdAt: day(88) },
        direction: 'student_mentor',
      }),
      oldReview('об ушедшем', expired, {
        ...{ authorId: MENTOR, recipientId: person('ушедший') },
        ...{ createdAt: day(83), direction: 'mentor_student' },
      }),
    ],
    questionnaires: [],
  };
};

/** Новый круг отзывов: ментор написал и закончил, студент закончил молча. */
const newRound = async (): Promise<string> => {
  const [roundId, subjectId] = [testUuid('новый круг'), person('новичок')];
  const askedIds = {
    mentor: testUuid('новый круг: ментор'),
    student: testUuid('новый круг: студент'),
  };
  const round = new ReviewRound({
    ...{ roundId, askedIds, mentorId: MENTOR, settledAt: day(91) },
    polisId: new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId,
    key: { scopeId: STREAM, subjectId, fateKind: 'completed' },
    fate: { outcome: 'completed_passed', participantIds: [] },
  });
  expectOk(await world.call(OpenRoundUcDef, round.input()));
  const by = (uuid: string) => new UserCaller(openSchoolSubject({ uuid }));
  const place = { part: 'student', personId: subjectId, question: 'text' };
  const words = { askedId: askedIds.mentor, ...place, said: { words: 'Да' } };
  expectOk(await world.call(SaveAnswerUcDef, words, by(MENTOR)));
  for (const [askedId, uuid] of [
    [askedIds.mentor, MENTOR],
    [askedIds.student, subjectId],
  ] as const) {
    expectOk(await world.call(FinishAnswerUcDef, { askedId }, by(uuid)));
  }
  return roundId;
};

/** Оба перенесённых круга polis в этой неделе отдаёт: молчать есть о чём. */
const expectMovedListed = async () => {
  const week = { closedAfter: day(84), open: false, limit: 50, offset: 0 };
  const res = await world.call(ListRoundsUcDef, { app: SCHOOL_APP, ...week });
  expect(expectOk(res).total).toBe(2);
};

describe('школа после переноса: отзывы', () => {
  it.each([
    ['отметка стоит', true],
    ['отметки нет — узнаёт по признаку polis', false],
  ])(
    'о перенесённых, закрытых на этой неделе, — ни слова, о новом говорит один раз: %s',
    async (_, isMarked) => {
      world = await MovedWorld.start(dir(), closedLately());
      if (!isMarked) await new RoundsMovedMark(world.dbDir).remove();
      await expectMovedListed();

      const app = reviewSchool();
      expect(await app.hour()).toEqual([]);

      world.polis.setNow(day(91, -4));
      const roundId = await newRound();
      expect(await app.hour()).toEqual([
        `${RoundMarkEvents.told.name} ${roundId}`,
      ]);
      expect(await app.hour()).toEqual([]);
    },
  );
});
