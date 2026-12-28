import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Команда, меняющая дело, при молчащем polis не выполняется, и человек об этом
// узнаёт: анкета не начата и не прервана, у школы ничего не записано. Граница:
// последний ответ анкеты и повтор после молчания — `complete-task.uc.test.ts`;
// отзыв — `create-review.uc.test.ts`: экран ввода читает поток из polis и при
// молчании текста не ждёт.

const POOL_CARD = 'Тест. Курс';
const WANT = '🎓 Хочу пройти курс';
const BEGIN = '▶️ Начать анкету';
const ABANDON = '⏹ Прервать анкету';
const UNAVAILABLE = 'Сервис недоступен';

const openCard = async (person: SchoolPerson): Promise<void> => {
  await person.say('/start');
  await person.press('📖 Курсы');
  for (let step = 0; step < 8; step += 1) {
    if (person.place().text.includes(POOL_CARD)) return;
    await person.press('След. курс ▶️');
  }
  throw new Error(`карточка «${POOL_CARD}» не найдена`);
};

/** Что школа записала об анкетах и желаниях — байт в байт. */
const written = (world: SchoolWorld) =>
  Promise.all(
    ['questionnaires/questionnaires.json', 'wish/wishes.json'].map((path) =>
      Bun.file(join(world.core.app.fixtures.dbDir, path)).text(),
    ),
  );

describe('E2E: анкета, polis замолчал', () => {
  let world: SchoolWorld;
  let guest: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('questionnaire-polis-silent-e2e', {
      silentPolis: 'after-restart',
    });
    guest = world.person('guest');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«Хочу пройти курс» — отказ словами, анкеты и желания нет', async () => {
    const before = await written(world);
    await openCard(guest);
    await world.restart();

    await guest.press(WANT);

    expect(guest.last().text).toStartWith(UNAVAILABLE);
    expect(await written(world)).toEqual(before);
  });

  test('«Прервать анкету» — отказ словами, анкета идёт', async () => {
    await openCard(guest);
    await guest.press(WANT);
    await guest.press(BEGIN);
    await world.settled();
    const before = await written(world);
    await world.restart();

    await guest.press(ABANDON);
    await guest.press('Да');

    expect(guest.last().text).toStartWith(UNAVAILABLE);
    expect(await written(world)).toEqual(before);
  });
});
