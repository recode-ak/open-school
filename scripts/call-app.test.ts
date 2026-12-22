import { describe, expect, test } from 'bun:test';
import { Trace } from 'dmg-core/app';
import { useTempDir } from 'dmg-core/testing';
import { seedWorldFixtures } from '../runners/bot/tests/worlds';
import callApp from './call-app';

/** Пользователь мира `core-education`: ментор потоков. */
const MENTOR = '44444444-4444-4444-4444-444444444444';
const STRANGER = 'deadbeef-dead-4bee-8eef-deadbeefdead';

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
  test('запрос UC по имени через api.dispatchByName — ok', async () => {
    const app = await open();
    const caller = await app.callers.resolve(MENTOR, trace());
    if (!caller.ok) throw new Error('ментор fixtures не найден');
    const res = await app.api.dispatchByName(
      'user',
      { uc: 'getMyAccount', input: {} },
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
