import { afterEach, describe, expect, test } from 'bun:test';
import { useTempDir } from 'dmg-core/testing';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { Outbound } from './outbound';
import { TelegramStandIn } from './telegram-stand-in';

const tmp = useTempDir('telegram-stand-in-');
let telegram: TelegramStandIn | undefined;
const outbound = new Outbound();
afterEach(() => {
  telegram?.stop();
  outbound.stop();
});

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
  test('бот попадает к заменителю, и это не выход в сеть', async () => {
    telegram = TelegramStandIn.start(tmp().path);
    const api = new MemoryBotApi();
    telegram.serve((method, params) => TelegramStandIn.of(api)(method, params));
    const said = await inProcess(
      { ...outbound.env('bot', telegram.route), ...telegram.env },
      `const res = await fetch('https://api.telegram.org/bot1:t/sendMessage', {
         method: 'POST',
         headers: { 'content-encoding': 'gzip' },
         body: Bun.gzipSync(JSON.stringify({ chat_id: 5, text: 'раз' })),
       });
       console.log((await res.json()).ok);`,
    );
    expect(said).toBe('true');
    expect(api.chat(5)[0]?.text).toBe('раз');
    expect(outbound.attempts.size).toBe(0);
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

  test('номера апдейтов — после названного: прежние бот уже видел', async () => {
    telegram = TelegramStandIn.start(tmp().path, 700);
    telegram.push([new TestUpdates().text(5, 'раз')]);
    const got = await telegram.perform('getUpdates', { offset: 0 });
    expect(got).toMatchObject({ result: [{ update_id: 701 }] });
  });
});
