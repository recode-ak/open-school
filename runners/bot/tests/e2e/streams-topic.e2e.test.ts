import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  AnnounceTopicRemovalsJobDef,
  CompleteStreamUcDef,
  CreateStreamUcDef,
  RemoveStreamTopicsJobDef,
  SetNextPreferenceUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { BotWorld } from '../helpers/bot-world';
import { waitUntil } from '../helpers/wait-until';
import {
  CORE_EDUCATION_WORLD,
  type PersonDef,
  type StreamDef,
  type StudentDef,
  type WorldDefinition,
} from '../worlds';
import { deterministicUuid } from '../worlds/uuid';

// Тема потока в группе студентов. Эффекты сборки и пути, которых нет ниже:
// - новый поток → в группе создана тема с названием потока, ссылка записана в
//   поток, в теме одно приветствие со стартом по зоне школы и местом (С);
// - завершение → тема переименована с «🏁 », в неё одно сообщение с днём
//   удаления; тема, созданная человеком, не тронута (С);
// - срок жизни темы школы (`topicLifetimeDays`, 7 дней; якорь Ф7, M33): Job в
//   начале дня из сообщения удаляет тему и исключает выпускников без выбора,
//   за минуту до — не трогает; повторный прогон пуст (С, часы и задания);
// - за двое суток до удаления Job напоминает выпускникам без выбора одним
//   личным с днём и «Что дальше?», кнопка открывает выбор (Д).
// Каждый сценарий ждёт личные «Поток завершён» выпускникам без основания:
// доставка по событию завершения (Д). Граница: тексты — снимки, ветки — код
// экрана. Кому личное (выбравший «дальше», менторы), поток без темы, тема
// прежней группы — `StreamTopicLeaversDqs`, коды уведомлений, Job и ER темы.
// Группа студентов — `TEST_SCHOOL`; тема потока мира создаётся в Bot API до
// теста: первая тема группы — номер 2. «Ничего не придёт» — по покою мира `world.settled()`.

const STUDENT_GROUP = TEST_SCHOOL.studentGroup.id;
/** Ссылка на тему, которую тест создаёт в группе первой: номера тем в `MemoryBotApi` идут с 2. */
const OWN_TOPIC = `${STUDENT_GROUP}:2`;

const MENTOR_TG = 1004; // «Алексей» — ментор потоков мира
const MENTOR2_TG = 1009; // «Виктор» — ментор школы, у него запись выпускника
const ADV_TG = 1041; // «Айгуль» — прошла модуль, выбора нет
const NOT_TG = 1042; // «Бауржан» — не прошёл модуль, выбора нет
const STAYER_TG = 1043; // «Диана» — прошла модуль, выбрала «дальше»

const id = (prefix: string, key: string) =>
  deterministicUuid(`${prefix}:${key}`);
const STREAM_TOPIC = id('stream', 'stream-topic');

const TOPIC_TITLE = 'JS Core — Поток с темой';
/** Завершение на якоре мира (2026-09-23) + срок жизни темы школы, 7 дней. */
const REMOVAL_DAY = '30.09.2026';
/** Начало дня удаления по школе (Asia/Oral, UTC+5): 29.09 19:00 UTC. */
const REMOVAL_START = Date.UTC(2026, 8, 29, 19);
/** Окно напоминания открывается за двое суток до начала дня удаления. */
const ANNOUNCE_OPENS = REMOVAL_START - 2 * 24 * 60 * 60 * 1000;
/** Прогон напоминания — 09:00 по школе за два дня до удаления: 28.09 04:00 UTC. */
const ANNOUNCE_RUN = Date.UTC(2026, 8, 28, 4);

/** Место потока, заданное при создании: попадает в приветствие темы. */
const VENUE = 'ул. Щукина, 5';
const WHAT_NEXT = '🤔 Что дальше?';
const WANTS_NEXT = '🎯 Хочу учиться дальше';
const WANTS_REPEAT = '🔁 Хочу повторить';
const MANUAL_TOPIC = 'Общий разговор';
/** Заголовок сообщения о выводе из группы и кнопка хаба школы. */
const EXCLUDED = '🚪 Ты больше не в группе студентов школы';
const SCHOOL = 'Школа';

const learner = (key: string, name: string, telegramId: number): PersonDef => ({
  key,
  name,
  telegramId,
  roles: ['GUEST'],
  registeredAt: 'T-90d',
});

const stream = (extra: Partial<StreamDef> & Pick<StreamDef, 'key' | 'uuid'>) =>
  ({
    title: TOPIC_TITLE,
    description: 'Поток для e2e темы потока.',
    courseKey: 'course-js-basics',
    moduleKey: 'mod-js-syntax',
    mentorKey: 'dev',
    status: 'active',
    startedAt: 'T-15d',
    ...extra,
  }) satisfies StreamDef;

const graduate = (
  key: string,
  personKey: string,
  streamKey: string,
  status: 'advanced' | 'not_advanced',
): StudentDef => ({
  key,
  uuid: id('student', key),
  personKey,
  streamKey,
  enrolledAt: 'T-15d',
  status,
  steps: [],
});

/**
 * Мир `core-education` плюс поток с темой (идёт, тема создана ботом) и его
 * выпускники: Айгуль и Бауржан без выбора, Диана — с выбором «дальше»
 * (его делает тест), Виктор — ментор школы с записью выпускника.
 */
const TOPIC_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-stream-topic',
  description: 'Мир с потоком, у которого есть тема в группе студентов',
  persons: [
    ...(CORE_EDUCATION_WORLD.persons ?? []),
    learner('adv', 'Айгуль', ADV_TG),
    learner('not', 'Бауржан', NOT_TG),
    learner('stayer', 'Диана', STAYER_TG),
  ],
  streams: [
    ...(CORE_EDUCATION_WORLD.streams ?? []),
    stream({
      key: 'stream-topic',
      uuid: STREAM_TOPIC,
      topic: { handle: OWN_TOPIC },
    }),
  ],
  students: [
    ...(CORE_EDUCATION_WORLD.students ?? []),
    graduate('adv-topic', 'adv', 'stream-topic', 'advanced'),
    graduate('not-topic', 'not', 'stream-topic', 'not_advanced'),
    graduate('stayer-topic', 'stayer', 'stream-topic', 'advanced'),
    graduate('mentor2-topic', 'mentor2', 'stream-topic', 'advanced'),
  ],
};

const labelsOf = (line: BotChatLine) =>
  line.keyboard.flat().map((button) => button.text);

describe('E2E: тема потока в группе студентов', () => {
  let world: BotWorld;

  const adv = () => world.person(ADV_TG);
  const not = () => world.person(NOT_TG);
  /** Сообщения «Ты больше не в группе студентов школы» в чате человека. */
  const excludedNotes = (tg: number) =>
    world
      .person(tg)
      .lines()
      .filter((line) => line.text.includes(EXCLUDED));

  const clock = () => {
    const { clock: current } = world.app;
    if (current === undefined) throw new Error('у мира нет часов');
    return current;
  };

  const topics = () => world.api.topics(STUDENT_GROUP);
  const topicNames = () => topics().map((one) => one.name);
  const streamTopic = () => topics().find((one) => one.message_thread_id === 2);

  /** Темы, созданные ботом, и тема, которую создал человек. */
  const openTopics = async (title: string) => {
    for (const name of [title, MANUAL_TOPIC]) {
      const created = await world.api.createForumTopic({
        chat_id: STUDENT_GROUP,
        name,
      });
      expect(created.ok).toBe(true);
    }
  };

  const callsOf = (
    method: 'banChatMember' | 'unbanChatMember' | 'deleteForumTopic',
  ) => world.api.journal.filter((call) => call.method === method);

  /** Бан и разбан человека `tg` в группе студентов. */
  const exclusionsOf = (
    method: 'banChatMember' | 'unbanChatMember',
    tg: number,
  ) =>
    world.api.journal.filter(
      (call) =>
        call.method === method &&
        String(call.params.chat_id) === String(STUDENT_GROUP) &&
        call.params.user_id === tg,
    );

  const caller = (tg: number) => world.app.userByTelegramId(tg);

  const completeStream = async (streamId: string) => {
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        CompleteStreamUcDef.command({ streamId }),
        await caller(MENTOR_TG),
        testTrace(),
      ),
    );
  };

  const chooseNext = async (
    tg: number,
    preference: 'wants_next' | 'wants_repeat' | 'undecided',
  ) => {
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        SetNextPreferenceUcDef.command({ streamId: STREAM_TOPIC, preference }),
        await caller(tg),
        testTrace(),
      ),
    );
  };

  const runAnnounce = async () =>
    expectOk(
      await world.app.runJob(StreamModuleDef, AnnounceTopicRemovalsJobDef),
    );

  const runRemoval = async () =>
    expectOk(await world.app.runJob(StreamModuleDef, RemoveStreamTopicsJobDef));

  /** Поток с темой завершён; ждём переименование, сообщение в тему и два личных. */
  const completeTopicStream = async () => {
    await openTopics(TOPIC_TITLE);
    await chooseNext(STAYER_TG, 'wants_next');
    await completeStream(STREAM_TOPIC);
    await waitUntil(
      () =>
        (streamTopic()?.messages.length ?? 0) > 0 &&
        adv().lines().length > 0 &&
        not().lines().length > 0,
    );
    await world.settled();
  };

  const streamRows = async () =>
    JSON.parse(
      await readFile(join(world.dbDir, 'streams', 'streams.json'), 'utf8'),
    ) as Array<{
      uuid: string;
      title: string;
      topic?: { handle: string };
      topicRemovedAt?: number;
    }>;

  beforeEach(async () => {
    world = await BotWorld.create('streams-topic-e2e', {
      world: TOPIC_WORLD,
      clock: {},
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('новый поток: в группе студентов создана тема с названием потока, ссылка записана в поток, в теме — одно приветствие без ссылок со стартом и местом', async () => {
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        CreateStreamUcDef.command({
          title: 'Основы JS — Поток осени',
          description: 'Набор на первый модуль',
          moduleId: 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0',
          startDate: Date.UTC(2099, 0, 1, 14),
          venue: VENUE,
        }),
        await caller(MENTOR_TG),
        testTrace(),
      ),
    );
    await waitUntil(() => (topics()[0]?.messages.length ?? 0) > 0);
    await world.settled();

    expect(topicNames()).toEqual(['Основы JS — Поток осени']);
    const [welcome, ...rest] = topics()[0]?.messages ?? [];
    expect(rest).toEqual([]);
    expect(welcome?.text).toContain(
      'Это тема потока «Основы JS — Поток осени»',
    );
    expect(welcome?.text).toContain('📅 Старт: 01.01.2099 в 19:00 (UTC+5)');
    expect(welcome?.text).toContain(VENUE);
    expect(welcome?.keyboard).toEqual([]);
    const created = (await streamRows()).find(
      (row) => row.title === 'Основы JS — Поток осени',
    );
    expect(created?.topic?.handle).toBe(OWN_TOPIC);
  });

  test('завершение потока с темой: тема переименована с «🏁 » в начале, в неё одно сообщение без ссылок с датой удаления; тема, созданная человеком, не тронута', async () => {
    await completeTopicStream();

    expect(topicNames()).toEqual([`🏁 ${TOPIC_TITLE}`, MANUAL_TOPIC]);
    const [message, ...rest] = streamTopic()?.messages ?? [];
    expect(rest).toEqual([]);
    expect(message?.text).toContain(`Поток «${TOPIC_TITLE}» завершён.`);
    expect(message?.text).toContain(`${REMOVAL_DAY} тема потока удалится.`);
    expect(message?.keyboard).toEqual([]);
    expect(topics().find((one) => one.name === MANUAL_TOPIC)?.messages).toEqual(
      [],
    );
  });

  test('срок темы — день из сообщения: за минуту до его начала Job тему не трогает, в начале дня удаляет; исключены выпускники без выбора — каждому одно «Ты больше не в группе» с «Что дальше?» (К-15), остались выбравший и ментор — им ничего; повторный прогон пуст', async () => {
    await completeTopicStream();
    const warned = [adv().lines().length, not().lines().length];

    clock().set(REMOVAL_START - 60_000);
    await runRemoval();
    await world.settled();

    expect(callsOf('deleteForumTopic')).toEqual([]);
    expect(topics()).toHaveLength(2);

    clock().set(REMOVAL_START);
    await runRemoval();
    await waitUntil(
      () =>
        exclusionsOf('unbanChatMember', ADV_TG).length > 0 &&
        exclusionsOf('unbanChatMember', NOT_TG).length > 0,
    );
    await world.settled();

    expect(callsOf('deleteForumTopic')).toHaveLength(1);
    expect(topicNames()).toEqual([MANUAL_TOPIC]);
    for (const tg of [ADV_TG, NOT_TG]) {
      expect(exclusionsOf('banChatMember', tg)).toHaveLength(1);
      expect(exclusionsOf('unbanChatMember', tg)).toHaveLength(1);
    }
    for (const tg of [STAYER_TG, MENTOR2_TG]) {
      expect(exclusionsOf('banChatMember', tg)).toEqual([]);
    }
    await waitUntil(
      () =>
        excludedNotes(ADV_TG).length > 0 && excludedNotes(NOT_TG).length > 0,
    );
    await world.settled();
    for (const tg of [ADV_TG, NOT_TG]) {
      const notes = excludedNotes(tg);
      expect(notes).toHaveLength(1);
      expect(notes[0]?.text).toContain(`«${TOPIC_TITLE}» удалена`);
      expect(notes[0]?.keyboard.flat().map((button) => button.text)).toEqual([
        WHAT_NEXT,
        SCHOOL,
      ]);
    }
    expect([adv().lines().length, not().lines().length]).toEqual(
      warned.map((count) => count + 1),
    );
    expect(world.person(STAYER_TG).lines()).toEqual([]);
    expect(excludedNotes(MENTOR2_TG)).toEqual([]);

    const journal = world.api.journal.length;
    await runRemoval();
    await world.settled();

    expect(world.api.journal).toHaveLength(journal);
  }, 15_000);

  test('после удаления темы выбор с основанием («повторить») — тишина; «Пока не решил» — исключение и одно «Ты больше не в группе» с «Что дальше?» (К-15, П-5)', async () => {
    await completeTopicStream();
    clock().set(REMOVAL_START);
    await runRemoval();
    await waitUntil(() => excludedNotes(NOT_TG).length > 0);
    await world.settled();
    expect(exclusionsOf('banChatMember', STAYER_TG)).toEqual([]);

    await chooseNext(STAYER_TG, 'wants_repeat');
    await world.settled();

    expect(exclusionsOf('banChatMember', STAYER_TG)).toEqual([]);
    expect(world.person(STAYER_TG).lines()).toEqual([]);

    await chooseNext(STAYER_TG, 'undecided');
    await waitUntil(
      () =>
        excludedNotes(STAYER_TG).length > 0 &&
        exclusionsOf('unbanChatMember', STAYER_TG).length > 0,
    );
    await world.settled();

    expect(exclusionsOf('banChatMember', STAYER_TG)).toHaveLength(1);
    const notes = excludedNotes(STAYER_TG);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.text).toContain(`«${TOPIC_TITLE}» удалена`);
    expect(notes[0]?.keyboard.flat().map((button) => button.text)).toEqual([
      WHAT_NEXT,
      SCHOOL,
    ]);
  }, 15_000);

  test('за двое суток до удаления — напоминание: выпускникам без выбора одно личное с днём и «Что дальше?»; выбравший «дальше» и менторы — ничего; до окна тихо; повторный прогон пуст', async () => {
    await completeTopicStream();
    const warned = [adv().lines().length, not().lines().length];

    clock().set(ANNOUNCE_OPENS - 60_000);
    await runAnnounce();
    await world.settled();

    expect([adv().lines().length, not().lines().length]).toEqual(warned);

    clock().set(ANNOUNCE_RUN);
    await runAnnounce();
    await waitUntil(
      () =>
        adv().lines().length > (warned[0] ?? 0) &&
        not().lines().length > (warned[1] ?? 0),
    );
    await world.settled();

    expect([adv().lines().length, not().lines().length]).toEqual([
      (warned[0] ?? 0) + 1,
      (warned[1] ?? 0) + 1,
    ]);
    expect(adv().last().text).toContain(
      `Тема потока «${TOPIC_TITLE}» удалится ${REMOVAL_DAY}, и бот исключит тебя из группы студентов.`,
    );
    expect(labelsOf(adv().last())).toEqual([WHAT_NEXT]);
    expect(labelsOf(not().last())).toEqual([WHAT_NEXT]);
    expect(not().last().text).not.toBe(adv().last().text);
    for (const tg of [STAYER_TG, MENTOR2_TG, MENTOR_TG]) {
      expect(world.person(tg).lines()).toEqual([]);
    }
    expect(topics()).toHaveLength(2);

    const lines = [adv().lines().length, not().lines().length];
    await runAnnounce();
    await world.settled();

    expect([adv().lines().length, not().lines().length]).toEqual(lines);

    // Кнопка напоминания открывает «Что дальше?» — «Поток завершён» её не даёт (Д-4).
    await adv().press(WHAT_NEXT);

    expect(adv().last().text).toContain(TOPIC_TITLE);
    expect(labelsOf(adv().last())).toEqual(
      expect.arrayContaining([WANTS_NEXT, WANTS_REPEAT]),
    );
  }, 15_000);
});
