import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { ListMyTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { GroupOutsiderExcludedNotificationDef } from '@o-scl/ui';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { BotWorld } from '../helpers/bot-world';
import { waitUntil } from '../helpers/wait-until';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../worlds';

// «Мои задачи» организатора на `dmg-ui`. Путь, которого нет ниже: заявка в
// группу студентов сквозь настоящие реакции потоков и модуль задач открывает
// дело у каждого организатора (кнопка меню с числом, `/tasks`), решение на
// карточке уходит в Telegram ровно одним `approveChatJoinRequest` и
// закрывает дело у всех организаторов.
// Граница: тексты — снимки примеров `myTasks` и `homeMenu`, ветки карточки
// (листание, «уже решено», незнакомое дело, шаг слова «Отклонить» и
// «Исключить») — код экрана (`my-tasks.scode.test.ts`), гонку двух организаторов держит
// `REQUEST_NOT_PENDING` домена и перехват экрана. Реакции потоков, которые
// открывают и закрывают дела, идут после события без порядка с беседой: тест
// дожидается их явно, а экран решившего от них не зависит — задачу решённого
// дела код экрана не показывает, даже если реакция её ещё не закрыла (это
// держит `my-tasks.scode.test.ts`). Участник без основания: вход в группу
// открывает дело у каждого организатора, «Оставить» на карточке закрывает его у
// всех и в Telegram ничего не делает; «Исключить» с карточки со словом —
// бан и исключённому «ты больше не в группе» со словом и ссылкой обратно. Группа студентов —
// `TEST_SCHOOL.studentGroup.id`.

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
const NOTHING = 'Ничего не ждёт. Новое дело придёт сообщением';
const MENU_TASKS = '📋 Мои задачи';
const OUTSIDER_HEAD = '🚪 Участник без основания';
const KEEP = '✅ Оставить';
const KEEP_CONFIRM = 'Оставить в группе студентов школы?';
const KEPT = '✅ Участник оставлен в группе студентов: Аскар';
const EXCLUDE = '🚪 Исключить';
const EXCLUDED = '🚪 Участник исключён из группы студентов: Аскар';
const EXCLUDED_TEXT = 'Ты больше не в группе студентов школы';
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
    await organizer.press('↩️ Главное меню');
    expect(labelsOf(organizer.last())).toEqual(menu);
    await organizer.press(TASKS_BUTTON);

    await organizer.press('👤 Профиль');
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

  test('после перевода часов приложения на двое суток карточка заявки: «⏳ Ждёт: подана сегодня», затем «Ждёт: 2 дн.» (часы приложения, не системные)', async () => {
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
