import { describe, expect, test } from 'bun:test';
import { MovedBot } from './moved-bot';

const moved = new MovedBot({ username: 'open_school_bot' });
const personal = { id: 42, type: 'private' };

describe('MovedBot — старый бот отвечает «переехал»', () => {
  test('сообщение в личке — ответ в тот же чат: новый бот, причина, кнопка-ссылка', () => {
    const reply = moved.reply({ message: { chat: personal, text: 'привет' } });

    expect(reply?.chatId).toBe(42);
    expect(reply?.text).toContain('@open_school_bot');
    expect(reply?.text).toContain('Open School');
    expect(reply?.button.url).toBe('https://t.me/open_school_bot');
    expect(reply?.press).toBeUndefined();
  });

  test('текст не обещает, что старый бот молчит: важное он ещё пересылает (п19)', () => {
    const reply = moved.reply({ message: { chat: personal, text: 'привет' } });

    expect(reply?.text).not.toContain('приходят только туда');
    expect(reply?.text).toContain(
      'Важное я пока перешлю и сюда, но ответить можно только там.',
    );
  });

  test('старая ссылка на экран — та же ссылка нового бота', () => {
    const reply = moved.reply({
      message: { chat: personal, text: '/start courses' },
    });

    expect(reply?.button.url).toBe(
      'https://t.me/open_school_bot?start=courses',
    );
  });

  test('ключ ссылки не по формату Telegram — ссылка без ключа', () => {
    const reply = moved.reply({
      message: { chat: personal, text: '/start ../что-то' },
    });

    expect(reply?.button.url).toBe('https://t.me/open_school_bot');
  });

  test('исправленное сообщение в личке — тоже ответ', () => {
    const reply = moved.reply({ edited_message: { chat: personal } });

    expect(reply?.chatId).toBe(42);
  });

  test('нажатие кнопки старого сообщения — ответ на нажатие и сообщение в личку нажавшему', () => {
    const reply = moved.reply({
      callback_query: { id: 'press-1', from: { id: 7 } },
    });

    expect(reply?.chatId).toBe(7);
    expect(reply?.press?.id).toBe('press-1');
    expect(reply?.press?.notice).toContain('@open_school_bot');
  });

  test('сообщение в группе — молчит', () => {
    const reply = moved.reply({
      message: { chat: { id: -100, type: 'supergroup' }, text: 'всем привет' },
    });

    expect(reply).toBeUndefined();
  });

  test('апдейт без сообщения и нажатия — молчит', () => {
    expect(moved.reply({})).toBeUndefined();
  });
});

describe('MovedBot — сообщение рассылки', () => {
  test('тот же текст, что в ответе, кнопка — на новый бот без ключа', () => {
    const reply = moved.reply({ message: { chat: personal, text: 'привет' } });
    const announcement = moved.announcement(42);

    expect(announcement).toEqual({
      chatId: 42,
      text: reply?.text ?? '',
      button: {
        text: 'Открыть новый бот',
        url: 'https://t.me/open_school_bot',
      },
    });
  });
});
