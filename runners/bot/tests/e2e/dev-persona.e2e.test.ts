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

// Dev-режим «театр одного актёра» на боевой сборке бота:
// - С (dev-персона): апдейты dev-чата получают автора и чат текущей персоны,
//   ответы беседы — в dev-чат, беседа ведётся от персоны;
// - С (порядок апдейтов): `/persona` ждёт, пока беседа того же чата ответит.
// Граница: тексты — снимки, ветки — код; команды панели (`/persona`, список
// ролей), подмена в группах,
// `/log_level` по персоне — `runners/bot/scripts/dev-persona.test.ts`,
// `src/ui/update-dispatcher.test.ts`, `src/infra/log-level-command.test.ts`.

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

  afterEach(async () => {
    await world.cleanup();
  });

  test('персона по умолчанию: хаб и меню беседы — в dev-чате, беседа ведётся по персоне', async () => {
    const persona = world.person('dev');

    await enterSchool(dev);
    expect(dev.last().text).toContain(HUB_TITLE);
    await dev.press('↩️ Главное меню');

    expect(dev.last().text).toContain(MENU_HINT);
    expect(persona.lines()).toEqual([]);
    const file = createHash('sha256')
      .update(String(persona.data.telegram))
      .digest('hex');
    const conversations = join(
      world.core.app.fixtures.dbDir,
      OPEN_SCHOOL_BOT_CONVERSATIONS,
    );
    expect(existsSync(join(conversations, `${file}.json`))).toBe(true);
  });

  test('порядок: /persona ждёт, пока беседа того же чата ответит на нажатие', async () => {
    await enterSchool(dev);
    const { telegram } = world;
    const before = telegram.journal.length;
    const release = telegram.holdOn('editMessageText');

    const pressing = dev.press('💬 Отзывы');
    // Правка нажатия дошла до порта и ждёт: беседа ещё занята.
    await telegram.reached((journal) =>
      journal.slice(before).some((c) => c.method === 'editMessageText'),
    );
    const switching = dev.say('/persona marina');
    release();
    await Promise.all([pressing, switching]);

    const { journal } = telegram;
    const answered = journal.findLastIndex(
      (c) => c.method === 'answerCallbackQuery',
    );
    const switched = journal.findIndex(
      (c) =>
        c.method === 'sendMessage' &&
        c.params.chat_id === DEV_TG &&
        c.params.text.includes('Теперь ты — Марина'),
    );
    expect(switched).toBeGreaterThan(answered);
  });
});
