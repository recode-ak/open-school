import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  MemberModuleDef,
  SetDirectChannelUcDef,
} from '@o-scl/domain/member/contract';
import {
  ListOwnStudentsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';

// Кнопка старого механизма в сообщении прошлой версии бота (П: замена экрана):
// нажатие в своём личном чате — «Кнопка устарела.» и главное меню новым
// сообщением; из кнопки ничего не исполняется, данные кнопки не пишутся в лог.
// Здесь — проводка заглушки в узел бота (`OpenSchoolBot.receive`).
// Граница: тексты — снимки, ветки — код заглушки: классы кодов, чужой чат и группа, отказ и сбой порта, повтор
// `update_id` — юнит `src/ui/stale-buttons.test.ts`; меню — снимки «Главного
// меню»; регистрация нового человека — `entry.e2e.test.ts`.

const ANDREY_TG = 1003; // «Андрей»: студент потока 2

const ANDREY_STUDENT = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';
/** Код старой кнопки подтверждения с uuid записи студента. */
const OLD_CODE = `stream:inactivity:drop-student-confirm:${ANDREY_STUDENT}`;

const STALE = 'Кнопка устарела.';
const MENU_HINT = 'Здесь — школа, курсы и учёба. Выбери раздел.';
const PAST_SCREEN = 'Экран прошлой жизни бота';
const PAST_BUTTON = 'Кнопка из прошлого';

/** Кнопки главного меню студента. */
const STUDENT_MENU = [
  '🏫 Школа',
  '📖 Курсы',
  '🎓 Моя учёба',
  '👤 Профиль',
  '❓ Помощь',
];

/** Каталоги мира, которые не данные домена: беседы, ссылки, лог операций, записи повторов, сессии прошлой жизни. */
const NOT_DOMAIN = new Set([
  'conversations',
  'links',
  'oplog',
  'replay',
  'bot',
]);

/** Файлы данных домена мира: путь → содержимое. */
async function domainFiles(dbDir: string): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const name of await readdir(dbDir, { recursive: true })) {
    if (NOT_DOMAIN.has(name.split(path.sep)[0] ?? '')) continue;
    const file = path.join(dbDir, name);
    if (!(await stat(file)).isFile()) continue;
    found[name] = await readFile(file, 'utf8');
  }
  return found;
}

describe('старая кнопка в личном чате: «Кнопка устарела.» и меню', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('stale-buttons');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Сообщение прошлой жизни бота с одной кнопкой `code`: так оно лежит в истории чата. */
  const plant = async (code: string) => {
    await world.telegram.sendMessage({
      chat_id: ANDREY_TG,
      text: PAST_SCREEN,
      reply_markup: {
        inline_keyboard: [[{ text: PAST_BUTTON, callback_data: code }]],
      },
    });
    return world.person('andrey').last();
  };

  const answers = () =>
    world.telegram.journal.filter(
      (call) => call.method === 'answerCallbackQuery',
    );

  test('подтверждение с uuid записи: один ответ, меню новым сообщением, домен не тронут, лог без данных', async () => {
    const person = world.person('andrey');
    // Первое личное обращение знакомого пишет признак `open` один раз;
    // здесь он уже стоит, чтобы сравнение данных домена оставалось строгим.
    expectOk(
      await world.core.app.apiApp.dispatch(
        MemberModuleDef,
        SetDirectChannelUcDef.command({ directChannel: 'open' }),
        await world.core.app.userByTelegramId(ANDREY_TG),
        testTrace(),
      ),
    );
    const old = await plant(OLD_CODE);
    // Первое чтение студентов заносит примеры участия и пишет их файл
    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        ListOwnStudentsUcDef.command({}),
        await world.core.app.userByTelegramId(ANDREY_TG),
        testTrace(),
      ),
    );
    const domain = await domainFiles(world.core.app.fixtures.dbDir);

    await world.receive(
      world.updates.press(ANDREY_TG, OLD_CODE, old.message_id),
    );

    expect(answers()).toHaveLength(1);
    expect(answers()[0]?.params).toMatchObject({ text: STALE });
    expect(person.lines()).toHaveLength(2);
    expect(person.last().message_id).not.toBe(old.message_id);
    expect(person.last().text).toContain(MENU_HINT);
    expect(person.labels()).toEqual(STUDENT_MENU);
    expect(person.lines()[0]).toEqual(old);
    expect(await domainFiles(world.core.app.fixtures.dbDir)).toEqual(domain);
    // Никому, кроме нажавшего: студент, чью запись называет код, ничего не получил.
    for (const call of world.telegram.journal) {
      if (call.method === 'sendMessage') {
        expect(call.params.chat_id).toBe(ANDREY_TG);
      }
    }
    const dump = JSON.stringify(world.core.logs);
    expect(dump).not.toContain(OLD_CODE);
    expect(dump).not.toContain(String(ANDREY_TG));
    expect(dump).not.toContain(ANDREY_STUDENT);
  });
});
