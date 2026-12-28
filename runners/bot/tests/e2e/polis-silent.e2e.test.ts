import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// polis молчит (порт закрыт), записи студентов в школе есть — боевая сборка с
// сервисом polis. Экран с участием говорит «Сервис недоступен» и не выдаёт
// студента за постороннего; остальное открывается. Граница: отказ операций и
// заданий — `open-school-app.stream-polis.test.ts`; ветки — тесты экранов.

const STUDENT = 'andrey';
const MENTOR = 'dev';
const STUDY = '🎓 Моя учёба';
const STREAM = '🔵 JS Core — Поток 2';
const UNAVAILABLE = 'Сервис недоступен';

describe('E2E: polis молчит', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('polis-silent-e2e', {
      silentPolis: true,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  const go = async (key: string, path: readonly string[]) => {
    const person: SchoolPerson = world.person(key);
    await person.say('/start');
    for (const button of path) await person.press(button);
    return person.last().text;
  };

  test.each([
    ['студенту — «Моя учёба»', STUDENT, [STUDY]],
    ['студенту — его поток', STUDENT, ['🏫 Школа', '📚 Потоки', STREAM]],
    ['ментору — поток', MENTOR, ['🛠️ Менторинг', STREAM]],
  ])('%s: «Сервис недоступен»', async (_, key, path) => {
    expect(await go(key, path)).toBe(UNAVAILABLE);
  });

  test.each([
    ['меню студента', STUDENT, [], 'Привет, Андрей!'],
    ['список потоков', STUDENT, ['🏫 Школа', '📚 Потоки'], 'Потоки курсов'],
    ['потоки ментора', MENTOR, ['🛠️ Менторинг'], 'Мои потоки'],
    ['профиль', STUDENT, ['👤 Профиль'], '👤 Андрей'],
  ])('%s — открывается', async (_, key, path, text) => {
    expect(await go(key, path)).toContain(text);
  });
});
