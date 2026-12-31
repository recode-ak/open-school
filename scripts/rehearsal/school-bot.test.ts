import { describe, expect, it } from 'bun:test';
import { SchoolBot } from './school-bot';

describe('SchoolBot', () => {
  it('окружение — ровно этот список: ни ключей, ни администраторов, ни прочих ботов', () => {
    const env = SchoolBot.envOf({
      dbDir: '/copy',
      polisUrl: 'http://127.0.0.1:4630',
      feedUrl: 'http://127.0.0.1:4631',
    });
    expect(env).toEqual({
      NODE_ENV: 'production',
      DB_DIR: '/copy',
      USERS_URL: 'http://127.0.0.1:9',
      POLIS_URL: 'http://127.0.0.1:4630',
      FEED_URL: 'http://127.0.0.1:4631',
      BOT_TOKEN: '1:rehearsal',
      COMMUNITY_GROUP_URL: 'https://t.me/rehearsal',
      COMMUNITY_GROUP_ID: '-1',
      STUDENT_GROUP_ID: '-2',
      STUDENT_GROUP_INVITE: 'https://t.me/+rehearsal',
    });
  });
});
