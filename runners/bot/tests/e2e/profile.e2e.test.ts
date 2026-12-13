import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { USER_NAME_DEFAULT } from '@o-scl/domain/user/contract';
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';
import { waitUntil } from '../helpers/wait-until';

// Профиль на боевой сборке: «👤 Профиль» главного меню → своя карточка →
// «✏️ Имя» (непригодное имя не принимается, пригодное сохраняется и открывает
// карточку с новым именем) → «🕐 Часовой пояс» → выбор города номером →
// экран с новой зоной (город и смещение). Только проводка: правило имени, строки карточки и
// форма пояса проверены в `frontend/profile`. Человек —
// новый: Telegram прислал имя, которое правило не принимает, поэтому у него
// временное «Без имени». Окна: у студента с записью карточка ведёт в
// «🎓 Студенчество», «Назад» возвращает в карточку; что показывают окна — тесты `frontend/profile`.
// Чужая карточка: студент с карточки своего потока («👤 Ментор») открывает
// профиль ментора и его окно «🧭 Менторство», листает до своего потока; вход из заявки в поток — отдельная
// проверка.

const NEWBIE_TG = 424_243;
const TEMPORARY_LABEL = `👤 ${USER_NAME_DEFAULT}`;

const PROFILE = '👤 Профиль';
const RENAME = '✏️ Имя';
const ZONE = '🕐 Часовой пояс';
const NAME_HINT = 'Напиши своё настоящее имя';
const RENAMED = '✅ Имя сохранено';
const NEW_NAME = 'Марина Иванова';

/** «Марина»: учится в «JS Core — Поток 2». */
const MARINA_TG = 1007;
const STUDY = '🎓 Студенчество';
const BACK = 'Назад';
const STUDY_STREAM = 'JS Core — Поток 2';
const MENTORING = '🧭 Менторство';
const NEXT = 'След. ▶️';
const GUEST_NAME = 'Гость';

/** `/start` человека, которого нет в мире: имя из Telegram — «.». */
const rawStart = {
  update_id: 9101,
  message: {
    message_id: 1,
    date: 1_700_000_000,
    chat: { id: NEWBIE_TG, type: 'private' },
    from: { id: NEWBIE_TG, is_bot: false, first_name: '.' },
    text: '/start',
    entities: [{ type: 'bot_command', offset: 0, length: 6 }],
  },
};

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: BotPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** Тексты последних `count` сообщений: выход экрана и карточка могут прийти двумя сообщениями. */
const recent = (person: BotPerson, count = 2) =>
  person
    .lines()
    .slice(-count)
    .map((line) => line.text)
    .join('\n');

describe('E2E: профиль — имя и часовой пояс', () => {
  let world: BotWorld;
  let newbie: BotPerson;

  const view = async () =>
    (await world.app.userByTelegramId(NEWBIE_TG)).user.view();

  beforeEach(async () => {
    world = await BotWorld.create('profile-e2e');
    await world.receive(rawStart);
    newbie = world.person(NEWBIE_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('меню → «👤 Профиль» → «✏️ Имя»: непригодное имя не принимается, пригодное — «Имя сохранено» и карточка с новым именем', async () => {
    expect((await view()).name).toBe(USER_NAME_DEFAULT);

    await newbie.press(PROFILE);

    expect(newbie.last().text).toContain(TEMPORARY_LABEL);
    expect(labelsOfLast(newbie)).toEqual(
      expect.arrayContaining([RENAME, ZONE]),
    );

    await newbie.press(RENAME);
    await newbie.say('.');

    expect(newbie.last().text).toContain(NAME_HINT);
    expect((await view()).name).toBe(USER_NAME_DEFAULT);

    await newbie.say(NEW_NAME);

    expect(recent(newbie)).toContain(RENAMED);
    expect(newbie.last().text).toContain(`👤 ${NEW_NAME}`);
    expect(await view()).toMatchObject({
      name: NEW_NAME,
      nameSource: 'given',
    });
  });

  test('«👤 Профиль» → «🕐 Часовой пояс» → кнопка «9» (Берлин): «Сейчас» показывает новую зону, запись сохранена', async () => {
    await newbie.press(PROFILE);
    await newbie.press(ZONE);
    const schoolTime = newbie.last().text;

    await newbie.press('9');

    expect(newbie.last().text).toContain('Берлин');
    expect(newbie.last().text).not.toBe(schoolTime);
    expect((await view()).timeZone).toBe('Europe/Berlin');
  });
});

describe('E2E: профиль — окна', () => {
  let world: BotWorld;
  let marina: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('profile-windows-e2e');
    marina = world.person(MARINA_TG);
    await marina.say('/start');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('карточка → «🎓 Студенчество» → «Назад»: окно открывается, карточка возвращается', async () => {
    await marina.press(PROFILE);

    expect(labelsOfLast(marina)).toContain(STUDY);

    await marina.press(STUDY);

    expect(marina.last().text).toContain(STUDY);
    expect(marina.last().text).toContain(STUDY_STREAM);

    await marina.press(BACK);

    expect(marina.last().text).toContain('👤 Марина');
  });
});

describe('E2E: профиль — чужая карточка (мир с ментором Алексеем)', () => {
  const STREAM_ROW = `🔵 ${STUDY_STREAM}`;
  const MENTOR_ENTRY = '👤 Ментор';

  let world: BotWorld;
  let marina: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('profile-other-e2e');
    marina = world.person(MARINA_TG);
    await marina.say('/start');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('карточка потока → «👤 Ментор» → «🧭 Менторство» → «Назад»: окно ментора открывается с потоком, карточка возвращается', async () => {
    await marina.press('🏫 Школа');
    await marina.press('📚 Потоки');
    await marina.press(STREAM_ROW);
    await marina.press(MENTOR_ENTRY);

    expect(marina.last().text).toContain('👤 Алексей');
    expect(labelsOfLast(marina)).toContain(MENTORING);

    await marina.press(MENTORING);

    expect(marina.last().text).toContain(MENTORING);
    // Карточки потоков — свежие по старту сверху: листаем до потока Марины.
    for (let page = 0; !marina.last().text.includes(STUDY_STREAM); page++) {
      if (page > 10) throw new Error(`нет карточки «${STUDY_STREAM}»`);
      await marina.press(NEXT);
    }

    await marina.press(BACK);

    expect(marina.last().text).toContain('👤 Алексей');
    expect(labelsOfLast(marina)).toContain(MENTORING);
  });
});

describe('E2E: профиль — вход из заявки в поток', () => {
  const GUEST_TG = 1001; // «Гость»: отзывов о нём нет
  const MENTOR_TG = 1004;
  const STREAM_ROW = '🔵 JS Core — Поток 2';
  const ENROLL = '📝 Записаться';
  const APPROVE = '✅ Принять';

  let world: BotWorld;
  let guest: BotPerson;
  let mentor: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('profile-request-e2e');
    guest = world.person(GUEST_TG);
    mentor = world.person(MENTOR_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('заявка гостя → экран заявки → «👤 Профиль» → «Назад»: профиль подавшего, возврат на заявку', async () => {
    await guest.say('/start');
    await guest.press('🏫 Школа');
    await guest.press('📚 Потоки');
    await guest.press(STREAM_ROW);
    await guest.press(ENROLL);
    await guest.press(ENROLL);
    await waitUntil(() =>
      mentor.lines().some((line) => line.text.includes('Заявка в поток')),
    );
    const notice = mentor
      .lines()
      .findLast((line) => line.text.includes('Заявка в поток'));
    const toRequest = notice?.keyboard
      .flat()
      .find((b) => b.text !== APPROVE && 'callback_data' in b);
    if (notice === undefined || toRequest === undefined) {
      throw new Error('нет уведомления о заявке или ссылки на экран заявки');
    }
    await mentor.tap(buttonData(notice, toRequest.text), notice.message_id);

    expect(labelsOfLast(mentor)).toContain(PROFILE);

    await mentor.press(PROFILE);

    expect(mentor.last().text).toContain(`👤 ${GUEST_NAME}`);
    await mentor.press(BACK);

    expect(mentor.last().text).toContain('Заявка в поток');
    expect(labelsOfLast(mentor)).toEqual(
      expect.arrayContaining([APPROVE, PROFILE]),
    );
  });
});
