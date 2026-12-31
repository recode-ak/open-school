import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Сервис людей молчит (порт закрыт), копия бота готова — боевая сборка с
// источником-сервисом. Кто в копии, работает как обычно; кого в ней нет, —
// «попробуй позже», а не гость; человек без имени экран не закрывает; имя и
// пояс не меняются. Граница: копия, пауза и повтор — тесты пакета `open-users`;
// группа студентов — `student-group-guard.test.ts`; ветки — тесты классов.

/** Студент потока 2, о котором ментор пишет отзыв: в копии его нет. */
const MISSING = 'oleg';
const UNKNOWN_PERSON =
  'Сейчас не могу тебя узнать: часть школы не отвечает. Попробуй через пару минут.';
const UNAVAILABLE = 'Сервис недоступен';

const PROFILE = '👤 Профиль';

describe('E2E: сервис людей молчит', () => {
  let world: SchoolWorld;
  let mentor: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('people-silent-e2e', {
      silent: { missing: [MISSING] },
      rounds: true,
      guests: { stranger: { telegram: 424_242, name: 'Незнакомец' } },
    });
    mentor = world.person('dev');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('знакомый работает: меню и свой профиль с именем', async () => {
    await mentor.say('/start');
    expect(mentor.last().text).toContain('Привет, Алексей!');

    await mentor.press(PROFILE);

    expect(mentor.last().text).toContain('👤 Алексей');
  });

  test.each([
    ['писал боту раньше, но в копии его нет', MISSING],
    ['не писал никогда', 'stranger'],
  ])(
    'незнакомый (%s): на сообщение и на нажатие — «попробуй через пару минут», меню гостя нет, кнопка не ждёт',
    async (_, key) => {
      const person = world.person(key);

      await person.say('/start');
      await OpenSchoolWorld.tap(world, person, 'ab12', 1);

      expect(person.lines().map((line) => line.text)).toEqual([
        UNKNOWN_PERSON,
        UNKNOWN_PERSON,
      ]);
      // Апдейт до бесед не дошёл: они ответили бы на нажатие ещё раз
      const answers = world.telegram.journal.filter(
        (call) => call.method === 'answerCallbackQuery',
      );
      expect(answers).toHaveLength(1);
    },
  );

  // Имя есть не у всех карточек — `review-rounds.scode.test.ts`
  test('имени нет у единственного на экране — список и отзыв открыты, вид без имени', async () => {
    await mentor.say('/start');
    await mentor.press('🛠️ Менторинг');
    await mentor.press('✍️ Написать отзывы');

    expect(mentor.last().text).toContain('💬 Мои отзывы');
    expect(mentor.last().text).not.toContain(UNAVAILABLE);

    await mentor.press('1. Отзыв: студент');

    expect(mentor.last().text).toContain('JS Core — Поток 2');
    expect(mentor.last().text).not.toContain(UNAVAILABLE);
    expect(mentor.last().text).not.toContain('Олег');
  });

  test('имя и часовой пояс — «Сервис недоступен», в профиле прежнее имя', async () => {
    await mentor.say('/start');
    await mentor.press(PROFILE);
    await mentor.press('✏️ Имя');
    await mentor.say('Алексей Новый');

    expect(mentor.last().text).toContain(UNAVAILABLE);

    await mentor.say('/start');
    await mentor.press(PROFILE);
    expect(mentor.last().text).toContain('👤 Алексей\n');
    await mentor.press('🕐 Часовой пояс');
    await mentor.press('9');

    expect(mentor.last().text).toContain(UNAVAILABLE);
  });
});
