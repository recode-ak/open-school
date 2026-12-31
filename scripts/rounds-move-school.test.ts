import { afterEach, describe, expect, it } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { TestOpenSchoolApp } from '@o-scl/assembly/testing';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  FinishCourseQuestionnaireUcDef,
  RemindCourseQuestionnairesJobDef,
  SyncCourseRoundsJobDef,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { UserCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectOk, testTrace, testUuid, useTempDir } from 'dmg-core/testing';
import { MovedWorld } from './rounds-move/moved-world.test-kit';
import {
  COURSE,
  person,
  SCHOOL_POLIS,
} from './rounds-move/rounds-move.test-kit';

// Школа на перенесённых данных: `export` → перенос polis → `check` → `mark` →
// боевая сборка с тем же polis по HTTP. И она же после возврата.

const dir = useTempDir('rounds-move-school-');
const DAY = 86_400_000;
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
