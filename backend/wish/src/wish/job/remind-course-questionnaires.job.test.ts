import { beforeEach, describe, expect, it } from 'bun:test';
import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  COURSE_ROUND_TURN,
  type IsMovedRound,
  RemindCourseQuestionnairesJobDef,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish';
import { ok } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk } from 'dmg-core/testing';
import {
  ASKED,
  COURSE,
  CourseAnketaWorld,
  DAY,
  NOW,
  PERSON,
  progress,
  ROUND,
  SILENT,
  wish,
} from '../course-anketa.fixture';
import { RemindCourseQuestionnairesJob } from './remind-course-questionnaires.job';

// Ступени и отметки — в тестах `WishAr.remind`; здесь — кого и когда задание
// находит, и что ночью и при молчании polis оно ничего не меняет.

const HOUR = DAY / 24;
let world: CourseAnketaWorld;

/** Открыта давно, последний ответ — тогда. */
const silentSince = (lastSavedAt: number) =>
  world.polis.answer(ListRoundProgressUcDef, () =>
    ok({ items: [progress({ openedAt: NOW - 9 * DAY }, { lastSavedAt })] }),
  );

beforeEach(() => {
  world = new CourseAnketaWorld();
  world.wishes.seed(wish('pending', { roundId: ROUND }));
  silentSince(NOW - DAY);
});

const makeJob = (isMovedRound: IsMovedRound = () => false) =>
  new RemindCourseQuestionnairesJob(
    world.deps({ isMovedRound }),
    WishModuleDef,
  );
const run = async (job = makeJob()) =>
  expectOk(await job.handle(Trace.forJob(RemindCourseQuestionnairesJobDef)));
const REMINDED = {
  name: WishEvents.reminded.name,
  payload: { userId: PERSON, courseId: COURSE, questionnaireId: ASKED },
};

describe('RemindCourseQuestionnairesJob', () => {
  it('молчит сутки — одно напоминание, следующий прогон пуст', async () => {
    expect(await run()).toEqual({ processed: 1, failed: 0 });
    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(world.events()).toEqual([REMINDED]);
    expect(world.taskTurns.taken).toContain(COURSE_ROUND_TURN);
  });

  it('через неделю — второе', async () => {
    await run();
    world.ctx.setNow(NOW + 6 * DAY);
    await run();

    expect(world.events()).toEqual([REMINDED, REMINDED]);
  });

  it('ночью тихо и polis не спрашивают; в девять — напомнит', async () => {
    // 22:00 по школе, потом 9:00 следующего дня
    world.ctx.setNow(NOW + 10 * HOUR);
    await run();
    expect(world.asked()).toEqual([]);

    world.ctx.setNow(NOW + 21 * HOUR);
    await run();
    expect(world.events()).toEqual([REMINDED]);
  });

  it('ответил недавно — тихо, хотя открыта давно', async () => {
    silentSince(NOW - HOUR);

    expect(await run()).toEqual({ processed: 0, failed: 0 });
  });

  it('перенесённая анкета — тихо', async () => {
    await run(makeJob(({ askedId }) => askedId === ASKED));

    expect(world.events()).toEqual([]);
  });

  it('polis молчит — ничего, в журнале одна строка до его ответа', async () => {
    const job = makeJob();
    world.polis.answer(ListRoundProgressUcDef, SILENT);
    expect(await run(job)).toEqual({ processed: 0, failed: 0 });
    await run(job);
    expect(world.ctx.logs).toHaveLength(1);

    silentSince(NOW);
    await run(job);
    world.polis.answer(ListRoundProgressUcDef, SILENT);
    await run(job);
    expect(world.ctx.logs).toHaveLength(2);
  });
});
