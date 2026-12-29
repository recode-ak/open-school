import { afterEach, describe, expect, test } from 'bun:test';
import { useTempDir } from 'dmg-core/testing';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { TelegramStandIn } from './telegram-stand-in';

const tmp = useTempDir('telegram-stand-in-');
let telegram: TelegramStandIn | undefined;
afterEach(() => telegram?.stop());

/** Код в отдельном процессе: доверие к сертификату берётся из его окружения. */
const inProcess = async (env: Record<string, string>, code: string) => {
  const proc = Bun.spawn([process.execPath, '-e', code], {
    env,
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'ignore',
  });
  return (await new Response(proc.stdout).text()).trim();
};

describe('TelegramStandIn', () => {
  test('бот попадает к заменителю, прочие адреса закрыты и записаны', async () => {
    telegram = TelegramStandIn.start(tmp().path);
    const api = new MemoryBotApi();
    telegram.serve((method, params) => TelegramStandIn.of(api)(method, params));
    const said = await inProcess(
      telegram.env,
      `const res = await fetch('https://api.telegram.org/bot1:t/sendMessage', {
         method: 'POST',
         headers: { 'content-encoding': 'gzip' },
         body: Bun.gzipSync(JSON.stringify({ chat_id: 5, text: 'раз' })),
       });
       console.log((await res.json()).ok);
       await fetch('https://example.com/').then(
         (it) => console.log(it.status), () => console.log('закрыто'));`,
    );
    expect(said.split('\n')[0]).toBe('true');
    expect(said).not.toContain('200');
    expect(api.chat(5)[0]?.text).toBe('раз');
    expect(telegram.strangers).toEqual(['example.com:443']);
  });

  test('апдейт отдан — ждёт подтверждения следующим запросом', async () => {
    telegram = TelegramStandIn.start(tmp().path);
    telegram.push([new TestUpdates().text(5, 'раз')]);
    expect(telegram.pending).toBe(1);
    const poll = (offset: number) =>
      telegram?.perform('getUpdates', { offset }) as Promise<{
        result: { update_id: number }[];
      }>;
    const { result } = await poll(0);
    expect(result).toHaveLength(1);
    expect(telegram.pending).toBe(1);
    void poll((result[0]?.update_id ?? 0) + 1);
    expect(telegram.pending).toBe(0);
  });
});
