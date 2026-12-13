import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  CreateStreamUcDef,
  GetStudentInStreamUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  CreateCourseWishUcDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import {
  EnrollmentApprovedNotificationDef,
  StudentReinstatedNotificationDef,
  StudyHubScreenDef,
} from '@o-scl/ui';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import {
  OPEN_SCHOOL_BOT_CONVERSATIONS,
  OPEN_SCHOOL_BOT_LINKS,
} from '../../src/ui/open-school-bot.const';
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';
import type { TestClock } from '../helpers/test-clock';
import { waitUntil } from '../helpers/wait-until';

// Запись на поток в беседе. Пути, которых нет ниже:
// - гость: карточка → «📝 Записаться» → экран записи → «Записаться» → «Вы
//   записаны» с кнопкой-ссылкой школы на группу студентов (П; `inviteUrl`
//   сборки — якорь проводки);
// - приглашение по желанию: курс → новый поток → «Приглашение на поток» →
//   экран записи → запись (Д);
// - кодовое слово сообщением: три неверных — счёт и блокировка на часах мира,
//   граница окна блокировки (Н); слово после ссылки `/link` идёт беседе (С);
//   страж секрета — слова нет в
//   файлах бесед, ссылок и в логе (Н);
// - заявка в идущий поток: ментору «Заявка в поток» → «✅ Принять» → студенту
//   «Ментор принял тебя» → карточка с группой (Д); отказ с причиной на экране
//   заявки → студенту «Ментор отклонил» (Д);
// - студент покинул учёбу → ментору «покинул учёбу» → ментор возвращает
//   выбывшего → студенту «Ты снова в потоке… ментор вернул тебя» → карточка с группой (Д).
// Граница: тексты — снимки, ветки — код экрана. Подтверждения и «Нет»,
// доступность кнопок по правам, отказы UC (ментор своего потока), экраны
// «Вы записаны» и «Моя учёба» — `frontend/streams`, `frontend/learning` и UC;
// счёт неверных слов — домен; `/start` посреди ввода — `peer-review-write.e2e.test.ts`.

const GUEST_TG = 1001; // «Гость» — записывается
const CANDIDATE_TG = 1002; // «Кандидат» — открывает ссылку и приглашение
const ANDREY_TG = 1003; // «Андрей» — студент потока 2
const MENTOR_TG = 1004; // «Алексей» — ментор всех потоков мира

/** «JS Core — Поток 1»: набор, кодового слова нет, группа задана. */
const PLAIN_ROW = '🟡 JS Core — Поток 1';
const PLAIN_TITLE = 'JS Core — Поток 1';
const PLAIN_STREAM = 'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0';
const GROUP_LINK = 'https://t.me/+test_enrollment_group';
/** «JS Core — Поток 5»: набор, слово `secret123`. */
const KEYED_ROW = '🟡 JS Core — Поток 5';
const KEYED_STREAM = 'e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4';
const KEY = 'secret123';
/** «JS Core — Поток 2»: идёт обучение, в нём учится Андрей; id потока — `ACTIVE_STREAM`. */
const ACTIVE_ROW = '🔵 JS Core — Поток 2';
const ACTIVE_TITLE = 'JS Core — Поток 2';
const ACTIVE_STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';

const ENROLL = '📝 Записаться';
const DROP = '🚪 Покинуть учёбу';
const TO_STREAM = 'К потоку';
const MAIN_MENU = '↩️ Главное меню';
const ENROLLED = 'Запись на поток прошла!';
const GROUP_BUTTON = '👥 Войти в группу';
const GROUP_NOTE =
  'Telegram попросит отправить заявку в группу студентов — бот одобрит её сразу.';
/** Ссылка школы на группу студентов: её задаёт сборка мира (`studentGroup.inviteUrl`). */
const SCHOOL_INVITE = TEST_SCHOOL.studentGroup.inviteUrl;
const MINUTE = 60 * 1000;
const LOCK_NOTE = 'Попробуй снова после';
/** Ответ на слово текстом в блокировке — причина отключения `enterKey` (без времени). */
const LOCK_REASON = 'Слишком много неверных слов — запись закрыта на 15 минут.';
const INVITE_LINK = 'Приглашение на поток';
const LINK_PREFIX = 'start=';

/** Числа в тексте экрана: значение «осталось попыток» — число, не фраза. */
const numbersIn = (text: string): string[] => text.match(/\d+/g) ?? [];

/** Подписи кнопок последнего сообщения человека. */
const labelsOfLast = (person: BotPerson) =>
  person
    .last()
    .keyboard.flat()
    .map((button) => button.text);

/** Адрес кнопки-ссылки `label` последнего сообщения человека; кнопки-ссылки нет — `undefined`. */
/** Кнопка-ссылка сообщения (не последнего): адрес по подписи. */
const urlOfLine = (line: BotChatLine, label: string): string | undefined => {
  const button = line.keyboard
    .flat()
    .find((b) => b.text === label && 'url' in b);
  return button !== undefined && 'url' in button ? button.url : undefined;
};

const urlOf = (person: BotPerson, label: string): string | undefined => {
  const button = person
    .last()
    .keyboard.flat()
    .find((b) => b.text === label && 'url' in b);
  return button !== undefined && 'url' in button ? button.url : undefined;
};

/** Код ссылки из текста заметки `/link`: Telegram мог экранировать знаки. */
function linkCodeOf(text: string): string {
  const raw = text.split(LINK_PREFIX)[1] ?? '';
  return raw.replaceAll('\\', '').split(/\s/)[0] ?? '';
}

/** `/start` → «🏫 Школа» → «📚 Потоки» → карточка потока по строке каталога. */
async function openCard(person: BotPerson, row: string): Promise<void> {
  await person.say('/start');
  await person.press('🏫 Школа');
  await person.press('📚 Потоки');
  await person.press(row);
}

/** Карточка потока → «📝 Записаться» → экран записи беседы. */
async function openEnroll(person: BotPerson, row: string): Promise<void> {
  await openCard(person, row);
  await person.press(ENROLL);
}

/** Запись человека `tg` в потоке `streamId` (`GetStudentInStream`): есть — запись, нет — `undefined`. */
async function studentIn(world: BotWorld, tg: number, streamId: string) {
  const actor = await world.app.userByTelegramId(tg);
  const result = expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentInStreamUcDef.command({ streamId }),
      actor,
      testTrace(),
    ),
  );
  return result.student;
}

describe('E2E: запись на поток (экран беседы)', () => {
  let world: BotWorld;
  let guest: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('streams-enroll-e2e');
    guest = world.person(GUEST_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('1. поток без слова: «Записаться» карточки — экран записи с «Записаться»; ещё раз — «Вы записаны» с датой и кнопкой-ссылкой «Войти в группу» на ссылку школы (t.me потока в тексте нет), студент enrolled; «Главное меню» — меню беседы', async () => {
    await openCard(guest, PLAIN_ROW);
    expect(urlOf(guest, GROUP_BUTTON)).toBeUndefined();

    await guest.press(ENROLL);

    expect(labelsOfLast(guest)).toContain(ENROLL);
    expect(labelsOfLast(guest)).toContain(TO_STREAM);
    expect(urlOf(guest, GROUP_BUTTON)).toBeUndefined();
    expect(await studentIn(world, GUEST_TG, PLAIN_STREAM)).toBeUndefined();

    await guest.press(ENROLL);

    const done = guest.last().text;
    expect(done).toContain(ENROLLED);
    expect(done).toContain(PLAIN_TITLE);
    expect(done).toMatch(/\d{2}\.\d{2}\.\d{4}/);
    expect(done).toContain(GROUP_NOTE);
    expect(urlOf(guest, GROUP_BUTTON)).toBe(SCHOOL_INVITE);
    expect(done).not.toContain('t.me');
    expect(done).not.toContain(GROUP_LINK);
    expect(labelsOfLast(guest)).toEqual(
      expect.arrayContaining([TO_STREAM, MAIN_MENU]),
    );
    expect(await studentIn(world, GUEST_TG, PLAIN_STREAM)).toMatchObject({
      streamId: PLAIN_STREAM,
      status: 'enrolled',
    });

    await guest.press(MAIN_MENU);

    expect(labelsOfLast(guest)).toContain('🏫 Школа');
    expect(labelsOfLast(guest)).not.toContain(MAIN_MENU);
  });
});

describe('E2E: приглашение → запись', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('streams-enroll-invite-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('6. «Приглашение на поток» → «Записаться» — экран записи беседы; ещё раз — «Вы записаны», студент создан', async () => {
    const wisher = world.person(CANDIDATE_TG);
    const mentor = await world.app.userByTelegramId(MENTOR_TG);
    const candidate = await world.app.userByTelegramId(CANDIDATE_TG);
    expectOk(
      await world.app.apiApp.dispatch(
        WishModuleDef,
        CreateCourseWishUcDef.command({
          courseId: 'fafafafa-baba-4aba-8aba-babababababa',
        }),
        candidate,
        testTrace(),
      ),
    );
    const stream = expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        CreateStreamUcDef.command({
          title: 'Основы JS — Поток осени',
          description: 'Набор на первый модуль',
          moduleId: 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0',
          startDate: Date.UTC(2099, 0, 1, 14),
        }),
        mentor,
        testTrace(),
      ),
    );
    await waitUntil(() => wisher.lines().length > 0);
    await wisher.press(INVITE_LINK);

    await wisher.press(ENROLL);

    expect(wisher.last().text).not.toContain(ENROLLED);
    expect(labelsOfLast(wisher)).toContain(TO_STREAM);
    const before = await studentIn(world, CANDIDATE_TG, stream.streamId);
    expect(before).toBeUndefined();

    await wisher.press(ENROLL);

    expect(wisher.last().text).toContain(ENROLLED);
    expect(wisher.last().text).toContain('Основы JS — Поток осени');
    const after = await studentIn(world, CANDIDATE_TG, stream.streamId);
    expect(after).toMatchObject({ status: 'enrolled' });
  });
});

function clockOf(world: BotWorld): TestClock {
  const { clock } = world.app;
  if (clock === undefined) throw new Error('у мира нет часов');
  return clock;
}

describe('E2E: лимит попыток кодового слова', () => {
  let world: BotWorld;
  let guest: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('streams-enroll-limit-e2e', { clock: {} });
    guest = world.person(GUEST_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('3. три неверных слова — «Осталось попыток» 2, 1, затем блокировка «Попробуй снова после ЧЧ:ММ» и «К потоку»; верное слово в блокировке не принято', async () => {
    await openEnroll(guest, KEYED_ROW);

    await guest.say('wrong-1');
    expect(numbersIn(guest.last().text)).toContain('2');
    await guest.say('wrong-2');
    expect(numbersIn(guest.last().text)).toContain('1');
    await guest.say('wrong-3');

    expect(guest.last().text).toContain(LOCK_NOTE);
    expect(guest.last().text).toMatch(/после \d{2}:\d{2}/);
    expect(labelsOfLast(guest)).toContain(TO_STREAM);

    await guest.say(KEY);

    expect(guest.last().text).toContain(LOCK_REASON);
    expect(await studentIn(world, GUEST_TG, KEYED_STREAM)).toBeUndefined();
  });

  test('3б. за минуту до конца блокировки — ещё закрыто; через 15 минут экран снова просит слово, верное слово записывает', async () => {
    await openEnroll(guest, KEYED_ROW);
    for (const word of ['wrong-1', 'wrong-2', 'wrong-3']) await guest.say(word);

    clockOf(world).advance(14 * MINUTE);
    await guest.press(TO_STREAM);
    await guest.press(ENROLL);
    expect(guest.last().text).toContain(LOCK_NOTE);

    clockOf(world).advance(MINUTE);
    await guest.press(TO_STREAM);
    await guest.press(ENROLL);

    expect(guest.last().text).not.toContain(LOCK_NOTE);
    await guest.say(KEY);

    expect(guest.last().text).toContain(ENROLLED);
    expect(await studentIn(world, GUEST_TG, KEYED_STREAM)).toMatchObject({
      streamId: KEYED_STREAM,
    });
  });
});

describe('E2E: слово идёт беседе', () => {
  let world: BotWorld;

  afterEach(async () => {
    await world.cleanup();
  });

  test('7. ссылка на экран записи: слово после неё — беседе, запись создана', async () => {
    world = await BotWorld.create('streams-enroll-link-e2e');
    const other = world.person(CANDIDATE_TG);
    await openEnroll(other, KEYED_ROW);
    await other.say('/link');
    const code = linkCodeOf(other.last().text);
    const guest = world.person(GUEST_TG);

    await guest.say(`/start ${code}`);
    await guest.say(KEY);

    expect(guest.last().text).toContain(ENROLLED);
    expect(await studentIn(world, GUEST_TG, KEYED_STREAM)).toMatchObject({
      streamId: KEYED_STREAM,
    });
  });
});

describe('E2E: страж секрета — кодового слова нет вне данных потока', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('streams-enroll-secret-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Файлы `dbDir` мира без данных потока (`streams/` и `streams.json`) — там слово хранит сам поток. */
  async function filesOutsideStreams(): Promise<
    readonly { readonly name: string; readonly text: string }[]
  > {
    const found: { name: string; text: string }[] = [];
    for (const name of await readdir(world.dbDir, { recursive: true })) {
      if (
        name === 'streams' ||
        name === 'streams.json' ||
        name.startsWith('streams/')
      ) {
        continue;
      }
      const file = path.join(world.dbDir, name);
      if (!(await stat(file)).isFile()) continue;
      found.push({ name, text: await readFile(file, 'utf8') });
    }
    return found;
  }

  // oplog — `runners/assembly/tests/open-school-app.oplog.test.ts`, replay — юнит `FileReplayStore`.
  test('9. после неверного слова, `/link`, верного слова и ещё одного `/link` — ни слова, ни неверного значения в беседах, ссылках и логе', async () => {
    const guest = world.person(GUEST_TG);
    const WRONG = 'wrong-word-77';
    await openEnroll(guest, KEYED_ROW);
    await guest.say(WRONG);
    expect(numbersIn(guest.last().text)).toContain('2');
    await guest.say('/link');
    const first = linkCodeOf(guest.last().text);
    expect(first).toHaveLength(22);

    await guest.say(KEY);
    expect(guest.last().text).toContain(ENROLLED);
    await guest.say('/link');
    expect(linkCodeOf(guest.last().text)).toHaveLength(22);

    const files = await filesOutsideStreams();
    expect(
      files.some((file) => file.name.startsWith(OPEN_SCHOOL_BOT_CONVERSATIONS)),
    ).toBe(true);
    expect(
      files.some((file) => file.name.startsWith(OPEN_SCHOOL_BOT_LINKS)),
    ).toBe(true);
    for (const secret of [KEY, WRONG]) {
      expect(
        files.filter((file) => file.text.includes(secret)).map((f) => f.name),
      ).toEqual([]);
      expect(JSON.stringify(world.logger.records)).not.toContain(secret);
    }
    // Файл попыток лежит среди данных потоков, поэтому сверяем отдельно: в нём
    // пара, счёт и моменты, слов нет
    const attempts = await readFile(
      path.join(world.dbDir, 'streams', 'enrollment-attempts.json'),
      'utf8',
    );
    expect(attempts).not.toContain(WRONG);
    expect(attempts).not.toContain(KEY);
  });
});

const APPROVE = '✅ Принять';

describe('E2E: вход в идущий поток заявкой', () => {
  let world: BotWorld;
  let guest: BotPerson;
  let mentor: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('streams-enroll-request-e2e');
    guest = world.person(GUEST_TG);
    mentor = world.person(MENTOR_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Последнее сообщение ментора с кнопкой `label`; ждёт доставки. */
  const mentorLineWith = async (label: string) => {
    await waitUntil(() =>
      mentor
        .lines()
        .some((line) => line.keyboard.flat().some((b) => b.text === label)),
    );
    const line = mentor
      .lines()
      .findLast((l) => l.keyboard.flat().some((b) => b.text === label));
    if (line === undefined) throw new Error(`нет сообщения с «${label}»`);
    return line;
  };

  test('12. студент получил «Ментор принял тебя» с кнопками «Войти в группу» и ссылкой на «Моя учёба» со своей подписью (что сделать); она — учёба этого потока', async () => {
    await openCard(guest, ACTIVE_ROW);
    await guest.press(ENROLL);
    await guest.press(ENROLL);
    const notice = await mentorLineWith(APPROVE);
    await mentor.tap(buttonData(notice, APPROVE), notice.message_id);

    await waitUntil(() =>
      guest.lines().some((line) => line.text.includes('Ментор принял тебя')),
    );
    const approved = guest
      .lines()
      .findLast((line) => line.text.includes('Ментор принял тебя'));
    expect(approved?.text).toContain(ACTIVE_TITLE);
    expect(
      approved === undefined ? undefined : urlOfLine(approved, GROUP_BUTTON),
    ).toBe(SCHOOL_INVITE);
    const open = approved?.keyboard.flat().find((b) => 'callback_data' in b);
    expect(open).toBeDefined();
    if (approved === undefined || open === undefined) {
      throw new Error('нет сообщения «принял» или кнопки перехода');
    }
    // Своя подпись ссылки (что сделать), а не подпись экрана; строка под
    // текстом называет ту же кнопку.
    expect(EnrollmentApprovedNotificationDef.linkLabel(StudyHubScreenDef)).toBe(
      open.text,
    );
    expect(open.text).not.toBe(StudyHubScreenDef.label);
    expect(approved.text).toContain(`${open.text} — `);
    await guest.tap(buttonData(approved, open.text), approved.message_id);

    expect(guest.last().text).toContain(`Поток: ${ACTIVE_TITLE}`);
  });

  test('13. ментор отклоняет с причиной на экране заявки: студент получает «Ментор отклонил» с причиной, живой записи нет', async () => {
    await openCard(guest, ACTIVE_ROW);
    await guest.press(ENROLL);
    await guest.press(ENROLL);
    await mentorLineWith(APPROVE);
    const notice = mentor
      .lines()
      .findLast((l) => l.keyboard.flat().some((b) => b.text === APPROVE));
    expect(notice).toBeDefined();
    const toRequest = notice?.keyboard
      .flat()
      .find((b) => b.text !== APPROVE && 'callback_data' in b);
    if (notice === undefined || toRequest === undefined) {
      throw new Error('нет уведомления о заявке или ссылки на экран заявки');
    }
    await mentor.tap(buttonData(notice, toRequest.text), notice.message_id);
    await mentor.press('❌ Отклонить');

    await mentor.say('Нет мест в группе');

    await waitUntil(() =>
      guest.lines().some((line) => line.text.includes('Ментор отклонил')),
    );
    const declined = guest
      .lines()
      .findLast((line) => line.text.includes('Ментор отклонил'));
    expect(declined?.text).toContain('Нет мест в группе');
    expect(await studentIn(world, GUEST_TG, ACTIVE_STREAM)).toMatchObject({
      status: 'declined',
    });
  });
});

const MENTORING = '🛠️ Менторинг';
const STUDENTS = '👥 Студенты';
const SHOW_LEFT = '🚪 Показать выбывших';
const PREV = '◀️ Пред.';
const REINSTATE = '↩️ Вернуть в поток';

describe('E2E: возврат выбывшего в идущий поток', () => {
  let world: BotWorld;
  let andrey: BotPerson;
  let mentor: BotPerson;

  beforeEach(async () => {
    world = await BotWorld.create('streams-return-e2e');
    andrey = world.person(ANDREY_TG);
    mentor = world.person(MENTOR_TG);
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Андрей покидает учёбу потока 2 сам; ждём уведомления ментору — дальше экраны ментора не перебьются. */
  const andreyLeaves = async () => {
    await openCard(andrey, ACTIVE_ROW);
    await andrey.press(DROP);
    await andrey.press('Да');
    await waitUntil(() =>
      mentor.lines().some((line) => line.text.includes('покинул учёбу')),
    );
  };

  /** «Студенты потока» со скрытыми выбывшими → «Показать выбывших» → листание назад до карточки Андрея (выбывшие в порядке домена первые). */
  const toLeftCard = async (person: BotPerson) => {
    await person.press(STUDENTS);
    await person.press(SHOW_LEFT);
    for (
      let step = 0;
      step < 5 && !person.last().text.includes('Андрей');
      step++
    ) {
      await person.press(PREV);
    }
    expect(person.last().text).toContain('Андрей');
  };

  /** Ментор: `/start` → «Менторинг» → поток 2 → карточка выбывшего Андрея. */
  const mentorToLeftCard = async () => {
    await mentor.say('/start');
    await mentor.press(MENTORING);
    await mentor.press(ACTIVE_ROW);
    await toLeftCard(mentor);
  };

  test('17. студент получил «Ты снова в потоке… ментор вернул тебя» с прогрессом и кнопками «Войти в группу» и «Моя учёба»; «Моя учёба» — учёба этого потока', async () => {
    await andreyLeaves();
    await mentorToLeftCard();
    await mentor.press(REINSTATE);
    await mentor.press('Да');

    await waitUntil(() =>
      andrey.lines().some((line) => line.text.includes('ментор вернул тебя')),
    );
    const returned = andrey
      .lines()
      .findLast((line) => line.text.includes('ментор вернул тебя'));
    expect(returned?.text).toContain(ACTIVE_TITLE);
    expect(
      returned === undefined ? undefined : urlOfLine(returned, GROUP_BUTTON),
    ).toBe(SCHOOL_INVITE);
    expect(returned?.text).toMatch(
      /Прогресс сохранён: пройдено \d+ из \d+ шагов/,
    );
    const open = returned?.keyboard.flat().find((b) => 'callback_data' in b);
    expect(open).toBeDefined();
    if (returned === undefined || open === undefined) {
      throw new Error('нет сообщения «вернул» или кнопки перехода');
    }
    expect(StudentReinstatedNotificationDef.linkLabel(StudyHubScreenDef)).toBe(
      open.text,
    );
    expect(open.text).not.toBe(StudyHubScreenDef.label);
    expect(returned.text).toContain(`${open.text} — `);
    await andrey.tap(buttonData(returned, open.text), returned.message_id);

    expect(andrey.last().text).toContain(`Поток: ${ACTIVE_TITLE}`);
  });
});
