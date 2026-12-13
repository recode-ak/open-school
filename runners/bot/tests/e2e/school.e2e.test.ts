import { afterEach, describe, expect, test } from 'bun:test';
import { BotWorld } from '../helpers/bot-world';

// Сквозной путь школы на боевой сборке бота (П): меню беседы → хаб → отзывы
// → листание → каталог потоков → хаб → «↩️ Главное меню» → меню беседы —
// проводка домена, фикстур мира и `name` школы до экрана. Снимок выхода
// «↩️ Главное меню» — ровно меню, без заметки выхода (D-UI-162); у остальных
// экранов `note: false` держит `platform/ui/src/open-school-ui.set.test.ts`,
// двери выхода — тесты кода экранов. Граница: тексты — снимки, ветки
// (сообщество, пустые отзывы, имена «неизвестно») — код экранов школы
// (`frontend/school`) и `src/ui/open-school-bot-screens.test.ts`.

const GUEST_TG = 1001;

describe('E2E: школа', () => {
  let world: BotWorld;

  afterEach(async () => {
    await world.cleanup();
  });

  test('сквозной: меню → хаб → отзывы → листание → каталог потоков → хаб → главное меню', async () => {
    world = await BotWorld.create('school-e2e');
    const guest = world.person(GUEST_TG);

    await guest.say('/start');
    const menu = await guest.press('🏫 Школа');
    // Беседа правит меню в хаб на месте: сообщение то же.
    expect(guest.last().message_id).toBe(menu.message_id);
    expect(guest.last().text).toContain('U7 School');

    const hub = await guest.press('💬 Отзывы');
    const first = guest.lines().find((l) => l.message_id === hub.message_id);
    const card = first?.text ?? '';
    expect(card).toMatch(/1\/\d+/);
    expect(card).toContain('JS Core');
    expect(card).toMatch(/\d{2}\.\d{2}\.\d{4}/);
    expect(card).toContain('💬 «');

    const reviewsId = hub.message_id;
    await guest.press('След. ▶️');
    expect(guest.lines().find((l) => l.message_id === reviewsId)?.text).toMatch(
      /2\/\d+/,
    );

    await guest.press('Назад');
    expect(guest.last().text).toContain('U7 School');
    const hubText = guest.last().text;
    await guest.press('📚 Потоки');
    expect(guest.last().text).not.toBe(hubText);

    await guest.press('Назад');
    expect(guest.last().text).toContain('U7 School');

    await guest.press('↩️ Главное меню');

    // Выход-навигация без заметки (D-UI-162): сразу меню, без строк
    // выхода «В главное меню / Открываю главное меню.».
    expect(guest.last().text).toBe(
      '👋 Привет, Гость!\n\nЗдесь — школа, курсы и учёба. Выбери раздел.',
    );
  });
});
