import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import {
  ListAlumniReviewUcDef,
  RequestGroupReviewJobDef,
  SetNextPreferenceUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';
import {
  CORE_EDUCATION_WORLD,
  type PersonDef,
  type StreamDef,
  type StudentDef,
  type WorldDefinition,
} from '../worlds';
import { deterministicUuid } from '../worlds/uuid';

// Пересмотр выпускников. Путь (Д/П): Job `requestGroupReview` по часам мира →
// организатору уведомление «Пора пересмотреть выпускников» → ссылка → экран
// «Пересмотр выпускников» → отметить → «Убрать выбранных» → «Да» → событие →
// исключение из группы студентов в Telegram (бан и сразу разбан, ровно один раз).
// Срок пересмотра школы (`alumniReviewMonths`, 6 мес.) читает только этот
// сценарий: строки экрана и пояснение «через 6 мес.» (якорь Ф7, M33).
// Граница: тексты — снимки, ветки — код экрана. Получатели уведомления
// (`ListSchoolOrganizersUc`), повтор Job в тот же день, «Оставить выбранных»
// и новый срок, «Отметить всех», основания (решение организатора, выпуск) —
// тесты UC, Job, DQS и кода экрана `alumni-review.scode.test.ts`.
//
// Мир: срок школы — 6 месяцев, «сегодня» — якорь мира (23.09.2026). Три
// выпускника старше срока: Айгуль (выбора нет), Бауржан («дальше»), Диана
// («повторить»); Ерлан — моложе срока; Андрей — студент идущего потока; Виктор —
// ментор школы с записью выпускника (основание — роль, пересмотру не подлежит).
// У Айгуль два выпуска — давний и ещё более давний поток: «Убрать» даёт два
// события, сообщение о выводе — одно (П-7).
// Выпуск записан в мире (`completedAt`): срок идёт от него, выбор «дальше»
// и «повторить» делается на часах «сегодня» и срок не двигает. «Организатор» — только организатор школы; Алексей (`dev`) —
// и организатор, и ментор потоков.
// Группа студентов — `TEST_SCHOOL.studentGroup.id`. Подпись переключателя выбора
// («☑️ Отметить выпускника») бриф не называет — выбрана здесь, экран обязан ей следовать.

const STUDENT_GROUP = TEST_SCHOOL.studentGroup.id;

const ANDREY_TG = 1003; // «Андрей» — студент идущего потока 2
const MENTOR_TG = 1004; // «Алексей» — ментор потоков мира и организатор школы
const MENTOR2_TG = 1009; // «Виктор» — ментор школы, у него запись выпускника
const ORGANIZER_TG = 1030; // «Организатор» — только организатор школы
const AIGUL_TG = 1051; // выпускница, выбора нет
const BAURZHAN_TG = 1052; // выпускник, выбрал «дальше»
const DIANA_TG = 1053; // выпускница, выбрала «повторить»
const ERLAN_TG = 1054; // выпускник моложе срока

const id = (prefix: string, key: string) =>
  deterministicUuid(`${prefix}:${key}`);
const STREAM_OLD = id('stream', 'stream-old');
const DIANA = id('person', 'diana');

const OLD_TITLE = 'JS Core — Давний поток';
const OLDER_TITLE = 'JS Core — Самый давний поток';

/** Дни выпуска по школе (Asia/Oral): якорь −300 / −280 / −260 суток. */
const AIGUL_DAY = '27.11.2025';
const BAURZHAN_DAY = '17.12.2025';
const DIANA_DAY = '06.01.2026';

const HEAD = '🎓 Пересмотр выпускников';
const DUE_HEAD = '🎓 Пора пересмотреть выпускников';
const LINK = 'Пересмотр выпускников';
const TOGGLE = '☑️ Отметить выпускника';
const SELECT_ALL = '☑️ Отметить всех';
const DISMISS = '🚪 Убрать выбранных';
const EXCLUDED = '🚪 Ты больше не в группе студентов школы';
const YES = 'Да';

const learner = (key: string, name: string, telegramId: number): PersonDef => ({
  key,
  uuid: id('person', key),
  name,
  telegramId,
  registeredAt: 'T-400d',
});

const stream = (
  extra: Pick<StreamDef, 'key' | 'title' | 'uuid' | 'startedAt'>,
) =>
  ({
    description: 'Завершённый поток для e2e пересмотра выпускников.',
    courseKey: 'course-js-basics',
    moduleKey: 'mod-js-syntax',
    mentorKey: 'dev',
    status: 'completed',
    ...extra,
  }) satisfies StreamDef;

const graduate = (
  key: string,
  personKey: string,
  streamKey: string,
  enrolledAt: string,
  completedAt: string,
): StudentDef => ({
  key,
  uuid: id('student', key),
  personKey,
  streamKey,
  enrolledAt,
  completedAt,
  status: 'advanced',
  steps: [],
});

/**
 * Мир `core-education` без чужих выпускников и кампаний: остаётся студент
 * идущего потока Андрей. Добавлены завершённые потоки (давний и недавний) и
 * выпускники. Организаторы школы — Организатор и Алексей (ментор потоков).
 */
const ALUMNI_WORLD: WorldDefinition = {
  ...CORE_EDUCATION_WORLD,
  name: 'core-education-alumni-review',
  description: 'Мир с выпускниками старше и моложе срока пересмотра',
  organizers: ['organizer', 'dev'],
  campaigns: [],
  reviews: [],
  persons: [
    // Виктор зарегистрирован раньше, чем зачислен: запись выпускника старше срока
    ...(CORE_EDUCATION_WORLD.persons ?? []).map((person) =>
      person.key === 'mentor2' ? { ...person, registeredAt: 'T-400d' } : person,
    ),
    {
      key: 'organizer',
      name: 'Организатор',
      telegramId: ORGANIZER_TG,
      registeredAt: 'T-400d',
    },
    learner('aigul', 'Айгуль', AIGUL_TG),
    learner('baurzhan', 'Бауржан', BAURZHAN_TG),
    learner('diana', 'Диана', DIANA_TG),
    learner('erlan', 'Ерлан', ERLAN_TG),
  ],
  streams: [
    ...(CORE_EDUCATION_WORLD.streams ?? []),
    stream({
      key: 'stream-old',
      title: OLD_TITLE,
      uuid: STREAM_OLD,
      startedAt: 'T-330d',
    }),
    stream({
      key: 'stream-older',
      title: OLDER_TITLE,
      uuid: id('stream', 'stream-older'),
      startedAt: 'T-380d',
    }),
    stream({
      key: 'stream-young',
      title: 'JS Core — Недавний поток',
      uuid: id('stream', 'stream-young'),
      startedAt: 'T-40d',
    }),
  ],
  students: [
    ...(CORE_EDUCATION_WORLD.students ?? []).filter(
      (student) => student.key === 'student-andrey-s2',
    ),
    graduate('aigul-older', 'aigul', 'stream-older', 'T-380d', 'T-340d'),
    graduate('aigul-old', 'aigul', 'stream-old', 'T-300d', 'T-300d'),
    graduate('baurzhan-old', 'baurzhan', 'stream-old', 'T-300d', 'T-280d'),
    graduate('diana-old', 'diana', 'stream-old', 'T-300d', 'T-260d'),
    graduate('mentor2-old', 'mentor2', 'stream-old', 'T-300d', 'T-300d'),
    graduate('erlan-young', 'erlan', 'stream-young', 'T-20d', 'T-20d'),
  ],
};

const labelsOf = (line: BotChatLine) =>
  line.keyboard.flat().map((button) => button.text);

describe('E2E: пересмотр выпускников', () => {
  let world: SchoolWorld;

  const organizer = () => world.person('organizer');

  const caller = (tg: number) => world.core.app.userByTelegramId(tg);

  /** «Дальше»/«повторить» выбирает сам выпускник; срок пересмотра идёт от выпуска, а не от выбора. */
  const choose = async (
    tg: number,
    preference: 'wants_next' | 'wants_repeat',
  ) =>
    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        SetNextPreferenceUcDef.command({ streamId: STREAM_OLD, preference }),
        await caller(tg),
        testTrace(),
      ),
    );

  /** Кому пора по домену, глазами организатора: людей в порядке «давние первыми». */
  const listed = async () =>
    expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        ListAlumniReviewUcDef.command({}),
        await caller(ORGANIZER_TG),
        testTrace(),
      ),
    ).alumni.map((row) => row.userId);

  const runReview = async () =>
    expectOk(
      await world.core.app.runJob(StreamModuleDef, RequestGroupReviewJobDef),
    );

  /** Собеседник по id Telegram мира теста. */
  const personOf = (tg: number) => {
    const found = Object.entries(OpenSchoolWorld.persons(ALUMNI_WORLD)).find(
      ([, person]) => person.telegram === tg,
    );
    if (found === undefined) throw new Error(`нет человека мира tg=${tg}`);
    return world.person(found[0]);
  };

  /** Уведомления «Пора пересмотреть выпускников» в чате человека. */
  const noticesOf = (tg: number) =>
    personOf(tg)
      .lines()
      .filter((line) => line.text.includes(DUE_HEAD));

  /** Прогон Job и ожидание `count` уведомлений организатору. */
  const askOrganizers = async (count: number) => {
    await runReview();
    await world.settled();
    expect(noticesOf(ORGANIZER_TG).length).toBeGreaterThanOrEqual(count);
  };

  /** Бан и разбан человека `tg` в группе студентов. */
  const exclusionsOf = (
    method: 'banChatMember' | 'unbanChatMember',
    tg: number,
  ) =>
    world.telegram.journal.filter(
      (call) =>
        call.method === method &&
        String(call.params.chat_id) === String(STUDENT_GROUP) &&
        call.params.user_id === tg,
    );

  /** Сообщения «Ты больше не в группе студентов школы» в чате человека. */
  const excludedNotes = (tg: number) =>
    personOf(tg)
      .lines()
      .filter((line) => line.text.includes(EXCLUDED));

  const bans = () =>
    world.telegram.journal.filter((call) => call.method === 'banChatMember');

  /** Организатор открыл экран по ссылке последнего уведомления. */
  const openScreen = async () => {
    await organizer().press(LINK);
  };

  /** Последний показ экрана в чате организатора: сообщение, обновляется на месте. */
  const screenText = () =>
    organizer()
      .lines()
      .findLast((line) => line.text.includes(HEAD))?.text ?? '';

  /** Отметить людей переключателем: «Отметить выпускника» и имя в вариантах. */
  const mark = async (...names: readonly string[]) => {
    for (const name of names) {
      await organizer().press(TOGGLE);
      await organizer().press(name);
    }
  };

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('streams-alumni-review-e2e', {
      world: ALUMNI_WORLD,
    });
    await choose(BAURZHAN_TG, 'wants_next');
    await choose(DIANA_TG, 'wants_repeat');
    await world.settled();
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('уведомление «Пора пересмотреть» с числом → экран по ссылке: строки с выпуском и выбором по порядку, пояснение внизу; отметить двоих → «Убрать выбранных» → подтверждение → оба исключены (бан и разбан) и получили по одному «Ты больше не в группе» (К-14; у Айгуль два выпуска — П-7), третий, молодой, студент и ментор не тронуты', async () => {
    await askOrganizers(1);
    expect(noticesOf(ORGANIZER_TG)[0]?.text).toContain(
      'Выпускников на пересмотр: 3.',
    );

    await openScreen();

    const opened = organizer().last();
    expect(opened.text).toContain(HEAD);
    expect(opened.text).toContain(
      `— Айгуль, «${OLD_TITLE}», выпуск ${AIGUL_DAY}, выбор: «Пока не решил»`,
    );
    expect(opened.text).toContain(
      `— Бауржан, «${OLD_TITLE}», выпуск ${BAURZHAN_DAY}, выбор: «Хочу учиться дальше»`,
    );
    expect(opened.text).toContain(
      `— Диана, «${OLD_TITLE}», выпуск ${DIANA_DAY}, выбор: «Хочу повторить»`,
    );
    expect(opened.text).toContain('6 мес.');
    expect(labelsOf(opened)).toEqual(
      expect.arrayContaining([SELECT_ALL, TOGGLE]),
    );

    await mark('Айгуль', 'Бауржан');
    await organizer().press(DISMISS);

    expect(bans()).toEqual([]);
    expect(organizer().last().text).toContain(
      'Убрать выбранных из группы студентов?',
    );

    await organizer().press(YES);
    await world.settled();

    for (const tg of [AIGUL_TG, BAURZHAN_TG]) {
      expect(exclusionsOf('banChatMember', tg)).toHaveLength(1);
      expect(exclusionsOf('unbanChatMember', tg)).toHaveLength(1);
    }
    expect(bans()).toHaveLength(2);
    for (const tg of [DIANA_TG, ERLAN_TG, ANDREY_TG, MENTOR2_TG, MENTOR_TG]) {
      expect(exclusionsOf('banChatMember', tg)).toEqual([]);
    }
    await world.settled();
    // Обе записи Айгуль убраны в один момент — поток назван по записи с меньшим
    // id (`GroupExclusionsDqs`), здесь это более давний.
    for (const [tg, title] of [
      [AIGUL_TG, OLDER_TITLE],
      [BAURZHAN_TG, OLD_TITLE],
    ] as const) {
      const notes = excludedNotes(tg);
      expect(notes).toHaveLength(1);
      expect(notes[0]?.text).toContain(`Поток «${title}» ты окончил`);
    }
    for (const tg of [DIANA_TG, ERLAN_TG, ANDREY_TG, MENTOR2_TG, MENTOR_TG]) {
      expect(excludedNotes(tg)).toEqual([]);
    }
    expect(await listed()).toEqual([DIANA]);
    expect(screenText()).toContain('— Диана,');
    expect(screenText()).not.toContain('Айгуль');
    expect(screenText()).not.toContain('Бауржан');
  }, 15_000);
});
