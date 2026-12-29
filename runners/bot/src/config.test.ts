import { describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { devTelegramIdOf, loadConfig, schoolListsOf } from './config';

describe('loadConfig', () => {
  const setValidEnv = () => {
    process.env.BOT_TOKEN = 'test-token';
    process.env.COMMUNITY_GROUP_URL = 'https://t.me/+comm';
    process.env.COMMUNITY_GROUP_ID = '-1003964284604';
    process.env.STUDENT_GROUP_INVITE = 'https://t.me/+stud';
    process.env.STUDENT_GROUP_ID = '-1003960918937';
    process.env.NODE_ENV = 'test';
    process.env.DB_DIR = './test-data';
  };

  test('валидный env загружается корректно', () => {
    const originalEnv = { ...process.env };
    setValidEnv();

    const config = loadConfig(process.env);

    expect(config.botToken).toBe('test-token');
    expect(config.communityGroupUrl).toBe('https://t.me/+comm');
    expect(config.communityGroupId).toBe(-1003964284604);
    expect(config.studentGroupInvite).toBe('https://t.me/+stud');
    expect(config.studentGroupId).toBe(-1003960918937);
    expect(config.mode).toBe('test');
    expect(config.dbDir).toBe('./test-data');

    process.env = originalEnv;
  });

  test("dbDir по умолчанию './data'", () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.DB_DIR;

    const config = loadConfig(process.env);

    expect(config.dbDir).toBe('./data');

    process.env = originalEnv;
  });

  test('ключ модели агента: без пробелов по краям; нет или пустой — агент выключен', () => {
    const env = {
      BOT_TOKEN: 'test-token',
      COMMUNITY_GROUP_URL: 'https://t.me/+comm',
      COMMUNITY_GROUP_ID: '-1',
      STUDENT_GROUP_INVITE: 'https://t.me/+stud',
      STUDENT_GROUP_ID: '-2',
      NODE_ENV: 'test',
    };
    const keyOf = (DEEPSEEK_API_KEY?: string) =>
      loadConfig({ ...env, DEEPSEEK_API_KEY }).deepseekApiKey;

    expect(keyOf(' sk-1\n')).toBe('sk-1');
    expect(keyOf()).toBeUndefined();
    expect(keyOf('  ')).toBeUndefined();
  });

  test('отсутствующий BOT_TOKEN выбрасывает ошибку', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.BOT_TOKEN;

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('отсутствующий COMMUNITY_GROUP_ID выбрасывает ошибку', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.COMMUNITY_GROUP_ID;

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('отсутствующий COMMUNITY_GROUP_URL выбрасывает ошибку', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.COMMUNITY_GROUP_URL;

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('отсутствующий STUDENT_GROUP_ID выбрасывает ошибку', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.STUDENT_GROUP_ID;

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('отсутствующий STUDENT_GROUP_INVITE выбрасывает ошибку', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.STUDENT_GROUP_INVITE;

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('отсутствующий NODE_ENV выбрасывает ошибку (дефолта нет)', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    delete process.env.NODE_ENV;

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('невалидный NODE_ENV выбрасывает ошибку', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    process.env.NODE_ENV = 'staging';

    expect(() => loadConfig(process.env)).toThrow();

    process.env = originalEnv;
  });

  test('NODE_ENV=production принимается', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    process.env.NODE_ENV = 'production';
    process.env.USERS_URL = 'http://127.0.0.1:9';
    process.env.POLIS_URL = 'http://127.0.0.1:9';
    process.env.FEED_URL = 'http://127.0.0.1:9';

    const config = loadConfig(process.env);
    expect(config.mode).toBe('production');

    process.env = originalEnv;
  });

  test('NODE_ENV=development принимается', () => {
    const originalEnv = { ...process.env };
    setValidEnv();
    process.env.NODE_ENV = 'development';

    const config = loadConfig(process.env);
    expect(config.mode).toBe('development');

    process.env = originalEnv;
  });

  test('окружение — параметр: глобальный process.env не читается', () => {
    const config = loadConfig({
      BOT_TOKEN: 'literal-token',
      COMMUNITY_GROUP_URL: 'https://t.me/+comm',
      COMMUNITY_GROUP_ID: '-1',
      STUDENT_GROUP_INVITE: 'https://t.me/+stud',
      STUDENT_GROUP_ID: '-2',
      NODE_ENV: 'test',
    });

    expect(config.botToken).toBe('literal-token');
    expect(config.dbDir).toBe('./data');
  });
});

describe.each([
  { name: 'USERS_URL', field: 'usersUrl' },
  { name: 'POLIS_URL', field: 'polisUrl' },
  { name: 'FEED_URL', field: 'feedUrl' },
] as const)('loadConfig: $name', ({ name, field }) => {
  const URL = 'http://127.0.0.1:4100';
  const base = {
    BOT_TOKEN: 'test-token',
    COMMUNITY_GROUP_URL: 'https://t.me/+comm',
    COMMUNITY_GROUP_ID: '-1',
    STUDENT_GROUP_INVITE: 'https://t.me/+stud',
    STUDENT_GROUP_ID: '-2',
  };
  const production = {
    ...base,
    NODE_ENV: 'production',
    USERS_URL: 'http://127.0.0.1:9',
    POLIS_URL: 'http://127.0.0.1:9',
    FEED_URL: 'http://127.0.0.1:9',
  };

  test.each([undefined, ''])(
    'production без адреса (%p) — отказ с именем переменной',
    (url) => {
      expect(() => loadConfig({ ...production, [name]: url })).toThrow(name);
    },
  );

  test('адрес читается в своё поле; вне production не обязателен', () => {
    expect(loadConfig({ ...production, [name]: URL })[field]).toBe(URL);
    expect(
      loadConfig({ ...base, NODE_ENV: 'development' })[field],
    ).toBeUndefined();
  });
});

describe('loadConfig: WEBHOOK_SECRET', () => {
  const base = {
    BOT_TOKEN: 'test-token',
    COMMUNITY_GROUP_URL: 'https://t.me/+comm',
    COMMUNITY_GROUP_ID: '-1',
    STUDENT_GROUP_INVITE: 'https://t.me/+stud',
    STUDENT_GROUP_ID: '-2',
    NODE_ENV: 'test',
  };

  test('секрет читается в webhookSecret', () => {
    const config = loadConfig({ ...base, WEBHOOK_SECRET: 'abc_DEF-123' });

    expect(config.webhookSecret).toBe('abc_DEF-123');
  });

  test('неверный формат — бросок, значения нет в сообщении', () => {
    const bad = 'плохой секрет с пробелом';
    let message = '';
    try {
      loadConfig({ ...base, WEBHOOK_SECRET: bad });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).not.toBe('');
    expect(message).not.toContain(bad);
  });

  test('слишком длинный секрет (257 знаков) — бросок', () => {
    expect(() =>
      loadConfig({ ...base, WEBHOOK_SECRET: 'a'.repeat(257) }),
    ).toThrow();
  });

  test('не задан или пуст — undefined', () => {
    expect(loadConfig(base).webhookSecret).toBeUndefined();
    expect(
      loadConfig({ ...base, WEBHOOK_SECRET: '' }).webhookSecret,
    ).toBeUndefined();
  });
});

describe('списки школы из окружения (ручная проверка вне production)', () => {
  const base = {
    BOT_TOKEN: 'test-token',
    COMMUNITY_GROUP_URL: 'https://t.me/+comm',
    COMMUNITY_GROUP_ID: '-1',
    STUDENT_GROUP_INVITE: 'https://t.me/+stud',
    STUDENT_GROUP_ID: '-2',
    NODE_ENV: 'development',
  };
  const MENTOR = '11111111-1111-4111-8111-111111111111';
  const ORGANIZER = '22222222-2222-4222-8222-222222222222';

  test('SCHOOL_MENTOR_IDS и SCHOOL_ORGANIZER_IDS — списки uuid через запятую', () => {
    const config = loadConfig({
      ...base,
      SCHOOL_MENTOR_IDS: ` ${MENTOR}, ${ORGANIZER} `,
      SCHOOL_ORGANIZER_IDS: ORGANIZER,
    });

    expect(schoolListsOf(config)).toEqual({
      mentors: [MENTOR, ORGANIZER],
      organizers: [ORGANIZER],
    });
  });

  test('не uuid в списке — бросок', () => {
    expect(() =>
      loadConfig({ ...base, SCHOOL_ORGANIZER_IDS: 'не-uuid' }),
    ).toThrow();
  });

  test('не заданы — списки TEST_SCHOOL, они же люди мира dev:fixtures', () => {
    expect(schoolListsOf(loadConfig(base))).toEqual({
      mentors: TEST_SCHOOL.mentors,
      organizers: TEST_SCHOOL.organizers,
    });
  });

  test('задан один список — второй из TEST_SCHOOL', () => {
    const config = loadConfig({ ...base, SCHOOL_ORGANIZER_IDS: MENTOR });

    expect(schoolListsOf(config)).toEqual({
      mentors: TEST_SCHOOL.mentors,
      organizers: [MENTOR],
    });
  });

  test('production — списков нет, даже если переменные заданы: права только из кода', () => {
    const config = loadConfig({
      ...base,
      NODE_ENV: 'production',
      USERS_URL: 'http://127.0.0.1:9',
      POLIS_URL: 'http://127.0.0.1:9',
      FEED_URL: 'http://127.0.0.1:9',
      SCHOOL_MENTOR_IDS: MENTOR,
      SCHOOL_ORGANIZER_IDS: ORGANIZER,
    });

    expect(schoolListsOf(config)).toBeUndefined();
  });
});

describe('dev-аккаунт (DEV_TELEGRAM_ID)', () => {
  const base = {
    BOT_TOKEN: 'test-token',
    COMMUNITY_GROUP_URL: 'https://t.me/+comm',
    COMMUNITY_GROUP_ID: '-1',
    STUDENT_GROUP_INVITE: 'https://t.me/+stud',
    STUDENT_GROUP_ID: '-2',
    DEV_TELEGRAM_ID: '999111',
  };

  test('вне production — id аккаунта; не задан — undefined', () => {
    const dev = { ...base, NODE_ENV: 'development' };
    expect(devTelegramIdOf(loadConfig(dev))).toBe(999_111);
    expect(
      devTelegramIdOf(loadConfig({ ...dev, DEV_TELEGRAM_ID: undefined })),
    ).toBeUndefined();
  });

  test('production — undefined, даже если переменная задана: подмены личности нет', () => {
    const config = loadConfig({
      ...base,
      NODE_ENV: 'production',
      USERS_URL: 'http://127.0.0.1:9',
      POLIS_URL: 'http://127.0.0.1:9',
      FEED_URL: 'http://127.0.0.1:9',
    });
    expect(devTelegramIdOf(config)).toBeUndefined();
  });
});
