import { beforeEach, describe, expect, it } from 'bun:test';
import { UserModuleDef } from '@o-scl/domain/user/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { SetTimeZoneUc } from './set-time-zone.uc';
import {
  asSystem,
  MEMBER_ID,
  makeEnv,
  REQ,
  selfCaller,
  T1,
} from './user-uc.fixture';

// Проводка: субъект из вызова, ветки Ar — в `user.ar.test.ts`. Приведение
// регистра зоны — тест `TimeZoneVo` в kernel.

let env: ReturnType<typeof makeEnv>;
const uc = () => new SetTimeZoneUc(env.deps, UserModuleDef);

beforeEach(() => {
  env = makeEnv();
});

describe('SetTimeZoneUc', () => {
  it('человек задаёт зону: UserView, запись сохранена', async () => {
    const self = env.seedSelf();

    const view = expectOk(
      await uc().handle({ timeZone: 'Asia/Oral' }, self, REQ),
    );

    expect(view.timeZone).toBe('Asia/Oral');
    expect(env.stored(MEMBER_ID)).toMatchObject({
      timeZone: 'Asia/Oral',
      updatedAt: T1,
      version: 1,
    });
  });

  it('вход без зоны — сброс: ключа timeZone в записи нет', async () => {
    const self = env.seedSelf({ timeZone: 'Asia/Oral' });

    expectOk(await uc().handle({}, self, REQ));

    expect('timeZone' in env.stored(MEMBER_ID)).toBe(false);
    expect(env.stored(MEMBER_ID).version).toBe(1);
  });

  it('та же зона — записи нет', async () => {
    const self = env.seedSelf({ timeZone: 'Asia/Oral' });

    expectOk(await uc().handle({ timeZone: 'Asia/Oral' }, self, REQ));

    expect(env.users.saved).toEqual([]);
  });

  it('записи субъекта нет — USER_NOT_FOUND с его uuid', async () => {
    const error = expectErr(
      await uc().handle({ timeZone: 'Asia/Oral' }, selfCaller(), REQ),
      'USER_NOT_FOUND',
    );

    expect(error.payload).toEqual({ uuid: MEMBER_ID });
  });

  it('система без человека — UNAUTHORIZED, записи нет', async () => {
    expectErr(
      await uc().handle({ timeZone: 'Asia/Oral' }, asSystem, REQ),
      'UNAUTHORIZED',
    );

    expect(env.users.saved).toEqual([]);
  });
});
