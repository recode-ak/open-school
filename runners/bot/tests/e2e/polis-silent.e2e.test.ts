import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// polis молчит (порт закрыт), потоки и записи студентов в школе есть — боевая
// сборка с сервисом polis. Экран с потоком говорит «Сервис недоступен», а не
// «потоков нет», и не выдаёт студента за постороннего; остальное открывается, а
// неполученное названо словами «[данные не получены]». Граница: такие слова на
// экранах после действия — снимки примеров (`*Silent`) и тесты кода; отказ операций и заданий — `open-school-app.stream-polis.test.ts`;
// ветки — тесты экранов.

const STUDENT = 'andrey';
const MENTOR = 'dev';
const SCHOOL = '🏫 Школа';
const STREAMS = '📚 Потоки';
const MENTORING = '🛠️ Менторинг';
const ENROLLING = '🟡 JS Core — Поток 1';
const RUNNING = '🔵 JS Core — Поток 2';
const UNAVAILABLE = 'Сервис недоступен';

const go = async (
  world: SchoolWorld,
  key: string,
  path: readonly string[],
): Promise<SchoolPerson> => {
  const person = world.person(key);
  await person.say('/start');
  for (const button of path) await person.press(button);
  return person;
};

describe('E2E: polis молчит', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('polis-silent-e2e', {
      silentPolis: 'always',
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test.each([
    ['студенту — «Моя учёба»', STUDENT, ['🎓 Моя учёба']],
    ['каталог потоков', STUDENT, [SCHOOL, STREAMS]],
    ['потоки ментора', MENTOR, [MENTORING]],
  ])('%s: «Сервис недоступен» с «Повторить»', async (_, key, path) => {
    const { text, keyboard } = (await go(world, key, path)).last();

    expect(text).toBe(UNAVAILABLE);
    expect(JSON.stringify(keyboard)).toContain('Повторить');
  });

  test.each([['меню студента', STUDENT, [], 'Привет, Андрей!']])(
    '%s — открывается',
    async (_, key, path, text) => {
      expect((await go(world, key, path)).last().text).toContain(text);
    },
  );

  test('профиль — открывается: участие в потоках «данные не получены», кнопок этих окон нет', async () => {
    const student = await go(world, STUDENT, ['👤 Профиль']);

    expect(student.last().text).toBe(
      [
        '👤 Андрей',
        '',
        '📅 Регистрация: 25.06.2026',
        '🏫 Школа: U7 School',
        '',
        '🎓 Студент: [данные не получены]',
        '🧭 Ментор: [данные не получены]',
      ].join('\n'),
    );
    expect(
      student
        .last()
        .keyboard?.flat()
        .map(({ text }) => text),
    ).toEqual(['✏️ Имя', '🕐 Часовой пояс', 'Назад']);
  });

  test('авторство — курс на месте, использование и другое окно «данные не получены»', async () => {
    const author = await go(world, MENTOR, ['👤 Профиль', '✍️ Авторство']);

    const { text } = author.last();
    expect(text).toContain('📖 Основы программирования\n📚 Модулей: 2');
    expect(text).toContain('🚀 Использование курса: [данные не получены]');
    expect(text).toContain('🧭 Менторство: [данные не получены]');
  });
});

describe('E2E: polis замолчал, когда экран уже открыт', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('polis-silent-later-e2e', {
      silentPolis: 'after-restart',
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test.each([
    ['карточка потока', STUDENT, [SCHOOL, STREAMS], RUNNING],
    ['запуск', MENTOR, [MENTORING, ENROLLING], '🚀 Запустить'],
    [
      'завершение',
      MENTOR,
      [MENTORING, ENROLLING, '🚀 Запустить', 'Да'],
      '✅ Завершить',
    ],
  ])('%s: «Сервис недоступен»', async (_, key, path, button) => {
    const person = await go(world, key, path);
    await world.restart();

    await person.press(button);

    expect(person.last().text).toContain(UNAVAILABLE);
  });

  test('создание: «Сервис недоступен», введённое осталось', async () => {
    const mentor = await go(world, MENTOR, [
      MENTORING,
      '➕ Создать поток',
      'JavaScript Основы',
      '📝 Создать поток',
    ]);
    await mentor.say('Зимний поток');
    await mentor.say('01.01.2099 19:00');
    await mentor.press('След. ▶️');
    await mentor.press('След. ▶️');
    await world.restart();

    await mentor.press('✅ Отправить');

    expect(mentor.last().text).toContain(UNAVAILABLE);
    expect(mentor.last().text).toContain('Название потока: Зимний поток');
  });
});
