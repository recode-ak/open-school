import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  ApproveEnrollmentRequestUcDef,
  GetStudentInStreamUcDef,
  InactivitySweepJobDef,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream/contract';
import {
  ListMyTasksUcDef,
  RemindTasksJobDef,
  TaskModuleDef,
} from '@o-scl/domain/task/contract';
import {
  GroupOutsiderExcludedNotificationDef,
  GroupOutsidersScreenDef,
} from '@o-scl/ui';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import {
  OPEN_SCHOOL_BOT_LINKS,
  OPEN_SCHOOL_BOT_STALE_ANSWER,
  OPEN_SCHOOL_BOT_TEXTS,
} from '../../src/ui/open-school-bot.const';
import { type BotPerson, BotWorld, buttonData } from '../helpers/bot-world';
import { waitUntil } from '../helpers/wait-until';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../worlds';

// «Мои задачи» на `dmg-ui` — экран сервиса, карточки дел — вклады потоков и
// анкет в место «вид дела». Путь, которого нет ниже: вклады чужих модулей
// собраны в боте (набор, реестры, кнопки вариантов); заявка в группу
// студентов сквозь настоящие реакции потоков и модуль задач открывает дело у
// каждого организатора (кнопка меню с числом, `/tasks`), решение на карточке
// уходит в Telegram ровно одним `approveChatJoinRequest` или
// `declineChatJoinRequest` и закрывает дело у всех организаторов; начатая
// анкета — дело респондента: «Продолжить» ведёт на текущий вопрос, «Прервать»
// закрывает дело.
// Граница: тексты, строки «что будет» и ряды кнопок карточки каждого вида дела —
// снимок карточек (`src/ui/open-school-bot-task-cards.test.ts`), примеры
// `myTasks` и `homeMenu` и тесты кода вкладов; здесь — путь: живые нажатия,
// переходы и итог (карточка того человека — имя, заголовок дела);
// ветки карточки (листание, «о ком», «дела нет», вид без вклада) — код экрана
// задач (`my-tasks.scode.test.ts`); ветки решений («уже решено», шаг слова,
// подтверждения) — код вкладов (`*-task.pcode.test.ts`); гонку двух
// организаторов держит `REQUEST_NOT_PENDING` домена и заметка вклада.
// Реакции потоков, которые открывают и закрывают дела, идут после события без
// порядка с беседой: тест дожидается их явно, а экран решившего от них не
// зависит — дело, которое у владельца уже не ждёт, вклад не показывает, даже
// если реакция задачу ещё не закрыла. Участник без основания: вход в группу
// открывает дело у каждого организатора, «Оставить» на карточке закрывает его
// у всех и в Telegram ничего не делает; «Исключить» с карточки со словом —
// бан и исключённому «ты больше не в группе» со словом и ссылкой обратно.
// Прежняя версия экрана (параметры `decided*`, действие `approve`) — эффект
// сборки и перезапуска: лежащий снимок беседы, ссылка и кнопка. Группа
// студентов — `TEST_SCHOOL.studentGroup.id`.

/** Кнопка-ссылка уведомления об исключении — подпись из Def: точный текст держит снимок. */
const ASK_BACK_ACTION = GroupOutsiderExcludedNotificationDef.actions.askBack;
if (ASK_BACK_ACTION === undefined) {
  throw new Error('нет действия askBack у уведомления groupOutsiderExcluded');
}
const ASK_BACK = ASK_BACK_ACTION.label;

const STUDENT_GROUP = TEST_SCHOOL.studentGroup.id;

const ORGANIZER_A_TG = 1099; // «Ольга» — организатор школы мира `core-education`
const ORGANIZER_B_TG = 1031; // «Бахыт» — второй организатор школы
const ASKAR_TG = 424_242; // «Аскар», ник askar_zh: зарегистрирован, оснований в группе нет

const TASKS_BUTTON = '📋 Мои задачи (1)';
const APPROVE = '✅ Принять заявку';
const APPROVED = '✅ Заявка принята: Аскар';
const DECLINE = '❌ Отклонить заявку';
const DECLINED = '❌ Заявка отклонена: Аскар.';
const NOTHING = 'Ничего не ждёт. Новое дело придёт сообщением';
const MENU_TASKS = '📋 Мои задачи';
const OUTSIDER_HEAD = '🚪 Участник без основания';
const KEEP = '✅ Оставить';
const KEEP_CONFIRM = 'Оставить в группе студентов школы?';
const KEPT = '✅ Участник оставлен в группе студентов: Аскар';
const EXCLUDE = '🚪 Исключить';
const EXCLUDED = '🚪 Участник исключён из группы студентов: Аскар';
const EXCLUDED_TEXT = 'Ты больше не в группе студентов школы';
const ALL_OUTSIDERS = '📋 Весь список';
const GUEST_TG = 1001; // «Гость» мира `core-education`
const POOL_CARD = 'Тест. Курс'; // курс с анкетой из трёх вопросов
const QUESTIONNAIRE_HEAD = '📝 Завершить анкету';
const PROFILE = '👤 Профиль';
const MAIN_MENU = '↩️ Главное меню';
const RESUME = '▶️ Продолжить анкету';
const ABANDON = '⏹ Прервать анкету';

/** Мир `core-education` плюс второй организатор школы и Аскар без оснований. */
const TASKS_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-tasks',
  description:
    'Мир с двумя организаторами школы и человеком без оснований войти в группу студентов',
  organizers: [...(CORE_EDUCATION_WORLD.organizers ?? []), 'organizer-b'],
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    {
      key: 'organizer-b',
      name: 'Бахыт',
      telegramId: ORGANIZER_B_TG,
      roles: ['GUEST'],
      registeredAt: 'T-90d',
    },
    {
      key: 'askar',
      name: 'Аскар',
      telegramId: ASKAR_TG,
      roles: ['GUEST'],
      registeredAt: 'T-3d',
      nick: 'askar_zh',
    },
  ],
};

/** Сколько дел ждёт человека `tg`: чтение модуля задач мимо беседы. */
const openTasksOf = async (world: BotWorld, tg: number): Promise<number> =>
  expectOk(
    await world.app.apiApp.dispatch(
      TaskModuleDef,
      ListMyTasksUcDef.command({}),
      await world.app.userByTelegramId(tg),
      testTrace(),
    ),
  ).total;

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Отказы Telegram в заявке Аскара в группу студентов. */
const declinesOf = (world: BotWorld) =>
  world.api.journal.filter(
    (call) =>
      call.method === 'declineChatJoinRequest' &&
      String(call.params.chat_id) === String(STUDENT_GROUP) &&
      call.params.user_id === ASKAR_TG,
  );

/** Баны Аскара в группе студентов. */
const bansOf = (world: BotWorld) =>
  world.api.journal.filter(
    (call) =>
      call.method === 'banChatMember' &&
      String(call.params.chat_id) === String(STUDENT_GROUP) &&
      call.params.user_id === ASKAR_TG,
  );

/** Ответы Telegram на заявку Аскара в группу студентов. */
const approvalsOf = (world: BotWorld) =>
  world.api.journal.filter(
    (call) =>
      call.method === 'approveChatJoinRequest' &&
      String(call.params.chat_id) === String(STUDENT_GROUP) &&
      call.params.user_id === ASKAR_TG,
  );

describe('«Мои задачи»: заявка в группу у двух организаторов (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);
  const organizerB = () => world.person(ORGANIZER_B_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-e2e', { world: TASKS_WORLD });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('заявка → дело в меню и в /tasks у организатора; «Принять заявку» → approveChatJoinRequest ровно один, итог и «Ничего не ждёт»; у второго организатора дело ушло', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);
    // «Новое дело» доставляется после записи дела — дождаться, иначе оно придёт после ответа на /start.
    await waitUntil(() => linesWith(organizerA(), NEW_CASE).length > 0);

    await organizerA().say('/start');
    expect(labelsOf(organizerA().last())).toContain(TASKS_BUTTON);

    await organizerA().say('/tasks');
    expect(organizerA().last().text).toContain('Аскар');
    await organizerA().press(APPROVE);
    await waitUntil(() => approvalsOf(world).length > 0);
    await world.settled();

    expect(approvalsOf(world)).toHaveLength(1);
    expect(organizerA().last().text).toContain(APPROVED);
    expect(organizerA().last().text).toContain(NOTHING);

    await waitUntil(
      async () => (await openTasksOf(world, ORGANIZER_B_TG)) === 0,
    );
    await organizerB().say('/tasks');
    expect(organizerB().last().text).toContain(NOTHING);
    await organizerB().say('/start');
    expect(
      labelsOf(organizerB().last()).some((label) =>
        label.startsWith(MENU_TASKS),
      ),
    ).toBe(false);
  });
});

describe('«Мои задачи»: отказ в заявке с карточки со словом (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-decline-e2e', { world: TASKS_WORLD });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«Отклонить заявку»: шаг слова вместо «Да»; слово → declineChatJoinRequest ровно один, итог и «Ничего не ждёт»', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);

    await organizerA().say('/tasks');
    await organizerA().press(DECLINE);
    expect(organizerA().last().text).toContain('Слово организатора');
    expect(labelsOf(organizerA().last())).not.toContain('Да');
    expect(declinesOf(world)).toEqual([]);

    await organizerA().say('Группа только для студентов');
    await waitUntil(() => declinesOf(world).length > 0);
    await world.settled();

    expect(declinesOf(world)).toHaveLength(1);
    expect(approvalsOf(world)).toEqual([]);
    expect(organizerA().last().text).toContain(DECLINED);
    expect(organizerA().last().text).toContain(NOTHING);
  });
});

describe('«Мои задачи»: начатая анкета (BotWorld)', () => {
  let world: BotWorld;

  const guest = () => world.person(GUEST_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-questionnaire-e2e', {
      world: TASKS_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Карточка курса: меню → «Курсы» → листание, пока в тексте нет названия. */
  const openCard = async (title: string): Promise<void> => {
    await guest().say('/start');
    await guest().press('📖 Курсы');
    for (let step = 0; step < 8; step += 1) {
      if (guest().last().text.includes(title)) return;
      await guest().press('След. курс ▶️');
    }
    throw new Error(`карточка «${title}» не найдена`);
  };

  test('начал анкету и ушёл → «Нового дела» нет (Е-8); /tasks: «Завершить анкету»; «Продолжить» — текущий вопрос; «Прервать» → «Да» — «Ничего не ждёт»', async () => {
    await openCard(POOL_CARD);
    await guest().press('🎓 Хочу пройти курс');
    await guest().press('▶️ Начать анкету');
    await guest().press('1');
    const question = guest().last().text;
    expect(question).toMatch(/\b2\b\D+\b3\b/);
    await waitUntil(async () => (await openTasksOf(world, GUEST_TG)) > 0);
    await world.settled();
    // Е-8: дело о собственном действии — тихо, «Нового дела» нет.
    expect(
      guest()
        .lines()
        .filter((line) => line.text.includes('📋 Новое дело')),
    ).toEqual([]);

    await guest().say('/tasks');
    expect(guest().last().text).toContain(QUESTIONNAIRE_HEAD);
    await guest().press(RESUME);
    expect(guest().last().text).toBe(question);

    await guest().say('/tasks');
    await guest().press(ABANDON);
    await guest().press('Да');
    await world.settled();

    expect(guest().last().text).toContain(NOTHING);
  });
});

describe('«Мои задачи»: «↩️ Главное меню» вместо «Назад» (пометка back) (BotWorld)', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('tasks-back-e2e', { world: TASKS_WORLD });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('меню → «Мои задачи»: «Назад» нет, «↩️ Главное меню» есть; «👤 Профиль» → «Назад» — та же карточка', async () => {
    const organizer = world.person(ORGANIZER_A_TG);
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);
    // «Новое дело» доставляется после записи дела — дождаться, иначе оно придёт после ответа на /start.
    await waitUntil(() => linesWith(organizer, NEW_CASE).length > 0);

    await organizer.say('/start');
    const menu = labelsOf(organizer.last());
    await organizer.press(TASKS_BUTTON);

    expect(organizer.last().text).toContain('Кто: Аскар');
    expect(labelsOf(organizer.last())).not.toContain('Назад');

    // Выход «Главное меню» возвращает набор кнопок меню.
    await organizer.press(MAIN_MENU);
    expect(labelsOf(organizer.last())).toEqual(menu);
    await organizer.press(TASKS_BUTTON);

    await organizer.press(PROFILE);
    expect(labelsOf(organizer.last())).toContain('Назад');
    await organizer.press('Назад');

    expect(organizer.last().text).toContain('Кто: Аскар');
    expect(labelsOf(organizer.last())).not.toContain('Назад');

    // /back — как «↩️ Главное меню».
    await organizer.say('/back');
    expect(labelsOf(organizer.last())).toEqual(menu);
  });
});

describe('«Мои задачи»: участник без основания у двух организаторов (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);
  const organizerB = () => world.person(ORGANIZER_B_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-outsider-e2e', { world: TASKS_WORLD });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('вход без основания → дело в меню и в /tasks; «Оставить» → подтверждение «Да» → итог и «Ничего не ждёт», бана нет; у второго организатора дело ушло', async () => {
    await world.receive(
      world.updates.joined(STUDENT_GROUP, ASKAR_TG, ASKAR_TG),
    );
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);
    // «Новое дело» доставляется после записи дела — дождаться, иначе оно придёт после ответа на /start.
    await waitUntil(() => linesWith(organizerA(), NEW_CASE).length > 0);

    await organizerA().say('/start');
    expect(labelsOf(organizerA().last())).toContain(TASKS_BUTTON);

    await organizerA().say('/tasks');
    expect(organizerA().last().text).toContain(OUTSIDER_HEAD);
    expect(organizerA().last().text).toContain('Аскар');
    await organizerA().press(KEEP);
    expect(organizerA().last().text).toContain(KEEP_CONFIRM);
    await organizerA().press('Да');
    await world.settled();

    expect(organizerA().last().text).toContain(KEPT);
    expect(organizerA().last().text).toContain(NOTHING);
    expect(bansOf(world)).toEqual([]);

    await waitUntil(
      async () => (await openTasksOf(world, ORGANIZER_B_TG)) === 0,
    );
    await organizerB().say('/tasks');
    expect(organizerB().last().text).toContain(NOTHING);
  });
});

describe('«Мои задачи»: исключение с карточки со словом (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-exclude-e2e', { world: TASKS_WORLD });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«Исключить»: шаг поля «Слово организатора» вместо «Да»; слово → бан и сразу разбан, итог на экране; исключённому — «ты больше не в группе» со словом', async () => {
    await world.receive(
      world.updates.joined(STUDENT_GROUP, ASKAR_TG, ASKAR_TG),
    );
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);

    await organizerA().say('/tasks');
    await organizerA().press(EXCLUDE);
    const step = organizerA().last().text;
    expect(step).toContain('Слово организатора');
    expect(step).toContain('необязательно');
    expect(labelsOf(organizerA().last())).not.toContain('Да');
    expect(labelsOf(organizerA().last())).toContain('Исключить без слова');
    expect(labelsOf(organizerA().last())).not.toContain('След. ▶️');
    expect(bansOf(world)).toEqual([]);

    await organizerA().say('Поток закончился в мае');
    await waitUntil(() => bansOf(world).length > 0);
    await waitUntil(() => world.person(ASKAR_TG).lines().length > 0);
    await world.settled();

    expect(bansOf(world)).toHaveLength(1);
    expect(organizerA().last().text).toContain(EXCLUDED);
    const lines = world.person(ASKAR_TG).lines();
    expect(lines).toHaveLength(1);
    expect(lines[0]?.text).toContain(EXCLUDED_TEXT);
    expect(lines[0]?.text).toContain('Поток закончился в мае');
    expect(labelsOf(lines[0] as BotChatLine)).toContain(ASK_BACK);
  });
});

describe('«Мои задачи»: дни ожидания идут по часам приложения (BotWorld)', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('tasks-clock-e2e', {
      world: TASKS_WORLD,
      clock: {},
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('после перевода часов приложения на двое суток карточка заявки: «⏳ Ждёт: с сегодня», затем «Ждёт: 2 дн.» (часы приложения, не системные)', async () => {
    const organizer = world.person(ORGANIZER_A_TG);
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);

    await organizer.say('/tasks');
    const today = organizer.last().text;
    expect(today).not.toContain('дн.');

    world.app.clock?.advance(2 * 24 * 60 * 60 * 1000);
    await organizer.say('/tasks');
    expect(organizer.last().text).toContain('2 дн.');
    expect(organizer.last().text).not.toBe(today);
  });
});

// Весть ждущему (SC-4) в сборке: утренняя сводка напомнила ментору о заявке —
// гостю «ещё ждёт». Запись студента весть не пишет (ревью Ф2, V1/V8): обход
// простоя в ту же минуту ей не мешает, версия записи та же.
describe('Весть ждущему: сводка ментору и обход в одну минуту (BotWorld)', () => {
  let world: BotWorld;

  const guest = () => world.person(GUEST_ENROLL_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-wait-noticed-e2e', { clock: {} });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('заявка ждёт 4 сут: remindTasks и inactivitySweep разом — гостю весть, ментору сводка, запись гостя не переписана', async () => {
    await requestActive(guest());
    await waitUntil(() => linesWith(mentor(), NEW_CASE).length > 0);
    await world.settled();
    const before = (await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM))
      ?.version;
    expect(before).toBeNumber();

    world.app.clock?.advance(4 * 24 * 60 * 60 * 1000);
    const [reminded, swept] = await Promise.all([
      world.app.runJob(TaskModuleDef, RemindTasksJobDef),
      world.app.runJob(StreamModuleDef, InactivitySweepJobDef),
    ]);
    expectOk(reminded);
    expectOk(swept);
    await world.settled();

    expect(linesWith(guest(), WAIT_NOTICED)).toHaveLength(1);
    expect(linesWith(mentor(), REMINDER_ONE)).toHaveLength(1);
    expect(
      (await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM))?.version,
    ).toBe(before);
  });
});

/** Адрес «Моих задач» с параметрами строки итога прежней версии экрана. */
const OLD_MY_TASKS_PARAMS = {
  decidedKind: 'groupJoinRequest',
  decidedKey: '00000000-0000-4000-8000-0000000f0001',
  alreadyDecided: true,
} as const;

/** Файл снимка беседы человека `tg`: имя — sha256 его чата. */
const conversationFile = (world: BotWorld, tg: number): string =>
  join(
    world.conversations,
    `${createHash('sha256').update(String(tg)).digest('hex')}.json`,
  );

/** Снимок беседы: адрес экрана и ссылки кнопок — как их пишет беседа. */
type Snapshot = {
  screen: {
    serial: number;
    instance: {
      address: { screen: string; params: Record<string, unknown> };
      revision: number;
    };
  };
  refs: (
    | {
        ref: string;
        kind: string;
        screen: number;
        revision: number;
        action?: string;
        label?: string;
      }
    | {
        ref: string;
        kind: 'notice';
        notification: string;
        action: string;
        input: unknown;
        label: string;
      }
  )[];
};

describe('«Мои задачи»: лежащие снимки, ссылки и кнопки прежней версии экрана (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);

  /** Организатор на «Моих задачах» с заявкой Аскара; снимок беседы записан. */
  const onMyTasks = async (): Promise<void> => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);
    // «Новое дело» доставляется после записи дела — дождаться, иначе оно придёт после ответа на /tasks.
    await waitUntil(() => linesWith(organizerA(), NEW_CASE).length > 0);
    await organizerA().say('/start');
    await organizerA().say('/tasks');
  };

  /**
   * Снимок прежней версии: бот остановлен (остановка дописывает снимок беседы
   * на диск), снимок правится на диске, бот поднимается заново и читает его.
   */
  const rewriteSnapshot = async (
    change: (snapshot: Snapshot) => void,
  ): Promise<void> => {
    world = await world.restart();
    const file = conversationFile(world, ORGANIZER_A_TG);
    const snapshot = (await Bun.file(file).json()) as Snapshot;
    change(snapshot);
    await Bun.write(file, JSON.stringify(snapshot));
    world = await world.restart();
  };

  const said = (words: string): boolean =>
    organizerA()
      .lines()
      .some((line) => line.text.includes(words));

  beforeEach(async () => {
    world = await BotWorld.create('tasks-old-addresses-e2e', {
      world: TASKS_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('снимок беседы на «Моих задачах» с decided* — после перезапуска любое сообщение: заметка «не восстановлен» и главное меню', async () => {
    await onMyTasks();
    await rewriteSnapshot((snapshot) => {
      snapshot.screen.instance.address.params = { ...OLD_MY_TASKS_PARAMS };
    });

    await organizerA().say('привет');

    expect(said('Прежний экран не восстановлен')).toBe(true);
    expect(labelsOf(organizerA().last())).toContain(TASKS_BUTTON);
  });

  test('ссылка на «Мои задачи» с decided* — /start <код>: «Ссылка не найдена.» и главное меню', async () => {
    await onMyTasks();
    const screen = (
      (await Bun.file(
        conversationFile(world, ORGANIZER_A_TG),
      ).json()) as Snapshot
    ).screen.instance.address.screen;
    const code = 'oldMyTasksLink_decided';
    const links = join(world.dbDir, OPEN_SCHOOL_BOT_LINKS);
    await mkdir(links, { recursive: true });
    await Bun.write(
      join(links, `${code}.json`),
      JSON.stringify({ screen, params: OLD_MY_TASKS_PARAMS }),
    );

    await organizerA().say(`/start ${code}`);

    expect(said('Ссылка не найдена.')).toBe(true);
    expect(labelsOf(organizerA().last())).toContain(TASKS_BUTTON);
  });

  test('кнопка прежнего показа (действие approve) после перезапуска — решения нет, «Кнопка устарела.», карточка та же, ошибок в логе нет, бот жив', async () => {
    await onMyTasks();
    const card = organizerA().last();
    const button = buttonData(card, APPROVE);
    await rewriteSnapshot((snapshot) => {
      // Кнопка карточки прежней версии вела на действие экрана `approve`.
      const shown = snapshot.refs.find((ref) => ref.ref === button);
      if (shown === undefined) throw new Error('в снимке нет кнопки решения');
      shown.action = 'approve';
    });

    const lines = organizerA().lines().length;

    await organizerA().tap(button, card.message_id);
    await world.settled();

    expect(approvalsOf(world)).toEqual([]);
    // Действия нет в Def (dmg-ui 0.46, D-UI-199): ответ «Кнопка устарела.»,
    // сообщений нет, карточка та же, записи лога нет; бот жив — следующая
    // команда работает.
    expect(world.lastAnswer()).toBe(OPEN_SCHOOL_BOT_STALE_ANSWER);
    expect(organizerA().lines()).toHaveLength(lines);
    expect(organizerA().last().text).toBe(card.text);
    expect(
      world.logger.records
        .filter((record) => record.level === 'error')
        .map((record) => record.message),
    ).toEqual([]);
    await organizerA().say('/tasks');
    expect(labelsOf(organizerA().last())).toContain(APPROVE);
  });
});

// ── Заявка в идущий поток и «📋 Новое дело» ──
// Мир по умолчанию: «Гость» подаёт заявку в идущий «JS Core — Поток 2»,
// «Алексей» — ментор потока. Путь сквозь сборку: событие потоков → дело
// ментору → событие задач `task.task.opened` → уведомление сервиса задач с
// местом «вид дела» (строка — `notice` вклада заявки) → «▶️ К задаче» —
// карточка этого дела в «Моих задачах».

const GUEST_ENROLL_TG = 1001; // «Гость» мира по умолчанию — подаёт заявку
const MENTOR_TG = 1004; // «Алексей» — ментор всех потоков мира
const ACTIVE_ROW = '🔵 JS Core — Поток 2';
const ACTIVE_STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const ENROLL = '📝 Записаться';
const NEW_CASE = '📋 Новое дело';
/** Весть ждущему (SC-4) — её хвост, текст держит снимок примеров. */
const WAIT_NOTICED = 'бот напомнил ментору';
/** Утренняя сводка одним делом. */
const REMINDER_ONE = '📋 Ждёт тебя';
const NEW_CASE_REQUEST =
  '📋 Новое дело: Гость просится в поток «JS Core — Поток 2».';
const TO_TASK = '▶️ К задаче';
const REQUEST_APPROVE = '✅ Принять';
const REQUEST_DECLINE = '❌ Отклонить';
const REQUEST_APPROVED = '✅ Заявка принята: Гость начинает учиться.';
const QUESTIONNAIRE = '📝 Анкета';
/** Строка карточки заявки: подавший завершил анкету курса модуля потока. */
const QUESTIONNAIRE_LINE = '📝 Анкета курса заполнена';
/** Ответ гостя на текстовый вопрос анкеты «Тест. Курс». */
const GOAL = 'Хочу освоить профессию';

/** Запись человека `tg` в потоке `streamId` глазами самого человека. */
async function studentIn(world: BotWorld, tg: number, streamId: string) {
  return expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentInStreamUcDef.command({ streamId }),
      await world.app.userByTelegramId(tg),
      testTrace(),
    ),
  ).student;
}

/** Гость: `/start` → «🏫 Школа» → «📚 Потоки» → «JS Core — Поток 2» → «📝 Записаться» дважды — заявка. */
async function requestActive(guest: BotPerson): Promise<void> {
  await guest.say('/start');
  await guest.press('🏫 Школа');
  await guest.press('📚 Потоки');
  await guest.press(ACTIVE_ROW);
  await guest.press(ENROLL);
  await guest.press(ENROLL);
}

/** Гость начинает анкету «Тест. Курс»: «Хочу» → «Начать анкету» → опыт «Новичок». */
async function startPoolQuestionnaire(guest: BotPerson): Promise<void> {
  await guest.say('/start');
  await guest.press('📖 Курсы');
  for (
    let step = 0;
    step < 8 && !guest.last().text.includes(POOL_CARD);
    step += 1
  ) {
    await guest.press('След. курс ▶️');
  }
  await guest.press('🎓 Хочу пройти курс');
  await guest.press('▶️ Начать анкету');
  await guest.press('1');
}

/**
 * Гость заполняет анкету «Тест. Курс» (курс включает модуль «JS Core — Поток
 * 2»): начало — {@link startPoolQuestionnaire}, затем цель текстом, формат
 * «Вечером» и «Выходные» → итог анкеты.
 */
async function fillPoolQuestionnaire(guest: BotPerson): Promise<void> {
  await startPoolQuestionnaire(guest);
  await guest.say(GOAL);
  await guest.press('1');
  await guest.press('2');
  await guest.press('След. ▶️');
  // Итог анкеты: выход «🎓 К курсу» есть только на нём.
  expect(labelsOf(guest.last())).toContain('🎓 К курсу');
}

/** Сообщения человека, текст которых содержит `words`. */
const linesWith = (person: BotPerson, words: string): BotChatLine[] =>
  person.lines().filter((line) => line.text.includes(words));

describe('«Новое дело»: заявка в идущий поток у ментора (BotWorld)', () => {
  let world: BotWorld;

  const guest = () => world.person(GUEST_ENROLL_TG);
  const mentor = () => world.person(MENTOR_TG);

  beforeEach(async () => {
    world = await BotWorld.create('streams-enroll-request-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Заявка подана, «Новое дело» дошло до ментора; ждёт тишины — других сообщений нет. */
  const newCase = async (): Promise<BotChatLine> => {
    await requestActive(guest());
    await waitUntil(() => linesWith(mentor(), NEW_CASE).length > 0);
    await world.settled();
    const [line] = linesWith(mentor(), NEW_CASE);
    if (line === undefined) throw new Error('нет «Нового дела»');
    return line;
  };

  test('Е-1. заявка → ментору одно «📋 Новое дело» со ссылкой «▶️ К задаче» → карточка заявки → «✅ Принять» → «Да» → итог и «Ничего не ждёт»; гостю «Ментор принял тебя», запись active', async () => {
    const line = await newCase();

    expect(mentor().lines()).toHaveLength(1);
    expect(line.text).toBe(NEW_CASE_REQUEST);
    expect(labelsOf(line)).toEqual([TO_TASK]);

    await mentor().tap(buttonData(line, TO_TASK), line.message_id);
    const card = mentor().last().text;
    expect(card).toContain('📨 Гость просится в поток «JS Core — Поток 2»');
    expect(card).toContain('👤 Кто: Гость');
    expect(card).toContain('⏳ Ждёт:');
    // Е-10: анкеты нет — строки анкеты на карточке нет.
    expect(card).not.toContain(QUESTIONNAIRE_LINE);

    await mentor().press(REQUEST_APPROVE);
    expect(mentor().last().text).toContain('Принять заявку?');
    await mentor().press('Да');
    await waitUntil(() => linesWith(guest(), 'Ментор принял тебя').length > 0);

    expect(mentor().last().text).toContain(REQUEST_APPROVED);
    expect(mentor().last().text).toContain(NOTHING);
    expect(
      await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM),
    ).toMatchObject({ status: 'active' });
  });

  /** Карточка заявки по «▶️ К задаче» из «Нового дела». */
  const toCard = async (): Promise<BotChatLine> => {
    const line = await newCase();
    await mentor().tap(buttonData(line, TO_TASK), line.message_id);
    return line;
  };

  test('Е-9. анкета курса → заявка → карточка со строкой анкеты → «📝 Анкета» → ответы гостя, кнопка только «Назад» → «Назад» — та же карточка', async () => {
    await fillPoolQuestionnaire(guest());
    await toCard();
    const card = mentor().last().text;
    expect(card).toContain(QUESTIONNAIRE_LINE);

    await mentor().press(QUESTIONNAIRE);

    const answers = mentor().last().text;
    expect(answers).toContain(`${QUESTIONNAIRE} курса «${POOL_CARD}`);
    expect(answers).toContain('Гость');
    expect(answers).toContain('1. Какой у тебя опыт?\nНовичок');
    expect(answers).toContain(
      `2. Опиши свою цель. Что хочешь достичь?\n«${GOAL}»`,
    );
    expect(answers).toContain('3. Как удобнее учиться?\nВечером; Выходные');
    expect(labelsOf(mentor().last())).toEqual(['Назад']);

    await mentor().press('Назад');

    expect(mentor().last().text).toContain(
      '📨 Гость просится в поток «JS Core — Поток 2»',
    );
    expect(mentor().last().text).toContain(QUESTIONNAIRE_LINE);
  });

  test('Е-2. «❌ Отклонить» с карточки: вопрос причины без пропуска; пробелы — заявка ждёт; причина → итог, гостю «Ментор отклонил» с причиной, запись declined', async () => {
    await toCard();

    await mentor().press(REQUEST_DECLINE);
    const ask = mentor().last();
    expect(ask.text).toContain('Причина отказа');
    expect(labelsOf(ask).some((label) => label.includes('без'))).toBe(false);

    await mentor().say('   ');
    await world.settled();
    expect(
      await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM),
    ).toMatchObject({ status: 'requested' });
    expect(linesWith(guest(), 'Ментор отклонил')).toEqual([]);
    // Фактически (dmg-ui 0.44.0): пустая после обрезки причина ловится схемой
    // поля на шаге мастера — UC не вызван, шаг ждёт ввода.
    expect(mentor().last().text).toContain(
      'Причина отказа не может быть пустой',
    );

    await mentor().say('Нет мест в группе');
    await waitUntil(() => linesWith(guest(), 'Ментор отклонил').length > 0);

    expect(mentor().last().text).toContain(
      '❌ Заявка отклонена: Гость получит причину.',
    );
    expect(linesWith(guest(), 'Ментор отклонил')[0]?.text).toContain(
      'Нет мест в группе',
    );
    expect(
      await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM),
    ).toMatchObject({ status: 'declined' });
  });

  test('Е-3. заявку приняли в обход открытой карточки → «✅ Принять» → «Да» — «ℹ️ Это дело уже решено.» и «Ничего не ждёт»', async () => {
    await toCard();
    const request = await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM);
    if (request === undefined) throw new Error('нет заявки гостя');
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        ApproveEnrollmentRequestUcDef.command({
          streamId: ACTIVE_STREAM,
          studentId: request.uuid,
        }),
        await world.app.userByTelegramId(MENTOR_TG),
        testTrace(),
      ),
    );

    await mentor().press(REQUEST_APPROVE);
    await mentor().press('Да');

    // Смысл заметки «уже решено»: точный текст — тест кода вклада и снимки.
    expect(mentor().last().text).toContain('уже решено');
    expect(mentor().last().text).toContain(NOTHING);
  });

  test('Е-4а. заявку решили на экране заявки (карточка потока → «📨 Заявки») → «▶️ К задаче» прежнего «Нового дела» — «Ничего не ждёт», сбоя нет', async () => {
    const line = await newCase();
    await toRequestScreen(mentor());
    await mentor().press(REQUEST_APPROVE);
    await mentor().press('Да');
    await waitUntil(() => linesWith(guest(), 'Ментор принял тебя').length > 0);
    await waitUntil(async () => (await openTasksOf(world, MENTOR_TG)) === 0);

    await mentor().tap(buttonData(line, TO_TASK), line.message_id);

    expect(mentor().last().text).toContain(NOTHING);
  });

  test('Е-4б. ссылка /start на «Мои задачи» с ключом чужой заявки — свои дела, карточки чужой заявки нет', async () => {
    // Своё дело гостя — начатая анкета: без него «Ничего не ждёт» не отличить
    // от ссылки, которая вместо своих дел дала пустоту.
    await startPoolQuestionnaire(guest());
    await waitUntil(
      async () => (await openTasksOf(world, GUEST_ENROLL_TG)) > 0,
    );
    await newCase();
    const request = await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM);
    if (request === undefined) throw new Error('нет заявки гостя');
    // Гость — не ментор: дело заявки не его. Имя экрана в ссылке — из снимка
    // его беседы на «Моих задачах».
    await guest().say('/tasks');
    const screen = (
      (await Bun.file(
        conversationFile(world, GUEST_ENROLL_TG),
      ).json()) as Snapshot
    ).screen.instance.address.screen;
    const code = 'foreignTaskLink_enroll'; // 22 знака — формат LINK_CODE
    const links = join(world.dbDir, OPEN_SCHOOL_BOT_LINKS);
    await mkdir(links, { recursive: true });
    await Bun.write(
      join(links, `${code}.json`),
      JSON.stringify({
        screen,
        params: { kind: 'stream.enrollmentRequest', key: request.uuid },
      }),
    );

    await guest().say(`/start ${code}`);

    expect(guest().last().text).toContain(QUESTIONNAIRE_HEAD);
    expect(guest().last().text).not.toContain('просится в поток');
  });

  test('Е-5. перезапуск со сверкой до решения — второго «Нового дела» нет, в меню «📋 Мои задачи (1)»', async () => {
    await newCase();

    world = await world.restart();
    await world.app.runJob(StreamModuleDef, SyncStudentTasksJobDef);
    await world.settled();

    expect(linesWith(mentor(), NEW_CASE)).toHaveLength(1);
    await mentor().say('/start');
    expect(labelsOf(mentor().last())).toContain(TASKS_BUTTON);
  });

  /**
   * «Новое дело» по заявке гостя, его кнопка — «✅ Принять» прежнего
   * уведомления `enrollmentRequested` (действие `approve` ушло в Т3): подмена
   * записи кнопки в снимке беседы между остановкой и стартом.
   */
  const staleApprove = async (): Promise<{
    line: BotChatLine;
    button: string;
  }> => {
    const line = await newCase();
    const request = await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM);
    if (request === undefined) throw new Error('нет заявки гостя');
    const button = buttonData(line, TO_TASK);
    world = await world.restart();
    const file = conversationFile(world, MENTOR_TG);
    const snapshot = (await Bun.file(file).json()) as Snapshot;
    const index = snapshot.refs.findIndex((ref) => ref.ref === button);
    if (index < 0) throw new Error('в снимке нет кнопки уведомления');
    snapshot.refs[index] = {
      ref: button,
      kind: 'notice',
      notification: 'enrollmentRequested',
      action: 'approve',
      input: { streamId: ACTIVE_STREAM, studentId: request.uuid },
      label: REQUEST_APPROVE,
    };
    await Bun.write(file, JSON.stringify(snapshot));
    world = await world.restart();
    return { line, button };
  };

  test('Е-6. лежащее «Заявка в поток» без живого экрана: «✅ Принять» прежнего уведомления — главное меню новым сообщением с «Кнопка устарела.» над ним, заявка ждёт', async () => {
    const { line, button } = await staleApprove();
    const lines = mentor().lines().length;

    await mentor().tap(button, line.message_id);
    await world.settled();

    // Без живого экрана (dmg-ui 0.46, D-UI-199): вход «в начало» новым
    // сообщением с заметкой, ответ на нажатие — без текста (spec SC-13).
    expect(world.lastAnswer()).toBeUndefined();
    expect(mentor().lines()).toHaveLength(lines + 1);
    const menu = mentor().last();
    expect(
      menu.text.startsWith(`${OPEN_SCHOOL_BOT_TEXTS.unknownRef}\n\n`),
    ).toBe(true);
    expect(labelsOf(menu)).toContain(TASKS_BUTTON);
    expect(
      await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM),
    ).toMatchObject({ status: 'requested' });
  });

  test('Е-6а. лежащее «Заявка в поток» при живом экране: «✅ Принять» — «Кнопка устарела.» ответом, живой экран не тронут, заявка ждёт', async () => {
    const { line, button } = await staleApprove();
    await mentor().say('/start');
    const live = mentor().last();
    const lines = mentor().lines().length;

    await mentor().tap(button, line.message_id);
    await world.settled();

    // Живой экран есть — по принципу «Прошлое сообщение — история» он не
    // трогается, ответ — текст `unknownRef` (R-43, случай Ф2).
    expect(world.lastAnswer()).toBe(OPEN_SCHOOL_BOT_TEXTS.unknownRef);
    expect(mentor().lines()).toHaveLength(lines);
    expect(mentor().last()).toEqual(live);
    expect(
      await studentIn(world, GUEST_ENROLL_TG, ACTIVE_STREAM),
    ).toMatchObject({ status: 'requested' });
  });
});

/** «Карточка потока → «📨 Заявки» → заявка»: экран заявки у ментора. */
async function toRequestScreen(mentor: BotPerson): Promise<void> {
  await mentor.say('/start');
  await mentor.press('🏫 Школа');
  await mentor.press('📚 Потоки');
  await mentor.press(ACTIVE_ROW);
  await pressStarting(mentor, '📨 Заявки');
  await pressStarting(mentor, 'Гость');
}

/** Кнопка последнего сообщения, подпись которой начинается с `prefix`. */
async function pressStarting(person: BotPerson, prefix: string): Promise<void> {
  const label = labelsOf(person.last()).find((text) => text.startsWith(prefix));
  if (label === undefined) throw new Error(`нет кнопки «${prefix}…»`);
  await person.press(label);
}

describe('«Новое дело» у организаторов: заявка в группу и участник без основания (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);
  const organizerB = () => world.person(ORGANIZER_B_TG);

  beforeEach(async () => {
    world = await BotWorld.create('tasks-new-case-e2e', { world: TASKS_WORLD });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('Е-7. заявка в группу → каждому организатору «📋 Новое дело: Аскар просится в группу студентов.» → «▶️ К задаче» — карточка заявки; «Заявки в группу студентов» нет', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(
      () =>
        linesWith(organizerA(), NEW_CASE).length > 0 &&
        linesWith(organizerB(), NEW_CASE).length > 0,
    );
    await world.settled();

    for (const organizer of [organizerA(), organizerB()]) {
      expect(organizer.lines().map((line) => line.text)).toEqual([
        '📋 Новое дело: Аскар просится в группу студентов.',
      ]);
    }
    const [line] = linesWith(organizerA(), NEW_CASE);
    if (line === undefined) throw new Error('нет «Нового дела»');
    await organizerA().tap(buttonData(line, TO_TASK), line.message_id);

    expect(organizerA().last().text).toContain('Аскар');
    expect(labelsOf(organizerA().last())).toContain(APPROVE);
  });

  test('Е-7. вошёл без основания → «📋 Новое дело: в группе студентов участник без основания: Аскар.» → «▶️ К задаче» → «📋 Весь список» — экран «Участники без основания»', async () => {
    await world.receive(
      world.updates.joined(STUDENT_GROUP, ASKAR_TG, ASKAR_TG),
    );
    await waitUntil(() => linesWith(organizerA(), NEW_CASE).length > 0);
    await world.settled();

    expect(
      organizerA()
        .lines()
        .map((l) => l.text),
    ).toEqual([
      '📋 Новое дело: в группе студентов участник без основания: Аскар.',
    ]);
    const [line] = linesWith(organizerA(), NEW_CASE);
    if (line === undefined) throw new Error('нет «Нового дела»');
    await organizerA().tap(buttonData(line, TO_TASK), line.message_id);
    expect(organizerA().last().text).toContain(OUTSIDER_HEAD);

    await organizerA().press(ALL_OUTSIDERS);

    expect(organizerA().last().text).toContain(GroupOutsidersScreenDef.label);
    expect(organizerA().last().text).toContain('Аскар');
  });
});
