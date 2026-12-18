import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  GetStudentProgressUcDef,
  NoticeLingeringRequestsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  SetDirectChannelUcDef,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import {
  GroupOutsiderExcludedNotificationDef,
  GroupOutsidersScreenDef,
} from '@o-scl/ui';
import { UserCaller } from 'dmg-core';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { BotWorld, buttonData } from '../helpers/bot-world';
import { dropStudent } from '../helpers/student-fate';
import { waitUntil } from '../helpers/wait-until';
import { CORE_EDUCATION_WORLD, type WorldDefinition } from '../worlds';

// Группа студентов школы на `dmg-ui`. Пути и эффекты, которых нет ниже:
// - студент вышел из группы → ментору его потока «покинул группу» со ссылкой
//   на карточку, запись не меняется (Д);
// - студент ушёл с потока после перезапуска процесса → исключение из группы
//   (бан и сразу разбан) ровно один раз: подписки реакций после `restart` (С);
// - организатор школы без Telegram: доставки нет, `warn`; настоящему
//   организатору «📋 Новое дело» о постороннем доходит (Н; якорь Ф7, M31);
// - заявка без основания → организатору «📋 Новое дело» → «▶️ К задаче» →
//   карточка дела → «Принять заявку» / «Отклонить заявку» →
//   `approveChatJoinRequest` / `declineChatJoinRequest` ровно один; подавшему —
//   «дошла», при «Принять» — «приняли», при отказе — «не приняли» со словом
//   организатора, если оно есть (П, С); итог на карточке и второй
//   организатор — `tasks.e2e.test.ts`;
// - заявка ждёт 3 дня → Job `noticeLingeringRequests` по часам мира: подавшему
//   «ещё ждёт решения», организатору отдельного сообщения нет (о заявке —
//   утренняя сводка «Моих задач»); на следующий день повторный прогон молчит (П, С);
// - лежащая кнопка прежнего напоминания организатору «ждёт 3 дня» (экран заявки
//   снят): «Прежний экран не восстановлен — начнём сначала.» и главное меню с
//   «📋 Мои задачи (N)», решения нет (С);
// - заявка того, у кого основание есть (студент потока): бот одобряет сам,
//   «приняли» не приходит — уведомление уходит только по решению организатора (С);
// - вошедший в обход → организатору «📋 Новое дело» → «▶️ К задаче» →
//   «📋 Весь список» — «Участники без основания» → «🚪 Исключить» → «Да» → бан
//   и сразу разбан, список пуст; исключённому — «ты больше не в группе» без
//   слова (П, С);
// - человек без аккаунта группой не регистрируется: вошедшего напрямую бот
//   убирает и сообщает организатору, заявку отклоняет и просит сначала открыть
//   бота, заблокировавшему бота отклоняет молча (С; ветки — `student-group-guard`);
// Граница: тексты — снимки, ветки — код экрана. Основания, повторы сигналов и
// заявок, получатели уведомлений, чужие группы, эхо бота, подтверждения и
// «Нет», отказы Telegram — тесты домена (`GroupAdmissionDcs`, `GroupBasesDqs`,
// агрегат участника), UC участника и получателей, кода экрана
// `group-outsiders` и вклада `group-join-task`, оболочки (`open-school-communities`)
// и пакета `dmg-ui` (сообщества, сигналы Telegram).
// Группа студентов — `TEST_SCHOOL.studentGroup.id`, а не группа потока
// (потоки мира группы не заводят). «Ровно один» — после покоя мира `world.settled()`.

/** Кнопка-ссылка уведомления об исключении — подпись из Def: точный текст держит снимок. */
const ASK_BACK_ACTION = GroupOutsiderExcludedNotificationDef.actions.askBack;
if (ASK_BACK_ACTION === undefined) {
  throw new Error('нет действия askBack у уведомления groupOutsiderExcluded');
}
const ASK_BACK = ASK_BACK_ACTION.label;

const STUDENT_GROUP = TEST_SCHOOL.studentGroup.id;

const GUEST_TG = 1001; // «Гость»: профиль есть, учёбы нет
const ANDREY_TG = 1003; // «Андрей» — студент потока 2 (active)
const MENTOR_TG = 1004; // «Алексей» — ментор потоков мира (набор и идущий)
const MENTOR2_TG = 1009; // «Виктор» — ментор потока набора, добавленного миром
const ROOKIE_TG = 1020; // «Новобранец» — зачислен (`enrolled`) в поток Виктора
const QUITTER_TG = 1021; // «Бросивший» — запись `abandoned` в потоке 2
const OLD_MENTOR_TG = 1022; // «Старый Ментор» — ведёт только завершённый поток
const ORGANIZER_TG = 1030; // «Организатор» — организатор школы мира, не ментор
const STRANGER_TG = 999_001; // аккаунта нет и не будет: бот его не регистрирует
const NEWCOMER_TG = 424_242; // «Аскар», ник askar_zh: зарегистрирован, оснований в группе нет
const CONTROL_TG = 424_243; // «Контроль», без ника: зарегистрирован, оснований в группе нет

const ANDREY_RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';
const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_TITLE = 'JS Core — Поток 2';
const MENTOR2_STREAM_TITLE = 'Поток Виктора';
/** Организатор школы без профиля: ключ без записи среди людей мира — у него нет собеседника. */
const GHOST_ORGANIZER = 'ghost-organizer';

const CARD_LINK = 'Карточка потока';
/** Подпись ссылки прежнего напоминания организатору о заявке — `label` снятого экрана. */
const OLD_REQUEST_LINK = 'Заявка в группу студентов';
/** Адрес снятого экрана заявки — как его хранил снимок беседы. */
const OLD_REQUEST_SCREEN = 'openSchoolUi/streams/groupRequest';
const NOT_RESTORED = 'Прежний экран не восстановлен — начнём сначала.';
/** «Новое дело» организатору о заявке Аскара. */
const REQUEST_CASE = '📋 Новое дело: Аскар просится в группу студентов';
/** Ссылка «Нового дела» и переход карточки участника к списку. */
const TO_TASK = '▶️ К задаче';
const ALL_OUTSIDERS = '📋 Весь список';
const OUTSIDER = '📋 Новое дело: в группе студентов участник без основания';
const NO_OUTSIDERS = '✅ Участников без основания нет.';
/** Фрагменты уведомлений подавшему заявку. */
const RECEIVED_TEXT = 'Заявка в группу студентов дошла';
const APPROVED_TEXT = 'Тебя приняли в группу студентов';
const DECLINED_TEXT = 'Заявку в группу студентов не приняли';
const EXCLUDED_TEXT = 'Ты больше не в группе студентов школы';
const LINGERED_TEXT = 'Заявка в группу студентов ещё ждёт решения';
/** Варианты карточки дела «Заявка в группу студентов». */
const APPROVE = '✅ Принять заявку';
const DECLINE = '❌ Отклонить заявку';
const EXCLUDE_ASKAR = '🚪 Исключить: Аскар';
const LEFT_GROUP = 'покинул группу студентов';

/**
 * Мир `core-education` плюс: поток набора Виктора, зачисленный в него
 * Новобранец, Бросивший с записью `abandoned` в потоке 2, Старый Ментор,
 * чей единственный поток завершён, и Организатор — организатор школы мира.
 * Алексей ведёт и набор, и идущий поток.
 */
const GROUP_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-student-group',
  description:
    'Мир с менторами идущих потоков и без них, организатором школы, студентами по статусам',
  organizers: ['organizer'],
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    {
      key: 'rookie',
      name: 'Новобранец',
      telegramId: ROOKIE_TG,
      roles: ['GUEST'],
      registeredAt: 'T-5d',
    },
    {
      key: 'quitter',
      name: 'Бросивший',
      telegramId: QUITTER_TG,
      roles: ['GUEST'],
      registeredAt: 'T-30d',
      nick: 'quit_er',
    },
    {
      key: 'oldMentor',
      name: 'Старый Ментор',
      telegramId: OLD_MENTOR_TG,
      roles: ['MENTOR'],
      registeredAt: 'T-90d',
    },
    {
      key: 'organizer',
      name: 'Организатор',
      telegramId: ORGANIZER_TG,
      roles: ['GUEST'],
      registeredAt: 'T-90d',
    },
    {
      key: 'askar',
      name: 'Аскар',
      telegramId: NEWCOMER_TG,
      roles: ['GUEST'],
      registeredAt: 'T-3d',
      nick: 'askar_zh',
    },
    {
      key: 'control',
      name: 'Контроль',
      telegramId: CONTROL_TG,
      roles: ['GUEST'],
      registeredAt: 'T-3d',
    },
  ],
  streams: [
    ...(CORE_EDUCATION_WORLD.streams ?? []),
    {
      key: 'stream-mentor2-enrollment',
      title: MENTOR2_STREAM_TITLE,
      description: 'Набор у второго ментора.',
      courseKey: 'course-js-basics',
      moduleKey: 'mod-js-syntax',
      mentorKey: 'mentor2',
      status: 'enrollment',
      startedAt: 'T+7d',
    },
    {
      key: 'stream-old-completed',
      title: 'Давний поток',
      description: 'Завершённый поток: ментор не считается ведущим.',
      courseKey: 'course-js-basics',
      moduleKey: 'mod-js-syntax',
      mentorKey: 'oldMentor',
      status: 'completed',
      startedAt: 'T-120d',
    },
  ],
  students: [
    ...(CORE_EDUCATION_WORLD.students ?? []),
    {
      key: 'student-rookie',
      personKey: 'rookie',
      streamKey: 'stream-mentor2-enrollment',
      enrolledAt: 'T-1d',
      status: 'enrolled',
      steps: [],
    },
    {
      key: 'student-quitter',
      personKey: 'quitter',
      streamKey: 'stream-2-active',
      enrolledAt: 'T-15d',
      status: 'abandoned',
      steps: [],
    },
  ],
};

/** Тот же мир, но среди организаторов школы есть человек без профиля. */
const GHOST_WORLD: WorldDefinition = {
  ...GROUP_WORLD,
  name: 'core-education-student-group-ghost',
  organizers: ['organizer', GHOST_ORGANIZER],
};

const withText = (lines: readonly BotChatLine[], text: string) =>
  lines.filter((line) => line.text.includes(text));

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Строка слова организатора — с маркером «📝» (слова — снимки уведомлений). */
const hasNoteLine = (text: string) =>
  text.split('\n').some((line) => line.startsWith('📝'));

/** Журнал ответов на заявку (`approve`/`decline`) человеку `tg` в группе `chat`. */
const decisionsOf = (
  world: BotWorld,
  method: 'approveChatJoinRequest' | 'declineChatJoinRequest',
  tg: number,
  chat: number | string = STUDENT_GROUP,
) =>
  world.api.journal.filter(
    (call) =>
      call.method === method &&
      String(call.params.chat_id) === String(chat) &&
      call.params.user_id === tg,
  );

/** Журнал бана и разбана человека `tg` в группе `chat`. */
const exclusionsOf = (
  world: BotWorld,
  method: 'banChatMember' | 'unbanChatMember',
  chat: number | string = STUDENT_GROUP,
  tg: number = ANDREY_TG,
) =>
  world.api.journal.filter(
    (call) =>
      call.method === method &&
      String(call.params.chat_id) === String(chat) &&
      call.params.user_id === tg,
  );

/** Статус записи Андрея глазами ментора. */
const andreyStatus = async (world: BotWorld) => {
  const mentor = await world.app.userByTelegramId(MENTOR_TG);
  return expectOk(
    await world.app.apiApp.dispatch(
      StreamModuleDef,
      GetStudentProgressUcDef.command({ studentId: ANDREY_RECORD }),
      mentor,
      testTrace(),
    ),
  ).student.status;
};

describe('группа студентов: вступление и уход (BotWorld)', () => {
  let world: BotWorld;

  const mentor = () => world.person(MENTOR_TG);
  const mentor2 = () => world.person(MENTOR2_TG);

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-e2e', {
      world: GROUP_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('ушёл студент: ментору его потока — ссылка на карточку, статус записи не меняется', async () => {
    await world.receive(
      world.updates.left(STUDENT_GROUP, ANDREY_TG, ANDREY_TG),
    );
    await waitUntil(() => mentor().lines().length > 0);
    await world.settled();

    expect(mentor().lines()).toHaveLength(1);
    const notice = mentor().last();
    expect(notice.text).toContain('Андрей');
    expect(notice.text).toContain(STREAM_TITLE);
    expect(notice.text).toContain(LEFT_GROUP);
    expect(labelsOf(notice)).toEqual([CARD_LINK]);
    expect(mentor2().lines()).toEqual([]);
    expect(await andreyStatus(world)).toBe('active');

    await mentor().press(CARD_LINK);

    expect(mentor().last().text).toContain(STREAM_TITLE);
  });

  test('после перезапуска процесса реакция одна: исключение не удваивается', async () => {
    world = await world.restart();

    await dropStudent(world.app, {
      studentTelegramId: ANDREY_TG,
      streamId: STREAM_ID,
      studentId: ANDREY_RECORD,
    });
    await waitUntil(() => exclusionsOf(world, 'unbanChatMember').length > 0);
    await world.settled();

    expect(exclusionsOf(world, 'banChatMember')).toHaveLength(1);
    expect(exclusionsOf(world, 'unbanChatMember')).toHaveLength(1);
  });
});

describe('группа студентов: получатель без собеседника (BotWorld)', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-ghost-e2e', {
      world: GHOST_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('организатор школы без Telegram: доставки ему нет, в логе warn; настоящему организатору уведомление доходит', async () => {
    await world.receive(
      world.updates.joined(STUDENT_GROUP, NEWCOMER_TG, NEWCOMER_TG),
    );
    await waitUntil(
      () =>
        world.person(ORGANIZER_TG).lines().length > 0 &&
        world.logger.records.some(
          (record) =>
            record.level === 'warn' &&
            record.message.includes('нет собеседника'),
        ),
    );
    await world.settled();

    expect(
      world.logger.records.some(
        (record) =>
          record.level === 'warn' && record.message.includes('нет собеседника'),
      ),
    ).toBe(true);
    expect(world.logger.records.some((r) => r.level === 'error')).toBe(false);
    expect(withText(world.person(ORGANIZER_TG).lines(), OUTSIDER)).toHaveLength(
      1,
    );
    expect(world.person(MENTOR_TG).lines()).toEqual([]);
  });
});

describe('группа студентов: заявки на вход (BotWorld)', () => {
  let world: BotWorld;

  const organizer = () => world.person(ORGANIZER_TG);

  /** Заявка Аскара (персона мира) без основания. */
  const askarRequests = () =>
    world.receive(world.updates.joinRequest(STUDENT_GROUP, NEWCOMER_TG));

  /** Организатор открыл карточку дела по «▶️ К задаче» «Нового дела» о заявке Аскара. */
  const openRequest = async () => {
    await askarRequests();
    await waitUntil(
      () => withText(organizer().lines(), REQUEST_CASE).length > 0,
    );
    await organizer().press(TO_TASK);
  };

  /** Сообщения подавшему без «ещё ждёт решения» — его даёт путь входа через напоминание. */
  const applicantLines = () =>
    world
      .person(NEWCOMER_TG)
      .lines()
      .filter((line) => !line.text.includes(LINGERED_TEXT));

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-requests-e2e', {
      world: GROUP_WORLD,
      clock: {},
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('«Принять заявку» с карточки дела → approveChatJoinRequest ровно один; подавшему — «дошла», затем «приняли» со ссылкой на группу', async () => {
    await openRequest();

    await organizer().press(APPROVE);
    await waitUntil(
      () =>
        decisionsOf(world, 'approveChatJoinRequest', NEWCOMER_TG).length > 0,
    );
    await waitUntil(() => applicantLines().length >= 2);
    await world.settled();

    expect(
      decisionsOf(world, 'approveChatJoinRequest', NEWCOMER_TG),
    ).toHaveLength(1);
    expect(decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG)).toEqual(
      [],
    );
    const lines = applicantLines();
    expect(lines).toHaveLength(2);
    expect(lines[0]?.text).toContain(RECEIVED_TEXT);
    expect(lines[1]?.text).toContain(APPROVED_TEXT);
    expect(
      (lines[1] as BotChatLine).keyboard.flat().some((b) => 'url' in b),
    ).toBe(true);
  });

  test('«Отклонить заявку» с карточки дела: шаг поля «Слово организатора» вместо «Да»; слово → declineChatJoinRequest ровно один; подавшему — «дошла», затем «не приняли» со словом', async () => {
    await openRequest();

    await organizer().press(DECLINE);
    const step = organizer().last().text;
    expect(step).toContain('Слово организатора');
    expect(step).toContain('необязательно');
    expect(labelsOf(organizer().last())).not.toContain('Да');
    expect(decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG)).toEqual(
      [],
    );

    await organizer().say('Набор в январе');
    await waitUntil(
      () =>
        decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG).length > 0,
    );
    await waitUntil(() => applicantLines().length >= 2);
    await world.settled();

    expect(
      decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG),
    ).toHaveLength(1);
    expect(decisionsOf(world, 'approveChatJoinRequest', NEWCOMER_TG)).toEqual(
      [],
    );
    const lines = applicantLines();
    expect(lines).toHaveLength(2);
    expect(lines[0]?.text).toContain(RECEIVED_TEXT);
    expect(lines[1]?.text).toContain(DECLINED_TEXT);
    expect(lines[1]?.text).toContain('Набор в январе');
    expect(hasNoteLine(lines[1]?.text ?? '')).toBe(true);
    expect(labelsOf(lines[1] as BotChatLine)).toEqual(['Школа']);
  });

  test('«Отклонить заявку» без слова («Отклонить без слова»): отказ уходит, подавшему «не приняли» без строки «От организатора»', async () => {
    await openRequest();

    await organizer().press(DECLINE);
    await organizer().press('Отклонить без слова');
    await waitUntil(
      () =>
        decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG).length > 0,
    );
    await waitUntil(() => applicantLines().length >= 2);

    const notice = world.person(NEWCOMER_TG).last();
    expect(notice.text).toContain(DECLINED_TEXT);
    expect(hasNoteLine(notice.text)).toBe(false);
  });

  test('заявка с основанием (студент потока): бот одобряет молча, организатору заявка не приходит (кому «приняли» не уходит — `group-join-approved.ncode.test.ts`)', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, ANDREY_TG));
    await waitUntil(
      () => decisionsOf(world, 'approveChatJoinRequest', ANDREY_TG).length > 0,
    );
    await world.settled();

    expect(
      decisionsOf(world, 'approveChatJoinRequest', ANDREY_TG),
    ).toHaveLength(1);
    expect(decisionsOf(world, 'declineChatJoinRequest', ANDREY_TG)).toEqual([]);
    expect(organizer().lines()).toEqual([]);
    expect(world.person(ANDREY_TG).lines()).toEqual([]);
  });
});

describe('группа студентов: заявка ждёт дольше срока (BotWorld)', () => {
  let world: BotWorld;
  const DAY = 24 * 60 * 60 * 1000;

  const organizer = () => world.person(ORGANIZER_TG);
  const applicant = () => world.person(NEWCOMER_TG);

  const runLinger = async () =>
    expectOk(
      await world.app.runJob(StreamModuleDef, NoticeLingeringRequestsJobDef),
    );

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-linger-e2e', {
      world: GROUP_WORLD,
      clock: {},
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('заявка без основания ждёт 3 дня → подавшему «ещё ждёт решения», организатору отдельного сообщения нет; повторный прогон на следующий день — тишина', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, NEWCOMER_TG));
    await waitUntil(() => organizer().lines().length > 0);
    await waitUntil(() => applicant().lines().length > 0);

    await runLinger();
    await world.settled();
    expect(applicant().lines()).toHaveLength(1);
    expect(organizer().lines()).toHaveLength(1);

    world.app.clock?.advance(3 * DAY);
    await runLinger();
    await waitUntil(() => applicant().lines().length >= 2);
    await world.settled();

    expect(applicant().lines()).toHaveLength(2);
    expect(applicant().last().text).toContain(LINGERED_TEXT);
    expect(organizer().lines()).toHaveLength(1);

    world.app.clock?.advance(DAY);
    await runLinger();
    await world.settled();

    expect(applicant().lines()).toHaveLength(2);
    expect(organizer().lines()).toHaveLength(1);
  });
});

describe('группа студентов: исключение постороннего (BotWorld)', () => {
  let world: BotWorld;

  const organizer = () => world.person(ORGANIZER_TG);

  /**
   * Аскар вошёл в обход; организатор открыл «Участники без основания»:
   * «📋 Новое дело» → «▶️ К задаче» → «📋 Весь список» на карточке участника.
   */
  const openOutsiders = async () => {
    await world.receive(
      world.updates.joined(STUDENT_GROUP, NEWCOMER_TG, NEWCOMER_TG),
    );
    await waitUntil(() => organizer().lines().length > 0);
    const notice = organizer().last();
    await organizer().tap(buttonData(notice, TO_TASK), notice.message_id);
    await organizer().press(ALL_OUTSIDERS);
  };

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-exclude-e2e', {
      world: GROUP_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('экран со строкой «— Аскар (@askar_zh), вошёл …» и кнопкой «🚪 Исключить: Аскар»; подтверждение «Да» — бан и сразу разбан человека в группе студентов; список пуст; исключённому — «ты больше не в группе» без слова организатора', async () => {
    await openOutsiders();
    const screen = organizer().last();

    expect(screen.text).toContain(GroupOutsidersScreenDef.label);
    expect(screen.text).toMatch(
      /— Аскар \(@askar_zh\), вошёл \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/,
    );
    expect(labelsOf(screen)).toContain(EXCLUDE_ASKAR);

    await organizer().press(EXCLUDE_ASKAR);

    expect(organizer().last().text).toContain(
      'Исключить участника из группы студентов школы?',
    );
    expect(
      exclusionsOf(world, 'banChatMember', STUDENT_GROUP, NEWCOMER_TG),
    ).toEqual([]);

    await organizer().press('Да');
    await waitUntil(
      () =>
        exclusionsOf(world, 'unbanChatMember', STUDENT_GROUP, NEWCOMER_TG)
          .length > 0,
    );
    await world.settled();

    expect(
      exclusionsOf(world, 'banChatMember', STUDENT_GROUP, NEWCOMER_TG),
    ).toHaveLength(1);
    expect(
      exclusionsOf(world, 'unbanChatMember', STUDENT_GROUP, NEWCOMER_TG),
    ).toHaveLength(1);
    const methods = world.api.journal.map((call) => call.method);
    expect(methods.indexOf('banChatMember')).toBeLessThan(
      methods.indexOf('unbanChatMember'),
    );
    expect(organizer().last().text).toContain(NO_OUTSIDERS);
    expect(
      withText(
        organizer().lines(),
        '🚪 Участник исключён из группы студентов: Аскар.',
      ),
    ).toHaveLength(1);
    await waitUntil(() => world.person(NEWCOMER_TG).lines().length > 0);
    await world.settled();
    const lines = world.person(NEWCOMER_TG).lines();
    expect(lines).toHaveLength(1);
    expect(lines[0]?.text).toContain(EXCLUDED_TEXT);
    expect(hasNoteLine(lines[0]?.text ?? '')).toBe(false);
    expect(labelsOf(lines[0] as BotChatLine)).toEqual([ASK_BACK, 'Школа']);
  });
});

describe('группа студентов: человек без аккаунта (BotWorld)', () => {
  let world: BotWorld;

  const organizer = () => world.person(ORGANIZER_TG);

  /** Человек с аккаунтом: бот его создаёт только по личному обращению. */
  const hasAccount = async (tg: number) =>
    (await world.app.callers.resolveByTelegramId(tg, testTrace())) instanceof
    UserCaller;

  /** Контроль: зарегистрированный посторонний вступил — организатору прежнее «вошёл без основания». */
  const controlOutsider = async () => {
    const before = withText(organizer().lines(), OUTSIDER).length;
    await world.receive(
      world.updates.joined(STUDENT_GROUP, CONTROL_TG, CONTROL_TG),
    );
    await waitUntil(
      () => withText(organizer().lines(), OUTSIDER).length > before,
    );
    await world.settled();
  };

  /** Контроль: заявка зарегистрированного постороннего — организатору одно сообщение. */
  const controlRequest = async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, CONTROL_TG));
    await waitUntil(() => organizer().lines().length > 0);
    await world.settled();
  };

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-stranger-e2e', {
      world: GROUP_WORLD,
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('вошёл по ссылке без аккаунта: бан, организатору одно сообщение без «вошёл без основания», записи нет', async () => {
    await world.receive(
      world.updates.joined(STUDENT_GROUP, STRANGER_TG, STRANGER_TG),
    );
    await waitUntil(() => organizer().lines().length > 0);
    await world.settled();

    expect(
      exclusionsOf(world, 'banChatMember', STUDENT_GROUP, STRANGER_TG),
    ).toHaveLength(1);
    expect(organizer().lines()).toHaveLength(1);
    expect(organizer().last().text).not.toContain(OUTSIDER);
    for (const tg of [
      MENTOR_TG,
      MENTOR2_TG,
      ANDREY_TG,
      GUEST_TG,
      STRANGER_TG,
    ]) {
      expect(world.person(tg).lines()).toEqual([]);
    }
    expect(await hasAccount(STRANGER_TG)).toBe(false);

    await controlOutsider();

    expect(withText(organizer().lines(), OUTSIDER)).toHaveLength(1);
    expect(organizer().last().text).toContain('Контроль');
  });

  test('заявка без аккаунта: отклонена, человеку одно сообщение «сначала открой бота», организатору тишина, записи нет', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, STRANGER_TG));
    await waitUntil(() => world.person(STRANGER_TG).lines().length > 0);
    await world.settled();

    expect(
      decisionsOf(world, 'declineChatJoinRequest', STRANGER_TG),
    ).toHaveLength(1);
    expect(decisionsOf(world, 'approveChatJoinRequest', STRANGER_TG)).toEqual(
      [],
    );
    expect(world.person(STRANGER_TG).lines()).toHaveLength(1);
    const notice = world.person(STRANGER_TG).last();
    expect(notice.text).toContain('/start');
    expect(notice.text).toMatch(/заявк/);
    expect(organizer().lines()).toEqual([]);
    expect(await hasAccount(STRANGER_TG)).toBe(false);

    await controlRequest();

    expect(organizer().lines()).toHaveLength(1);
    expect(organizer().last().text).toContain('Контроль');
  });

  // «Закрыт» — и заблокировал, и не открывал новый бот после переезда.
  test('заявка того, у кого личный канал закрыт: отклонена, одно сообщение в чат заявки, организатору тишина', async () => {
    expectOk(
      await world.app.apiApp.dispatch(
        UserModuleDef,
        SetDirectChannelUcDef.command({ directChannel: 'blocked' }),
        await world.app.userByTelegramId(NEWCOMER_TG),
        testTrace(),
      ),
    );

    await world.receive(world.updates.joinRequest(STUDENT_GROUP, NEWCOMER_TG));
    await world.settled();

    expect(
      decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG),
    ).toHaveLength(1);
    expect(world.person(NEWCOMER_TG).lines()).toHaveLength(1);
    const notice = world.person(NEWCOMER_TG).last();
    expect(notice.text).toContain('/start');
    expect(notice.text).toMatch(/заявк/);
    expect(organizer().lines()).toEqual([]);

    await controlRequest();

    expect(organizer().lines()).toHaveLength(1);
    expect(organizer().last().text).toContain('Контроль');
  });
});

/** Снимок беседы: ссылки кнопок — как их пишет беседа. */
type Snapshot = { refs: Record<string, unknown>[] };

/** Файл снимка беседы человека `tg`: имя — sha256 его чата. */
const conversationFile = (world: BotWorld, tg: number): string =>
  join(
    world.conversations,
    `${createHash('sha256').update(String(tg)).digest('hex')}.json`,
  );

describe('группа студентов: лежащая кнопка прежнего напоминания организатору (BotWorld)', () => {
  let world: BotWorld;

  const organizer = () => world.person(ORGANIZER_TG);

  beforeEach(async () => {
    world = await BotWorld.create('streams-group-old-reminder-e2e', {
      world: GROUP_WORLD,
      clock: {},
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('кнопка «Заявка в группу студентов» прежнего «ждёт 3 дня» (экран заявки снят): «Прежний экран не восстановлен…» и главное меню с «📋 Мои задачи (1)», решения нет, ошибок в логе нет', async () => {
    await world.receive(world.updates.joinRequest(STUDENT_GROUP, NEWCOMER_TG));
    await waitUntil(
      () => withText(organizer().lines(), REQUEST_CASE).length > 0,
    );
    const [line] = withText(organizer().lines(), REQUEST_CASE);
    if (line === undefined) throw new Error('нет «Нового дела»');
    const button = buttonData(line, TO_TASK);
    // Снимок прежней версии: кнопка уведомления вела на экран заявки.
    world = await world.restart();
    const file = conversationFile(world, ORGANIZER_TG);
    const snapshot = (await Bun.file(file).json()) as Snapshot;
    const index = snapshot.refs.findIndex((ref) => ref.ref === button);
    if (index < 0) throw new Error('в снимке нет кнопки уведомления');
    const participantId = (
      snapshot.refs[index]?.address as { params?: Record<string, unknown> }
    )?.params?.key;
    snapshot.refs[index] = {
      ref: button,
      kind: 'open',
      address: {
        screen: OLD_REQUEST_SCREEN,
        params: { participantId: participantId ?? 'unknown' },
      },
      label: OLD_REQUEST_LINK,
    };
    await Bun.write(file, JSON.stringify(snapshot));
    world = await world.restart();
    const lines = organizer().lines().length;

    await organizer().tap(button, line.message_id);
    await world.settled();

    expect(
      organizer()
        .lines()
        .slice(lines)
        .map((one) => one.text),
    ).toEqual([NOT_RESTORED, expect.stringContaining('Привет')]);
    expect(labelsOf(organizer().last())).toContain('📋 Мои задачи (1)');
    expect(decisionsOf(world, 'approveChatJoinRequest', NEWCOMER_TG)).toEqual(
      [],
    );
    expect(decisionsOf(world, 'declineChatJoinRequest', NEWCOMER_TG)).toEqual(
      [],
    );
    expect(world.logger.records.some((r) => r.level === 'error')).toBe(false);
  });
});
