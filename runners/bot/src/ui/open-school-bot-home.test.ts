import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { HomeMenuScreenDef, OpenSchoolUiSetDef } from '@o-scl/ui';
import type { RenderContext } from 'dmg-ui';
import { ExamplePreview } from 'dmg-ui/testing';
import { OpenSchoolWorld } from '../../tests/helpers/open-school-world';
import type { SchoolWorld } from '../../tests/helpers/open-school-world.types';
import { TelegramSnapshotRenderer } from '../../tests/helpers/telegram-snapshot-renderer';
import { OpenSchoolBotCodes } from './open-school-bot-codes';
import { OpenSchoolBotViews } from './open-school-bot-views';

// Главное меню в беседе. Снимки примеров по составам людей: роль задаёт
// `context.subject` (доступность «Менторинга» читается с субъекта). Мир
// `core-education` на боевой сборке: что видит гость, студент и ментор
// после `/start`, «❓ Помощь» — справка беседы пакета, как `/help`, сбой чтения записей
// скрывает только «Моя учёба». Дверь «👤 Профиль» — у
// всех, перед «❓ Помощь»; состав дверей по ролям (в том числе админа) —
// `home-menu.scode.test.ts`, здесь — боевой путь прав.

const baseContext: RenderContext = {
  locale: 'ru-RU',
  timeZone: TEST_SCHOOL.timeZone,
  delegate: false,
  readOnly: false,
};

/** Поддельный субъект: то, что меню читает у человека; настоящий — боевой путь мирового теста. */
const subjectOf = (mentor: boolean) => ({
  isSchoolMentor: () => mentor,
  isAdmin: () => false,
  view: () => ({ name: 'Алия' }),
});

const preview = (subject: ReturnType<typeof subjectOf> | undefined) =>
  new ExamplePreview({
    set: OpenSchoolUiSetDef,
    codes: OpenSchoolBotCodes.ofSet(TEST_SCHOOL),
    renderer: new TelegramSnapshotRenderer(OpenSchoolBotViews.ofSet(), {
      back: false,
    }),
    context: { ...baseContext, subject },
  });

describe('снимки примеров «Главного меню» по составам', () => {
  test('гость', async () => {
    expect(
      await preview(subjectOf(false)).screen(HomeMenuScreenDef, 'guest'),
    ).toMatchSnapshot();
  });

  test('студент', async () => {
    expect(
      await preview(subjectOf(false)).screen(HomeMenuScreenDef, 'student'),
    ).toMatchSnapshot();
  });

  test('ментор школы', async () => {
    expect(
      await preview(subjectOf(true)).screen(HomeMenuScreenDef, 'guest'),
    ).toMatchSnapshot();
  });

  test('студент-ментор', async () => {
    expect(
      await preview(subjectOf(true)).screen(HomeMenuScreenDef, 'student'),
    ).toMatchSnapshot();
  });

  test('субъекта нет', async () => {
    expect(
      await preview(undefined).screen(HomeMenuScreenDef, 'anonymous'),
    ).toMatchSnapshot();
  });

  test('организатор с делами — «📋 Мои задачи (3)»', async () => {
    expect(
      await preview(subjectOf(true)).screen(HomeMenuScreenDef, 'organizer'),
    ).toMatchSnapshot();
  });

  test('имя не указано', async () => {
    expect(
      await preview(subjectOf(false)).screen(HomeMenuScreenDef, 'nameMissing'),
    ).toMatchSnapshot();
  });
});

describe('«Главное меню» на Telegram', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('home-menu-story');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test.each([
    [
      'студент',
      'andrey',
      ['🏫 Школа', '📖 Курсы', '🎓 Моя учёба', '👤 Профиль', '❓ Помощь'],
    ],
    [
      'ментор школы',
      'dev',
      ['🏫 Школа', '📖 Курсы', '🛠️ Менторинг', '👤 Профиль', '❓ Помощь'],
    ],
  ])(
    '/start — меню: %s видит свои кнопки по порядку',
    async (_title, key, labels) => {
      const person = world.person(key);

      await person.say('/start');

      expect(person.labels()).toEqual(labels);
    },
  );

  test('«❓ Помощь» — как /help: одно новое сообщение справки беседы с разделами, меню не правится; снимок справки', async () => {
    const person = world.person('andrey');
    await person.say('/start');
    await person.say('/help');
    const byCommand = person.place();
    await person.press('Вернуться');
    const menu = person.place();
    const before = OpenSchoolWorld.calls(world, person).length;

    await person.press('❓ Помощь');

    expect(
      OpenSchoolWorld.calls(world, person)
        .slice(before)
        .map((call) => call.method),
    ).toEqual(['sendMessage']);
    const help = person.place();
    expect(help.message_id).not.toBe(menu.message_id);
    expect(help.text).toBe(byCommand.text);
    expect(person.labels()).toEqual(
      byCommand.keyboard.flatMap((row) => row.map((button) => button.text)),
    );
    expect({ text: help.text, buttons: person.labels() }).toMatchSnapshot();
  });

  test('справка из меню — снимок разделов: тексты пакета видны школе при подъёме; «Команды» называет /start — вход в меню (`ConversationsSpec.start`)', async () => {
    const person = world.person('andrey');
    await person.say('/start');
    await person.press('❓ Помощь');
    const sections = person.labels().filter((label) => label !== 'Вернуться');

    const texts: Record<string, string> = {};
    for (const section of sections) {
      await person.press(section);
      texts[section] = person.place().text;
      await person.press('К справке');
    }

    expect(texts).toMatchSnapshot();
  });

  test('«❓ Помощь» → «Вернуться» — главное меню последним сообщением', async () => {
    const person = world.person('andrey');
    await person.say('/start');
    const menu = person.place();

    await person.press('❓ Помощь');
    const help = person.place();
    const before = OpenSchoolWorld.calls(world, person).length;
    await person.press('Вернуться');

    expect(
      OpenSchoolWorld.calls(world, person).slice(before).at(-1)?.method,
    ).toBe('sendMessage');
    expect(person.last().message_id).toBeGreaterThan(help.message_id);
    expect(person.place().message_id).toBe(person.last().message_id);
    expect(person.place().text).toBe(menu.text);
    expect(person.labels()).toEqual(
      menu.keyboard.flatMap((row) => row.map((button) => button.text)),
    );
  });

  test('сбой порта чтения записей: «Моя учёба» скрыта, остальное на месте; дефекта нет', async () => {
    const api = world.core.app.apiApp;
    const original = api.dispatchByName.bind(api);
    spyOn(api, 'dispatchByName').mockImplementation(
      (module, command, ...rest) => {
        if (command.uc === 'listOwnStudents')
          throw new Error('порт недоступен');
        return original(module, command, ...rest);
      },
    );
    const person = world.person('andrey');

    await person.say('/start');

    expect(person.labels()).toEqual([
      '🏫 Школа',
      '📖 Курсы',
      '👤 Профиль',
      '❓ Помощь',
    ]);
    expect(world.observer.kinds()).not.toContain('defect');
  });
});
