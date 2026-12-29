import { describe, expect, test } from 'bun:test';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';
import { DevChat } from './dev-chat';

const DEV = 77;
const PEOPLE = {
  anna: { telegram: 1, name: 'Анна' },
  boris: { telegram: 2, name: 'Борис' },
};

const setup = () => {
  const api = new MemoryBotApi();
  return { api, chat: new DevChat(api, DEV, PEOPLE) };
};
const send = (chat: DevChat, text: string, extra = {}) =>
  chat.perform('sendMessage', { chat_id: DEV, text, ...extra }) as Promise<{
    result: { message_id: number };
  }>;

describe('DevChat', () => {
  test('сообщение персоне — в её чат, без пометки, с верными сущностями', async () => {
    const { api, chat } = setup();
    await send(chat, '→ Борис\nПривет', {
      entities: [{ type: 'bold', offset: 8, length: 6 }],
    });
    expect(api.chat(2)).toMatchObject([
      { text: 'Привет', entities: [{ type: 'bold', offset: 0, length: 6 }] },
    ]);
    expect(api.chat(1)).toEqual([]);
  });

  test('номера в dev-чате сквозные, правка попадает в сообщение персоны', async () => {
    const { api, chat } = setup();
    const first = await send(chat, '→ Анна\nраз');
    const second = await send(chat, '→ Борис\nдва');
    expect(second.result.message_id).not.toBe(first.result.message_id);
    await chat.perform('editMessageText', {
      chat_id: DEV,
      message_id: second.result.message_id,
      text: '→ Борис\nдва с половиной',
    });
    expect(api.chat(2)[0]?.text).toBe('два с половиной');
  });

  test('ответ самому dev остаётся в его чате', async () => {
    const { api, chat } = setup();
    await send(chat, 'Дальше ты — Анна');
    expect(api.chat(DEV)[0]?.text).toBe('Дальше ты — Анна');
  });

  test('слова персоны — от dev, смена персоны — командой и один раз', () => {
    const { chat } = setup();
    const updates = new TestUpdates();
    const texts = (update: unknown) =>
      chat.incoming(update).map((it) => (it as never as Text).message.text);
    type Text = { message: { text: string } };
    expect(texts(updates.text(1, 'раз'))).toEqual(['/persona anna', 'раз']);
    expect(texts(updates.text(1, 'два'))).toEqual(['два']);
    expect(texts(updates.text(2, 'три'))).toEqual(['/persona boris', 'три']);
    expect(chat.incoming(updates.text(1, 'я'))[1]).toMatchObject({
      message: { from: { id: DEV }, chat: { id: DEV } },
    });
  });

  test('нажатие персоны — на номер dev-чата, без смены персоны', async () => {
    const { chat } = setup();
    await send(chat, '→ Анна\nраз');
    const sent = await send(chat, '→ Борис\nдва');
    const press = new TestUpdates().press(2, 'data', 1);
    expect(chat.incoming(press)).toMatchObject([
      {
        callback_query: {
          id: press.callback_query.id,
          from: { id: DEV },
          message: {
            message_id: sent.result.message_id,
            chat: { id: DEV },
          },
        },
      },
    ]);
  });
});
