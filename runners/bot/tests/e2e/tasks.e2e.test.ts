import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { ListMyTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { GroupOutsiderExcludedNotificationDef } from '@o-scl/ui';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OPEN_SCHOOL_BOT_LINKS } from '../../src/ui/open-school-bot.const';
import { BotWorld, buttonData } from '../helpers/bot-world';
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
// Граница: тексты — снимки примеров `myTasks` и `homeMenu` и тесты кода
// вкладов (здесь — только строка «что будет» у «Принять заявку» и имена);
// ряды клавиатуры живой карточки каждого вклада — здесь: снимок сервиса
// кнопок вклада не рисует (решения — первым рядом, выход — последним);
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
/** Строка варианта «подпись — что будет» под сведениями карточки заявки. */
const APPROVE_EFFECT = `${APPROVE} — войдёт в группу студентов и получит сообщение`;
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
const GUEST_TG = 1001; // «Гость» мира `core-education`
const POOL_CARD = 'Тест. Курс'; // курс с анкетой из трёх вопросов
const QUESTIONNAIRE_HEAD = '📝 Завершить анкету';
const PROFILE = '👤 Профиль';
const MAIN_MENU = '↩️ Главное меню';
const RESUME = '▶️ Продолжить анкету';
const ABANDON = '⏹ Прервать анкету';
/** Ожидание «больше ничего не придёт» — у подставного Telegram нет события «тишина». */
const QUIET_MS = 200;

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

/** Ряды клавиатуры сообщения: подписи кнопок по рядам. */
const rowsOf = (line: BotChatLine): string[][] =>
  line.keyboard.map((row) => row.map((button) => button.text));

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

    await organizerA().say('/start');
    expect(labelsOf(organizerA().last())).toContain(TASKS_BUTTON);

    await organizerA().say('/tasks');
    expect(organizerA().last().text).toContain('Аскар');
    expect(organizerA().last().text).toContain(APPROVE_EFFECT);
    expect(rowsOf(organizerA().last())).toEqual([
      [APPROVE, DECLINE],
      [PROFILE],
      [MAIN_MENU],
    ]);
    await organizerA().press(APPROVE);
    await waitUntil(() => approvalsOf(world).length > 0);
    await Bun.sleep(QUIET_MS);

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
    await Bun.sleep(QUIET_MS);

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

  test('начал анкету и ушёл → /tasks: «Завершить анкету», «Осталось вопросов»; «Продолжить» — текущий вопрос; «Прервать» → «Да» — «Ничего не ждёт»', async () => {
    await openCard(POOL_CARD);
    await guest().press('🎓 Хочу пройти курс');
    await guest().press('▶️ Начать анкету');
    await guest().press('1');
    const question = guest().last().text;
    expect(question).toMatch(/\b2\b\D+\b3\b/);
    await waitUntil(async () => (await openTasksOf(world, GUEST_TG)) > 0);

    await guest().say('/tasks');
    expect(guest().last().text).toContain(QUESTIONNAIRE_HEAD);
    expect(guest().last().text).toContain('Осталось вопросов');
    expect(rowsOf(guest().last())).toEqual([[RESUME, ABANDON], [MAIN_MENU]]);
    await guest().press(RESUME);
    expect(guest().last().text).toBe(question);

    await guest().say('/tasks');
    await guest().press(ABANDON);
    await guest().press('Да');
    await Bun.sleep(QUIET_MS);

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

    await organizerA().say('/start');
    expect(labelsOf(organizerA().last())).toContain(TASKS_BUTTON);

    await organizerA().say('/tasks');
    expect(organizerA().last().text).toContain(OUTSIDER_HEAD);
    expect(organizerA().last().text).toContain('Аскар');
    expect(rowsOf(organizerA().last())).toEqual([
      [EXCLUDE, KEEP],
      [PROFILE],
      [MAIN_MENU],
    ]);
    await organizerA().press(KEEP);
    expect(organizerA().last().text).toContain(KEEP_CONFIRM);
    await organizerA().press('Да');
    await Bun.sleep(QUIET_MS);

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
    await Bun.sleep(QUIET_MS);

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
  refs: {
    ref: string;
    kind: string;
    screen: number;
    revision: number;
    action?: string;
    label?: string;
  }[];
};

describe('«Мои задачи»: лежащие снимки, ссылки и кнопки прежней версии экрана (BotWorld)', () => {
  let world: BotWorld;

  const organizerA = () => world.person(ORGANIZER_A_TG);

  /** Организатор на «Моих задачах» с заявкой Аскара; снимок беседы записан. */
  const onMyTasks = async (): Promise<void> => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ASKAR_TG));
    await waitUntil(async () => (await openTasksOf(world, ORGANIZER_A_TG)) > 0);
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

  test('кнопка прежнего показа (действие approve) после перезапуска — решения нет, ответ без текста и запись «дефект беседы», бот жив', async () => {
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
    await Bun.sleep(QUIET_MS);

    expect(approvalsOf(world)).toEqual([]);
    // Фактически (dmg-ui 0.43.0): действия нет в Def — беседа пишет в лог
    // «дефект беседы» и отвечает на кнопку без текста; сообщений нет,
    // карточка та же, бот жив — следующая команда работает.
    expect(world.api.journal.at(-1)?.method).toBe('answerCallbackQuery');
    expect(world.lastAnswer()).toBeUndefined();
    expect(organizerA().lines()).toHaveLength(lines);
    expect(
      world.logger.records
        .filter((record) => record.level === 'error')
        .map((record) => record.message),
    ).toEqual(['дефект беседы']);
    await organizerA().say('/tasks');
    expect(organizerA().last().text).toContain(APPROVE_EFFECT);
  });
});
