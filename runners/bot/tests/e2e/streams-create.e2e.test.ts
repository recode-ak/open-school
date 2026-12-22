import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Мастер «Новый поток». Пути: ментор — «🛠️ Менторинг → ➕ Создать поток» →
// модуль → форма из четырёх шагов → «✅ Отправить» → карточка; старт вводится
// и показывается по зоне школы (UTC+5) (П). Номер потока из основания школы
// (`streamNumberBase` = 9, якорь Ф7, M33) и нумератор в данных: первый поток —
// «<модуль> - 10», своё название тоже тратит номер (С).
// Граница: тексты — снимки, ветки — код экрана. Выбор модуля и переходы
// формы, отказ поля даты, отказ UC не ментору школы — `frontend/streams`
// (`stream-create`, `stream-module-pick`), политика и UC создания; «Ничего не
// изменилось» и конфликт версии при правке — пакет `dmg-ui` (мастер беседы).
// Даты — только далёкого будущего (2099): от часов мира тест не зависит.

const MODULE_TITLE = 'JavaScript Основы';
const MENTORING = '🛠️ Менторинг';
const CREATE_BUTTON = '➕ Создать поток';
const CREATE_ACTION = '📝 Создать поток';
const OTHER_MODULE = '⬅️ Другой модуль';
const MY_STREAMS = '📋 Мои потоки';
const SEND = '✅ Отправить';
const NEXT = 'След. ▶️';
const STREAM_TITLE = 'E2E Поток';
const FORM_NOTE =
  'Описание, цель, результат, правила, аудитория и «Дополнительно» возьмутся из модуля. Спрошу название, дату и время старта, место и кодовое слово.';

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: SchoolPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** Мастер до формы: «🛠️ Менторинг» → «➕ Создать поток» → модуль мира. */
async function toForm(person: SchoolPerson): Promise<void> {
  await person.say('/start');
  await person.press(MENTORING);
  await person.press(CREATE_BUTTON);
  await person.press(MODULE_TITLE);
}

/** Шаг названия предлагает «<модуль> - <номер>»: «Сейчас: …» стоит в строке целиком. */
const offered = (number: number) => `Сейчас: ${MODULE_TITLE} - ${number}\n`;

/** Форма: название, старт; место и слово пропущены — до итога. */
async function fill(
  person: SchoolPerson,
  start: string,
  title = STREAM_TITLE,
): Promise<void> {
  await person.press(CREATE_ACTION);
  await person.say(title);
  await person.say(start);
  await person.press(NEXT);
  await person.press(NEXT);
}

describe('E2E: мастер «Новый поток»', () => {
  let world: SchoolWorld;
  let mentor: SchoolPerson;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-create-e2e');
    mentor = world.person('dev');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('модуль → форма → название, старт, места и слова нет → итог → «✅ Отправить» → карточка со временем старта по зоне школы', async () => {
    await toForm(mentor);

    expect(mentor.last().text).toContain(
      `📝 Новый поток по модулю «${MODULE_TITLE}»`,
    );
    expect(mentor.last().text).toContain(FORM_NOTE);
    expect(labelsOfLast(mentor)).toEqual(
      expect.arrayContaining([CREATE_ACTION, OTHER_MODULE, MY_STREAMS]),
    );

    await fill(mentor, '01.01.2099 19:00');
    expect(mentor.last().text).toContain('Итог');
    await mentor.press(SEND);

    expect(mentor.last().text).toContain(`📋 «${STREAM_TITLE}»`);
    expect(mentor.last().text).toContain(
      '📅 Старт: 01.01.2099 в 19:00 (UTC+5)',
    );
    expect(mentor.last().text).not.toContain('📍');
    expect(mentor.last().text).toContain(`📚 Модуль: «${MODULE_TITLE}»`);
    expect(labelsOfLast(mentor)).toEqual(
      expect.arrayContaining(['✏️ Изменить', MY_STREAMS]),
    );
  });

  test('номер потока: мастер предлагает «модуль - 10» и поток получает его; своё название тоже тратит номер — третий мастер предлагает 12', async () => {
    await toForm(mentor);
    await mentor.press(CREATE_ACTION);
    expect(mentor.last().text).toContain(offered(10));
    await mentor.press(NEXT);
    await mentor.say('01.01.2099 19:00');
    await mentor.press(NEXT);
    await mentor.press(NEXT);
    await mentor.press(SEND);
    expect(mentor.last().text).toContain(`📋 «${MODULE_TITLE} - 10»`);

    await toForm(mentor);
    await mentor.press(CREATE_ACTION);
    expect(mentor.last().text).toContain(offered(11));
    await mentor.say(STREAM_TITLE);
    await mentor.say('01.01.2099 19:00');
    await mentor.press(NEXT);
    await mentor.press(NEXT);
    await mentor.press(SEND);
    expect(mentor.last().text).toContain(`📋 «${STREAM_TITLE}»`);

    await toForm(mentor);
    await mentor.press(CREATE_ACTION);
    expect(mentor.last().text).toContain(offered(12));
  });
});
