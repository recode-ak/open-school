import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { OpenSchoolWorld } from '../../tests/helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../../tests/helpers/open-school-world.types';

// Сценарий экранов школы на порте Bot API: апдейты
// Telegram через `TelegramUpdates` в узел бесед `openSchoolBot` на
// `MemoryBotApi`, домен — боевая сборка над миром `core-education` (в нём
// три отзыва студентов о менторах в потоках школы). Проверки — в терминах
// Telegram: текст, сущности, кнопки, правка на месте. Вход `start` — главное
// меню, хаб школы открывается из него кнопкой «🏫 Школа» правкой того же
// сообщения. Листание отзывов, «Инфо» и «Назад» из отзывов — `frontend/school`
// (`*.scode.test.ts`, снимки) и `conversation-path.test.ts` пакета `dmg-ui`.

const HUB_TITLE = `🏫 ${TEST_SCHOOL.name}`;

/** `/start` → главное меню → «🏫 Школа»: хаб правкой сообщения меню. */
const openHub = async (person: SchoolPerson): Promise<void> => {
  await person.say('/start');
  await person.press('🏫 Школа');
};

describe('экраны школы на Telegram', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('school-screens-story');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('/start → «🏫 Школа» — хаб: правка сообщения меню без ссылки на сообщество, кнопка «Сообщество» и кнопки разделов', async () => {
    const person = world.person('guest');

    await openHub(person);

    const sent = OpenSchoolWorld.calls(world, person).filter(
      (call) => call.method === 'sendMessage',
    );
    expect(sent).toHaveLength(1);
    const hub = OpenSchoolWorld.calls(world, person).at(-1);
    if (hub?.method !== 'editMessageText') {
      throw new Error('хаб — не правка сообщения');
    }
    expect(hub.params.message_id).toBe(person.place().message_id);
    expect(hub.params.text).toContain(HUB_TITLE);
    // Только жирное: заголовок и подпись «Наши менторы:», ссылки нет.
    const types = (hub.params.entities ?? []).map((entity) => entity.type);
    expect(types).toEqual(['bold', 'bold']);
    expect(person.labels()).toEqual(
      expect.arrayContaining([
        '📚 Потоки',
        '👥 Сообщество',
        '💬 Отзывы',
        'ℹ️ Инфо',
      ]),
    );

    await person.press('↩️ Главное меню');

    expect(person.labels()).toContain('🏫 Школа');
  });

  test('хаб → Сообщество → /back → хаб', async () => {
    const person = world.person('guest');
    await openHub(person);
    await person.press('👥 Сообщество');
    expect(person.place().text).not.toContain(HUB_TITLE);
    expect(person.labels()).toContain('Назад');

    await person.say('/back');

    expect(person.place().text).toContain(HUB_TITLE);
  });

  test('хаб → «Как работает агент» → «Спросить» — приглашение; «Назад» с экрана — хаб', async () => {
    const person = world.person('guest');
    await openHub(person);
    await person.press('🤖 Как работает агент');
    expect(person.place().text).toContain('20 вопросов в день');
    await person.press('Назад');
    expect(person.place().text).toContain(HUB_TITLE);

    await person.press('🤖 Как работает агент');
    await person.press('Спросить');

    expect(person.last().text).toBe(
      '💬 Спроси о школе своими словами: об учёбе, потоке, курсе, отзывах. Отвечает ИИ (DeepSeek), он может ошибиться.',
    );
  });

  test('/start → «👤 Профиль» → «✏️ Имя» — форма имени без «Пример:» и без «След.» (№ 21)', async () => {
    const person = world.person('guest');
    await person.say('/start');
    await person.press('👤 Профиль');

    await person.press('✏️ Имя');

    expect(person.place().text).not.toContain('Пример:');
    expect(person.labels()).toContain('❌ Отмена');
    expect(person.labels()).not.toContain('След. ▶️');
  });

  describe('«🕐 Часовой пояс»', () => {
    const openZones = async (person: SchoolPerson): Promise<void> => {
      await person.say('/start');
      await person.press('👤 Профиль');
      await person.press('🕐 Часовой пояс');
    };

    test('число, набранное текстом, выбирает строку списка — не уходит в «Своя зона» с замечанием', async () => {
      const person = world.person('guest');
      await openZones(person);

      await person.say('4');

      expect(person.place().text).toContain('Сейчас: Москва (UTC+3)');
      expect(person.place().text).not.toContain('Не знаю такой зоны');
    });

    test('неизвестная зона текстом — замечание, экран остаётся; повторный ввод ставит зону', async () => {
      const person = world.person('guest');
      await openZones(person);

      await person.say('Foo/Bar');
      expect(person.place().text).toContain('Не знаю такой зоны');
      // Отказ первого текста — вид экрана с замечанием, не шаг поля (D-UI-199):
      // список зон и «Назад» на месте, «❌ Отмена» нет.
      expect(person.labels()).toContain('Назад');
      expect(person.labels()).toContain('1');
      expect(person.labels()).not.toContain('❌ Отмена');

      await person.say('Asia/Dubai');
      expect(person.place().text).toContain('Asia/Dubai');
      expect(person.place().text).toContain('UTC+4');
      expect(person.place().text).not.toContain('Не знаю такой зоны');
    });
  });
});
