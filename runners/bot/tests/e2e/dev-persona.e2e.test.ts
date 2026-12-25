import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OPEN_SCHOOL_BOT_CONVERSATIONS } from '../../src/ui/open-school-bot.const';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Dev-режим «театр одного актёра» (`DevMode`) на боевой сборке бота: игра за
// персону в dev-чате, порядок апдейтов, чужой апдейт от имени персоны, часы
// приложения. Правила подмены и формы `/clock` — тесты `dmg-ui`, хранение
// сдвига — `runners/bot/scripts/dev-mode.test.ts`.

const DEV_TG = 999_111;
const HUB_TITLE = `🏫 ${TEST_SCHOOL.name}`;
const MENU_HINT = 'Здесь — школа, курсы и учёба. Выбери раздел.';

/** `/start` и «🏫 Школа» меню беседы; возвращает меню до нажатия. */
async function enterSchool(person: SchoolPerson): Promise<BotChatLine> {
  await person.say('/start');
  const menu = person.last();
  await person.press('🏫 Школа');
  return menu;
}

describe('dev-чат: подмена личности и команды панели', () => {
  let world: SchoolWorld;
  let dev: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('dev-persona', {
      dev: DEV_TG,
      guests: { player: { telegram: DEV_TG, name: 'Игрок' } },
    });
    dev = world.person('player');
  });

  /** Файл беседы человека мира. */
  const conversationOf = (key: string) => {
    const file = createHash('sha256')
      .update(String(world.person(key).data.telegram))
      .digest('hex');
    const { dbDir } = world.core.app.fixtures;
    return join(dbDir, OPEN_SCHOOL_BOT_CONVERSATIONS, `${file}.json`);
  };

  afterEach(async () => {
    await world.cleanup();
  });

  test('до /persona ты — сам собой: пометки адресата нет, люди мира не тронуты', async () => {
    await dev.say('/start');

    expect(dev.last().text).toContain(MENU_HINT);
    expect(dev.last().text).not.toContain('→ ');
    expect(existsSync(conversationOf('dev'))).toBe(false);
  });

  test('за персону: хаб и меню — в dev-чате с её именем, беседа ведётся по персоне', async () => {
    await dev.say('/persona dev');
    await enterSchool(dev);
    expect(dev.last().text).toStartWith('→ Алексей\n');
    expect(dev.last().text).toContain(HUB_TITLE);
    await dev.press('↩️ Главное меню');

    expect(dev.last().text).toContain(MENU_HINT);
    expect(world.person('dev').lines()).toEqual([]);
    expect(existsSync(conversationOf('dev'))).toBe(true);
  });

  test('апдейт с id персоны не от dev-аккаунта до беседы не доходит', async () => {
    await world.person('marina').say('/start');

    expect(
      world.telegram.journal.filter((c) => c.method === 'sendMessage'),
    ).toEqual([]);
    expect(existsSync(conversationOf('marina'))).toBe(false);
  });

  test('/clock двигает часы приложения и догоняет задания: задачи людей приходят в dev-чат', async () => {
    const before = world.core.app.now();

    await dev.say('/clock +2d');

    expect(world.core.app.now()).toBe(before + 2 * 24 * 60 * 60_000);
    const texts = dev.lines().map((line) => line.text);
    expect(texts.some((text) => text.includes('сдвиг +2 д'))).toBe(true);
    expect(texts.some((text) => text.startsWith('→ '))).toBe(true);
  });

  test('/persona не ждёт ответа на нажатие: ответ приходит прежней персоне, дальше пишет новая', async () => {
    await dev.say('/persona dev');
    await enterSchool(dev);
    const { telegram } = world;
    const before = telegram.journal.length;
    const release = telegram.holdOn('editMessageText');
    const texts = (method: string) =>
      telegram.journal
        .slice(before)
        .flatMap((c) =>
          c.method === method && 'text' in c.params ? [c.params.text] : [],
        );

    const pressing = dev.press('💬 Отзывы');
    // Правка нажатия дошла до порта и ждёт: беседа ещё занята.
    await telegram.reached(() => texts('editMessageText').length === 1);
    const switching = dev.say('/persona marina');
    try {
      await telegram.reached(() =>
        texts('sendMessage').some((text) =>
          text?.includes('Дальше ты — Марина'),
        ),
      );
    } finally {
      release();
    }
    await Promise.all([pressing, switching]);

    expect(texts('editMessageText')).toEqual([
      expect.stringMatching(/^→ Алексей\n/),
    ]);
    expect(existsSync(conversationOf('marina'))).toBe(false);

    await dev.say('/start');
    expect(dev.last().text).toStartWith('→ Марина\n');
    expect(existsSync(conversationOf('marina'))).toBe(true);
  });
});
