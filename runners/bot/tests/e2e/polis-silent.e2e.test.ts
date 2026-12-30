import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';
import { completeStudent } from '../helpers/student-fate';

// polis молчит (порт закрыт), потоки и записи студентов в школе есть — боевая
// сборка с сервисом polis. Экран с потоком говорит «Сервис недоступен», а не
// «потоков нет», и не выдаёт студента за постороннего; остальное открывается, а
// неполученное названо словами «[данные не получены]». Граница: такие слова на
// экранах после действия — снимки примеров (`*Silent`) и тесты кода; отказ операций и заданий — `open-school-app.stream-polis.test.ts`;
// ветки — тесты экранов.

const STUDENT = 'andrey';
const MENTOR = 'dev';
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const STUDENT_RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0'; // «Андрей» в нём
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

  // Экран формы не покажет, записалось ли: бот называет, где посмотреть.
  test('создание: записалось ли — неизвестно, бот шлёт в «Мои потоки»; введённое осталось', async () => {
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

    expect(mentor.last().text).toBe(
      [
        '←3 · ⚪ Кодовое сло… › 🔵 Итог',
        '',
        'Итог',
        'Сервис недоступен. Если ты создавал поток, посмотри в «Мои потоки», появился ли он, прежде чем повторять.',
        'Название потока: Зимний поток',
        'Дата и время старта: 01.01.2099 19:00',
        'Место: —',
        'Кодовое слово: —',
      ].join('\n'),
    );
  });

  // Исход ставит приложение мира — его polis жив; сообщение собирает узел бота,
  // и у него polis молчит. Реакции на общей шине — у обоих, поэтому сверяются
  // разные тексты, а не число.
  test('итог студенту — уходит без названия потока, «🤔 Что дальше?» при нём', async () => {
    const student = world.person(STUDENT);
    await world.restart();

    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId: STUDENT_RECORD,
      outcome: 'unfinished',
    });
    await world.settled();

    const notes = student
      .lines()
      .filter(({ text }) => text.startsWith('🎓 Итог по модулю'));
    expect([
      ...new Set(notes.map(({ text }) => text.split('\n\n')[1])),
    ]).toEqual([
      'Модуль не пройден. Начать заново можно кнопкой «🤔 Что дальше?»: выбери «Хочу повторить».',
    ]);
    expect(JSON.stringify(notes[0]?.keyboard)).toContain('🤔 Что дальше?');
  });
});

// Слова об отказе у экрана одни — и когда он не открылся, и когда не ответили на
// отправку: человек, который ничего не менял, не должен прочесть, что менял.
describe('E2E: polis молчит, ментор открывает правку потока', () => {
  const EDIT = '✏️ Изменить';
  let world: SchoolWorld;
  let polis: { down: boolean };

  beforeEach(async () => {
    polis = { down: false };
    world = await OpenSchoolWorld.create('polis-silent-edit-e2e', { polis });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Экран не прочитан: проверить велено только тому, кто менял. */
  const expectNotOpened = (mentor: SchoolPerson) => {
    const { text, keyboard } = mentor.last();
    expect(text).toBe(
      'Сервис недоступен. Если ты менял поток, проверь на его карточке, записалось ли, прежде чем повторять.',
    );
    expect(keyboard.flat().map((button) => button.text)).toEqual([
      'Повторить',
      'Назад',
      'В начало',
    ]);
  };

  test('с карточки', async () => {
    const mentor = await go(world, MENTOR, [MENTORING, ENROLLING]);
    polis.down = true;

    await mentor.press(EDIT);

    expectNotOpened(mentor);
  });

  test('кнопкой открытой правки после перезапуска бота', async () => {
    const mentor = await go(world, MENTOR, [MENTORING, ENROLLING, EDIT]);
    polis.down = true;
    await world.restart();

    await mentor.press('✏️ Дата старта');

    expectNotOpened(mentor);
  });
});
