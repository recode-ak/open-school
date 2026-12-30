import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { Wisher } from '../helpers/wisher';

// polis замолчал: «Хочу», «Готово» и «Прервать» не выполняются, и человек об этом
// узнаёт — у школы ничего не записано. Заговорил — та же кнопка доводит дело до
// конца. Граница: обрыв, когда polis своё записал, — `open-school-app.wish-rounds`;
// отзыв — `review-polis-silent.e2e.test.ts`.

const COURSE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const POOL_CARD = 'Тест. Курс';
const WANT = '🎓 Хочу пройти курс';
const BEGIN = '▶️ Начать анкету';
const NEXT = 'След. ▶️';
const DONE = '✅ Готово';
const ABANDON = '⏹ Прервать анкету';
const UNAVAILABLE = 'Сервис недоступен';

/** Что школа записала о желаниях — байт в байт. */
const written = (world: SchoolWorld) =>
  Bun.file(join(world.core.app.fixtures.dbDir, 'wish/wishes.json')).text();

describe('E2E: анкета, polis замолчал', () => {
  const polis = { down: false };
  let world: SchoolWorld;
  let guest: SchoolPerson;
  let wisher: Wisher;

  beforeEach(async () => {
    polis.down = false;
    world = await OpenSchoolWorld.create('questionnaire-polis-silent-e2e', {
      polis,
    });
    guest = world.person('guest');
    wisher = new Wisher(world.core.app, guest, COURSE_ID);
    await guest.say('/start');
    await guest.press('📖 Курсы');
    for (let step = 0; step < 8; step += 1) {
      if (guest.place().text.includes(POOL_CARD)) return;
      await guest.press('След. курс ▶️');
    }
    throw new Error(`карточка «${POOL_CARD}» не найдена`);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Нажатие при молчащем polis: отказ словами, у школы — ни байта. */
  const refused = async (press: () => Promise<unknown>): Promise<void> => {
    await world.settled();
    const before = await written(world);
    polis.down = true;
    await press();
    expect(guest.last().text).toStartWith(UNAVAILABLE);
    expect(await written(world)).toBe(before);
    polis.down = false;
  };

  test('«Хочу пройти курс» — отказ, желания и анкеты нет', async () => {
    await refused(() => guest.press(WANT));

    expect(await wisher.wishes()).toEqual([]);
    expect(await wisher.open()).toBeUndefined();
  });

  test('«Прервать анкету» — отказ, анкета идёт', async () => {
    await guest.press(WANT);
    await guest.press(BEGIN);

    await refused(async () => {
      await guest.press(ABANDON);
      await guest.press('Да');
    });

    expect(await wisher.statuses()).toEqual(['pending']);
    expect(await wisher.open()).toBeDefined();
  });

  test('«Готово» — отказ, желание ждёт; ещё раз «Готово» закрепляет', async () => {
    await guest.press(WANT);
    await guest.press(BEGIN);
    await guest.press('1');
    await guest.say('Освоить профессию');
    await guest.press('1');
    await guest.press(NEXT);

    await refused(() => guest.press(DONE));
    expect(await wisher.statuses()).toEqual(['pending']);
    expect(await wisher.open()).toBeDefined();

    // Исход был неизвестен: первое нажатие показывает, как сейчас
    await guest.press(DONE);
    expect(guest.last().text).toContain('Экран обновился');
    await guest.press(DONE);
    await world.settled();

    expect(await wisher.statuses()).toEqual(['confirmed']);
  });
});
