import { afterEach, describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { GuestCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { useTempDir } from 'dmg-core/testing';
import { seedWorldFixtures } from '../runners/bot/tests/worlds';
import callApp from './call-app';

/** Пользователь мира `core-education`: ментор потоков. */
const MENTOR = '44444444-4444-4444-4444-444444444444';
const STRANGER = 'deadbeef-dead-4bee-8eef-deadbeefdead';

/** Человек вне миров — для каталогов, которые фабрика отвергает. */
const PERSON = {
  uuid: STRANGER,
  name: 'Никита',
  telegramId: 1,
  createdAt: 1778676960000,
};
const OLD_PERSON = { ...PERSON, roles: ['ADMIN'] };

const dir = useTempDir('call-app-');

/** Фабрика над своим свежим миром: dev-мир `data/fixtures` меняется ручной проверкой. */
async function open() {
  await seedWorldFixtures({ targetDir: dir().path, force: true });
  return callApp(dir().path);
}

const trace = () =>
  Trace.fromRequest({
    requestId: crypto.randomUUID(),
    channel: { name: 'cli' },
  });

describe('фабрика ручного вызова: call-app', () => {
  test.each([
    {
      title: 'записи людей прежнего вида',
      files: { 'users/users.json': [OLD_PERSON], 'members/members.json': [] },
      says: 'прежнего вида — 1',
    },
    {
      title: 'файла участников нет',
      files: { 'users/users.json': [PERSON] },
      says: 'members/members.json',
    },
  ])(
    '$title — отказ, приложение не собрано, каталог прежний',
    async ({ files, says }) => {
      for (const [file, rows] of Object.entries(files)) {
        await Bun.write(dir().file(file), JSON.stringify(rows));
      }
      const before = readdirSync(dir().path, { recursive: true }).sort();

      await expect((async () => callApp(dir().path))()).rejects.toThrow(says);

      expect(readdirSync(dir().path, { recursive: true }).sort()).toEqual(
        before,
      );
    },
  );

  test('запрос UC по имени через api.dispatchByName — ok', async () => {
    const app = await open();
    const caller = await app.callers.resolve(MENTOR, trace());
    if (!caller.ok) throw new Error('ментор fixtures не найден');
    const res = await app.api.dispatchByName(
      'user',
      { uc: 'getUsersByIds', input: { userIds: [MENTOR] } },
      caller.value,
      trace(),
    );
    expect(res.ok).toBe(true);
  });

  test('команда из BotOnlyCommands — отказ до вызова UC', async () => {
    const app = await open();
    const caller = await app.callers.resolve(MENTOR, trace());
    if (!caller.ok) throw new Error('ментор fixtures не найден');
    const res = await app.api.dispatchByName(
      'stream',
      { uc: 'createStream', input: {} },
      caller.value,
      trace(),
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect((res.error as { code: string }).code).toBe('CALL_BOT_ONLY');
    expect(JSON.stringify(res.error)).toContain('stream.stream.created');
  });

  describe('люди в живом сервисе: задан USERS_URL', () => {
    /** Порт закрыт: команда, дошедшая до модуля, — «сервис недоступен». */
    const openLive = () => {
      process.env.USERS_URL = 'http://127.0.0.1:9';
      return open();
    };
    const refusalOf = async (module: string, uc: string, input: unknown) => {
      const app = await openLive();
      const res = await app.api.dispatchByName(
        module,
        { uc, input },
        new GuestCaller(),
        trace(),
      );
      return res.ok ? undefined : res.error;
    };

    afterEach(() => {
      delete process.env.USERS_URL;
    });

    test.each(['registerByTelegram', 'renameUser', 'setTimeZone', 'syncNick'])(
      'команда user.%s — отказ до вызова UC: каталог — копия, а люди живые',
      async (uc) => {
        expect(await refusalOf('user', uc, {})).toMatchObject({
          code: 'CALL_PEOPLE_IN_SERVICE',
          payload: { uc: `user.${uc}` },
        });
      },
    );

    test('чтение user и команда школы доходят до приложения', async () => {
      expect(
        await refusalOf('user', 'getUsersByIds', { userIds: [MENTOR] }),
      ).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
      expect(
        await refusalOf('member', 'grantRole', {
          userId: MENTOR,
          role: 'AUTHOR',
        }),
      ).toMatchObject({ code: 'UNAUTHORIZED' });
    });

    test('resolve при молчащем сервисе — его отказ, а не «пользователь не найден»', async () => {
      const app = await openLive();
      const res = await app.callers.resolve(MENTOR, trace());

      expect(res).toMatchObject({
        ok: false,
        error: { code: 'SERVICE_UNAVAILABLE' },
      });
    });
  });

  test('без USERS_URL команда user правит людей каталога', async () => {
    const app = await open();
    const caller = await app.callers.resolve(MENTOR, trace());
    if (!caller.ok) throw new Error('ментор fixtures не найден');
    const res = await app.api.dispatchByName(
      'user',
      { uc: 'renameUser', input: { name: 'Новое Имя' } },
      caller.value,
      trace(),
    );
    expect(res).toMatchObject({ ok: true, value: { name: 'Новое Имя' } });
  });

  test('POLIS_URL не берётся: каталог — копия, а polis живой', async () => {
    process.env.POLIS_URL = 'http://127.0.0.1:9';
    try {
      const app = await open();
      const res = await app.api.dispatchByName(
        'polis',
        { uc: 'listPolises', input: {} },
        new GuestCaller(),
        trace(),
      );
      // Ответ — примеры в памяти; по адресу из окружения был бы отказ
      expect(res).toMatchObject({ ok: true });
    } finally {
      delete process.env.POLIS_URL;
    }
  });

  test('resolve известного uuid — ok с пользователем', async () => {
    const app = await open();
    const res = await app.callers.resolve(MENTOR, trace());
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.value as { kind: string }).kind).toBe('user');
  });

  test('resolve неизвестного uuid — Err «пользователь не найден», а не гость', async () => {
    const app = await open();
    const res = await app.callers.resolve(STRANGER, trace());
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect((res.error as { code: string }).code).toBe('CALL_USER_NOT_FOUND');
  });

  test('resolve без uuid — гость, как у пакета', async () => {
    const app = await open();
    const res = await app.callers.resolve(undefined, trace());
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.value as { kind: string }).kind).toBe('guest');
  });
});
