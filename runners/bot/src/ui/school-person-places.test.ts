import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { SetTimeZoneUcDef, UserModuleDef } from '@o-scl/domain/user/contract';
import { CoreErrors } from 'dmg-core';
import { expectOk, testTrace } from 'dmg-core/testing';
import { createTestApp, type TestApp } from '../../tests/helpers/test-app';
import { OPEN_SCHOOL_BOT_LOCALE } from './open-school-bot.const';
import { SchoolPersonPlaces } from './school-person-places';
import type { SchoolPersonPlacesSpec } from './school-person-places.types';

// Место личности на показ экрана: зона человека, если задана, иначе зона
// школы; язык один. Резолвер вызывающего — боевой, над фикстурами мира.

const PERSON_TG = 1001;
const PERSON_ZONE = 'Europe/Berlin';
const UNKNOWN_UUID = '00000000-0000-4000-8000-0000000000ff';

describe('SchoolPersonPlaces', () => {
  let app: TestApp;

  const places = () =>
    new SchoolPersonPlaces({
      callers: app.callers,
      timeZone: TEST_SCHOOL.timeZone,
      locale: OPEN_SCHOOL_BOT_LOCALE,
    });

  const personUuid = async () =>
    (await app.userByTelegramId(PERSON_TG)).user.uuid;

  beforeEach(async () => {
    app = await createTestApp('school-person-places');
  });

  afterEach(async () => {
    await app.cleanup();
  });

  test('у человека задана своя зона — место в его зоне', async () => {
    const actor = await app.userByTelegramId(PERSON_TG);
    expectOk(
      await app.apiApp.dispatch(
        UserModuleDef,
        SetTimeZoneUcDef.command({ timeZone: PERSON_ZONE }),
        actor,
        testTrace(),
      ),
    );

    expect(await places().place(await personUuid(), testTrace())).toEqual({
      locale: OPEN_SCHOOL_BOT_LOCALE,
      timeZone: PERSON_ZONE,
    });
  });

  test('зона не задана — зона школы', async () => {
    expect(await places().place(await personUuid(), testTrace())).toEqual({
      locale: OPEN_SCHOOL_BOT_LOCALE,
      timeZone: TEST_SCHOOL.timeZone,
    });
  });

  test('человека нет (гость) — зона школы, язык тот же', async () => {
    expect(await places().place(UNKNOWN_UUID, testTrace())).toEqual({
      locale: OPEN_SCHOOL_BOT_LOCALE,
      timeZone: TEST_SCHOOL.timeZone,
    });
  });

  test('человек недоступен — зона школы: отказ экрана даст его чтение, а не место', async () => {
    const silent = new SchoolPersonPlaces({
      callers: {
        resolve: async () =>
          CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' }),
      },
      timeZone: TEST_SCHOOL.timeZone,
      locale: OPEN_SCHOOL_BOT_LOCALE,
    });

    expect(await silent.place(UNKNOWN_UUID, testTrace())).toEqual({
      locale: OPEN_SCHOOL_BOT_LOCALE,
      timeZone: TEST_SCHOOL.timeZone,
    });
  });

  test('сбой резолвера идёт вверх: тот же сбой уронил бы и сборку экрана', async () => {
    const resolve = mock<SchoolPersonPlacesSpec['callers']['resolve']>(
      async () => {
        throw new TypeError('чтение недоступно');
      },
    );
    const broken = new SchoolPersonPlaces({
      callers: { resolve },
      timeZone: TEST_SCHOOL.timeZone,
      locale: OPEN_SCHOOL_BOT_LOCALE,
    });

    await expect(broken.place(UNKNOWN_UUID, testTrace())).rejects.toThrow(
      TypeError,
    );
  });
});
