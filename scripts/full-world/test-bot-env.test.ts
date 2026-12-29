import { describe, expect, test } from 'bun:test';
import { TestBotEnv } from './test-bot-env';

const FULL = `
BOT_TOKEN="42:secret"
COMMUNITY_GROUP_URL=https://t.me/a
COMMUNITY_GROUP_ID=-1
STUDENT_GROUP_ID=-2
STUDENT_GROUP_INVITE=https://t.me/+b
DEV_TELEGRAM_ID=77
DEEPSEEK_API_KEY=чужое
USERS_URL=http://10.0.0.1
`;

describe('TestBotEnv', () => {
  test('берёт только своё: ключи и адреса соседей не проходят', () => {
    expect(TestBotEnv.parse(FULL)).toEqual({
      BOT_TOKEN: '42:secret',
      COMMUNITY_GROUP_URL: 'https://t.me/a',
      COMMUNITY_GROUP_ID: '-1',
      STUDENT_GROUP_ID: '-2',
      STUDENT_GROUP_INVITE: 'https://t.me/+b',
      DEV_TELEGRAM_ID: '77',
    });
  });

  test('чего нет — называет по именам, без значений', () => {
    const text = 'BOT_TOKEN=42:secret\nCOMMUNITY_GROUP_ID=-1';
    expect(() => TestBotEnv.parse(text)).toThrow(
      'нет: COMMUNITY_GROUP_URL, STUDENT_GROUP_ID, STUDENT_GROUP_INVITE, DEV_TELEGRAM_ID',
    );
    expect(() => TestBotEnv.parse(text)).not.toThrow('secret');
  });
});
