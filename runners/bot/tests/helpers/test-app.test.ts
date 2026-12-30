import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
  CreateCourseWishUcDef,
  RemindCourseQuestionnairesJobDef,
  WishEvents,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { createTestApp, type TestApp, worldAnchor } from './test-app';

const DAY = 24 * 60 * 60 * 1000;
/** Курс с анкетой. */
const COURSE = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

describe('createTestApp: порт часов', () => {
  let app: TestApp;
  let time = worldAnchor().getTime();

  beforeAll(async () => {
    app = await createTestApp('test-app-clock', undefined, {
      clock: () => time,
    });
  });

  afterAll(async () => {
    await app.cleanup();
  });

  test('часы переведены на сутки — задание напоминает о начатой анкете', async () => {
    const events: string[] = [];
    const unsubscribe = app.eventBus.subscribe(
      WishEvents.reminded,
      async ({ name }) => {
        events.push(name);
      },
    );
    const remind = async () => {
      const job = RemindCourseQuestionnairesJobDef;
      expectOk(await app.runJob(WishModuleDef, job));
      await app.bus.delivered();
    };
    expectOk(
      await app.apiApp.dispatch(
        WishModuleDef,
        CreateCourseWishUcDef.command({ courseId: COURSE }),
        await app.userByTelegramId(1007),
        testTrace(),
      ),
    );

    await remind();
    expect(events).toEqual([]);

    time += DAY;
    await remind();
    unsubscribe();
    expect(events).toEqual([WishEvents.reminded.name]);
  });
});
