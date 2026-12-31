import { describe, expect, it } from 'bun:test';
import { BotCalls } from './bot-calls';

const ok = async () => ({ ok: true, result: true });
const made = () => {
  const kept: string[] = [];
  const calls = new BotCalls(ok, (line) => void kept.push(line));
  return { calls, kept, say: calls.side };
};

describe('BotCalls', () => {
  it('сообщения — людям и в группы; прочие вызовы — только по методам', async () => {
    const { calls, kept, say } = made();
    await say('sendMessage', { chat_id: 5, text: 'слово' });
    await say('sendMessage', { chat_id: '5' });
    await say('sendPhoto', { chat_id: 6 });
    await say('copyMessage', { chat_id: 7 });
    await say('forwardMessages', { chat_id: -100 });
    await say('sendChatAction', { chat_id: 8 });
    await say('setMyCommands', {});

    expect(calls.counts()).toEqual({
      ...{ toPeople: 4, people: 3, toGroups: 1 },
      methods: {
        ...{ sendMessage: 2, sendPhoto: 1, copyMessage: 1 },
        ...{ forwardMessages: 1, sendChatAction: 1, setMyCommands: 1 },
      },
    });
    expect(kept).toHaveLength(7);
    expect(kept[0]).toContain('слово');
  });

  it('контроль считается отдельно, а чужой чат в это время — нет', async () => {
    const { calls, say } = made();
    const asked = calls.watch(5);
    await say('sendMessage', { chat_id: 5, text: 'Привет' });
    await say('sendMessage', { chat_id: 6 });

    expect(asked()).toEqual(['Привет']);
    expect(calls.counts()).toMatchObject({
      ...{ toPeople: 1, people: 1, methods: { sendMessage: 1 } },
    });
  });
});
