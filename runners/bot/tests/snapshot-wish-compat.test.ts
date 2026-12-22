import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OPEN_SCHOOL_BOT_CONVERSATIONS } from '../src/ui/open-school-bot.const';
import { OpenSchoolWorld } from './helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from './helpers/open-school-world.types';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from './worlds';

// Снимок беседы, записанный до переработки анкеты: экран желания курса с
// кнопкой «▶️ Продолжить анкету» и желание, которое ждёт анкету, а открытой
// анкеты у человека в новом виде нет. Нажатие не бросает и не открывает
// чужую анкету: беседа перечитывает экран — «Экран обновился.» и свежий вид
// на том же сообщении, кнопки «Продолжить анкету» там нет.

const GUEST_TG = 1001;
const GUEST_UUID = '11111111-1111-1111-1111-111111111111';
/** Курс с анкетой из трёх вопросов: у Гостя желание на него ждёт анкету. */
const POOL_COURSE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const WISH_AT = Date.UTC(2026, 8, 20, 12, 0, 0);
const RESUME = '▶️ Продолжить анкету';
const CANCEL_WISH = '🗑️ Отменить желание';
const OLD_TEXT = '🎯 Желание на курс ждёт анкету.';

const PENDING: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'snapshot-wish-compat',
  description: 'core-education с желанием Гостя, ждущим анкету',
  wishes: [
    {
      uuid: 'aa000001-0000-4000-8000-000000000001',
      userId: GUEST_UUID,
      target: { kind: 'course', courseId: POOL_COURSE_ID },
      status: 'pending',
      createdAt: WISH_AT,
      updatedAt: WISH_AT,
      version: 0,
    },
  ],
};

/** Снимок беседы с экраном желания до переработки: ссылки `q1`, `q2` на «Продолжить» и «Отменить». */
const OLD_SNAPSHOT = {
  version: 2,
  person: GUEST_UUID,
  serial: 1,
  refs: [
    {
      ref: 'q1',
      kind: 'action',
      screen: 1,
      revision: 1,
      action: 'questionnaire',
      label: RESUME,
    },
    {
      ref: 'q2',
      kind: 'action',
      screen: 1,
      revision: 1,
      action: 'cancel',
      label: CANCEL_WISH,
    },
  ],
  seen: [],
  screen: {
    serial: 1,
    instance: {
      address: {
        screen: 'openSchoolUi/courses/courseWish',
        params: { courseId: POOL_COURSE_ID },
      },
      revision: 1,
    },
    shown: 'a'.repeat(64),
    page: 0,
    handles: ['1'],
    latest: true,
    message: {
      kind: 'text',
      text: [{ text: OLD_TEXT, styles: [] }],
      options: [
        { ref: 'q1', label: RESUME },
        { ref: 'q2', label: CANCEL_WISH },
      ],
    },
  },
  path: [],
};

/** Файлы каталога анкет мира: путь → есть; каталога нет — пусто. */
async function questionnaireFiles(world: SchoolWorld): Promise<string[]> {
  const dir = join(world.core.app.fixtures.dbDir, 'questionnaires');
  return existsSync(dir) ? await readdir(dir, { recursive: true }) : [];
}

describe('снимок экрана желания до переработки анкеты', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('snapshot-wish-compat', {
      world: PENDING,
    });
    await world.telegram.sendMessage({
      chat_id: GUEST_TG,
      text: OLD_TEXT,
      reply_markup: {
        inline_keyboard: [
          [{ text: RESUME, callback_data: 'q1' }],
          [{ text: CANCEL_WISH, callback_data: 'q2' }],
        ],
      },
    });
    const conversations = join(
      world.core.app.fixtures.dbDir,
      OPEN_SCHOOL_BOT_CONVERSATIONS,
    );
    await mkdir(conversations, { recursive: true });
    const file = createHash('sha256').update(String(GUEST_TG)).digest('hex');
    await writeFile(
      join(conversations, `${file}.json`),
      JSON.stringify(OLD_SNAPSHOT),
    );
    await world.restart();
    guest = world.person('guest');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«▶️ Продолжить анкету» без открытой анкеты — не бросает: «Экран обновился.» на том же сообщении, кнопки нет, анкета не открыта', async () => {
    const before = await questionnaireFiles(world);

    await guest.press(RESUME);

    expect(guest.lines()).toHaveLength(1);
    expect(guest.last().edits).toBe(1);
    expect(guest.last().text).toContain('Экран обновился.');
    expect(
      guest
        .last()
        .keyboard.flat()
        .map((button) => button.text),
    ).not.toContain(RESUME);
    expect(await questionnaireFiles(world)).toEqual(before);
    expect(
      world.core.logs.filter((r) => r.level === 'warn' || r.level === 'error'),
    ).toEqual([]);
  });
});
