import { describe, expect, test } from 'bun:test';
import {
  GetUserStudyUcDef,
  ListStreamsUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { ProfileScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { COMMUNITY_URL, SCHOOL_NAME } from '../profile-test-set.test-kit';
import {
  movedTo,
  OWNER,
  type ProfileData,
  ProfileWorld,
  personOf,
  refuse,
  studyRow,
  subjectContext,
  VIEWER,
} from '../profile-world.test-kit';

// Код экрана «Профиль»: цель — `userId` из адреса, без него — сам человек;
// «свой» — цель совпала с субъектом (явный свой `userId` тоже свой). Данные
// от «свой» не зависят: строки одинаковы для владельца и чужого, различаются
// только признак `owner` и кнопки: у владельца «Имя» и «Часовой пояс», окна —
// у всех, по сводке участия. Отзывов на карточке нет: они — в окнах.
// Сводку участия считает `ProfileAchievements` (его тесты); карточка берёт её
// как есть. Кроме записи человека все чтения декоративны: отказ скрывает
// свою строку, экран открыт. Карточка не зовёт
// тяжёлое лишний раз: сводка учёбы читается один раз, «веду потоки» берётся
// из `listStreams`, а не из `getUserMentoring`. Правило имени, пояс и сами
// чтения — тесты домена и настроек; тексты — `profile.view.test.ts`.

const trace = requestTrace('r-act');

/** День регистрации человека в записи — не тот, что у мира по умолчанию. */
const REGISTERED_AT = Date.UTC(2026, 2, 3, 12);

const open = (kit: RuntimeKit, subject: string, userId?: string) =>
  kit.runtime.open(
    ProfileScreenDef.at(userId === undefined ? {} : { userId }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as ProfileData;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Мир, где у человека есть всё, из чего складываются достижения и отзывы. */
const fullWorld = () =>
  new ProfileWorld()
    .withStudy([studyRow(1)])
    .withMentoredStreams(1)
    .withCourses(1);

describe('профиль — чья карточка и чьи действия', () => {
  test.each([
    ['без userId — свой профиль', OWNER, undefined, true],
    ['userId — свой же: тоже свой', OWNER, OWNER, true],
    ['userId — чужой', VIEWER, OWNER, false],
  ] as const)(
    '%s: owner=%p, запись читается по цели',
    async (_title, subject, userId, owner) => {
      const kit = new ProfileWorld().kit();

      const screen = await open(kit, subject, userId);

      expect(dataOf(screen).owner).toBe(owner);
      expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
        { userIds: [OWNER] },
      ]);
    },
  );

  test.each([
    ['владелец, ни учёбы, ни достижений: только правки', OWNER, undefined],
    ['чужой, ни учёбы, ни достижений: ни одной кнопки', VIEWER, OWNER],
  ] as const)('%s', async (_title, subject, userId) => {
    const screen = await open(new ProfileWorld().kit(), subject, userId);

    expect(actionNames(screen).sort()).toEqual(
      subject === OWNER ? ['rename', 'timeZone'] : [],
    );
  });

  test.each([
    ['нет достижений', new ProfileWorld(), []],
    ['только студент', new ProfileWorld().withStudy([studyRow(1)]), ['study']],
    [
      'студент, ментор и автор',
      fullWorld(),
      ['authoring', 'mentoring', 'study'],
    ],
  ] as const)(
    'окна по достижениям — %s: кнопки окон у владельца и у чужого одни и те же',
    async (_title, world, windows) => {
      const own = await open(world.kit(), OWNER);
      const other = await open(world.kit(), VIEWER, OWNER);

      const windowsOf = (screen: Opened) =>
        actionNames(screen)
          .filter((name) => ['study', 'mentoring', 'authoring'].includes(name))
          .sort();
      expect(windowsOf(own)).toEqual([...windows]);
      expect(windowsOf(other)).toEqual([...windows]);
    },
  );

  test.each([
    ['mentoring', 'profileMentoring'],
    ['authoring', 'profileAuthoring'],
  ] as const)(
    'окно «%s» — переход на первую карточку %s с userId человека карточки',
    async (action, screenName) => {
      const screen = await open(fullWorld().kit(), VIEWER, OWNER);

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toEqual(movedTo(screenName, { userId: OWNER, page: 0 }));
    },
  );

  test('окно «study» — карточка студента по человеку (вход Б): адрес — только userId человека карточки, без страницы и потока', async () => {
    const screen = await open(fullWorld().kit(), VIEWER, OWNER);

    const outcome = await screen.act({ action: 'study', revision: 1, trace });

    expect(outcome).toEqual(movedTo('studentCard', { userId: OWNER }));
  });

  test('строки одинаковы: данные владельца и чужого равны по всем полям, кроме owner', async () => {
    const own = await open(fullWorld().kit(), OWNER);
    const other = await open(fullWorld().kit(), VIEWER, OWNER);

    expect({ ...dataOf(own), owner: false }).toEqual(dataOf(other));
  });
});

describe('профиль — данные', () => {
  test('дата — из записи человека, группа — из данных сборки', async () => {
    const kit = new ProfileWorld()
      .withPerson({ createdAt: REGISTERED_AT })
      .kit();

    const data = dataOf(await open(kit, OWNER));

    expect(Object.keys(data)).not.toContain('reviewsReceived');
    expect(data.createdAt).toBe(REGISTERED_AT);
    expect(data.communityUrl).toBe(COMMUNITY_URL);
    expect(data.schoolName).toBe(SCHOOL_NAME);
  });

  test('сводка участия — из ProfileAchievements: потоки студента, потоки ментора, курсы (модули не считаются)', async () => {
    const screen = await open(fullWorld().kit(), OWNER);

    expect(dataOf(screen).participation).toEqual({
      student: 1,
      mentor: 1,
      author: { courses: 1 },
    });
  });
});

describe('профиль — цена чтений', () => {
  test('карточка читает человека одним чтением и достижения, отзывов не читает; getUserMentoring не зовётся', async () => {
    const kit = fullWorld().kit();

    await open(kit, VIEWER, OWNER);

    expect([...kit.ucs.names()].sort()).toEqual([
      'getUserStudy',
      'getUsersByIds',
      'listCourses',
      'listStreams',
    ]);
  });
});

describe('профиль — ник из Telegram', () => {
  test('человек карточки — с ником; номера и пояса в данных нет', async () => {
    const kit = new ProfileWorld().withPerson({ timeZone: 'Asia/Oral' }).kit();

    const screen = await open(kit, VIEWER, OWNER);

    expect(dataOf(screen).person).toEqual({
      uuid: OWNER,
      name: 'Марина Иванова',
      nick: 'marina_u7',
      nameSource: 'given',
    });
  });
});

describe('профиль — отказы чтений', () => {
  test('polis молчит — экран открыт, учёба и менторство названы неполученными, курсы на месте', async () => {
    const kit = fullWorld().kit();
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    kit.ucs.answer(GetUserStudyUcDef, refuse(silent));
    kit.ucs.answer(ListStreamsUcDef, refuse(silent));

    const screen = await open(kit, OWNER);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).toMatchObject({
      participation: { author: { courses: 1 } },
      silentKinds: ['student', 'mentor'],
    });
    expect(actionNames(screen).sort()).toEqual([
      'authoring',
      'rename',
      'timeZone',
    ]);
  });

  test.each([
    [
      'getUserStudy',
      GetUserStudyUcDef,
      () => fullWorld(),
      (data: ProfileData) => {
        expect(data.participation.student).toBeUndefined();
      },
    ],
  ] as const)(
    'отказ %s скрывает свою строку: экран открыт, дефекта нет',
    async (_name, def, world, hidden) => {
      const kit = world().kit();
      kit.ucs.answer(def, refuse(CoreErrors.SERVER_INTERNAL.make()));

      const screen = await open(kit, OWNER);

      expect(screen.view().status).toBe('ready');
      expect(dataOf(screen).person.name).toBe(personOf().name);
      hidden(dataOf(screen));
      expect(kit.faults).toEqual([]);
    },
  );

  test.each([
    ['человека нет', usersFound(), 'USER_NOT_FOUND'],
    [
      'человек недоступен',
      ok({ users: [], unavailable: [OWNER] }),
      'SERVICE_UNAVAILABLE',
    ],
  ] as const)(
    '%s — отказ экрана со своим кодом',
    async (_title, answer, code) => {
      const kit = new ProfileWorld().kit();
      kit.ucs.answer(GetUsersByIdsUcDef, answer);

      const screen = await open(kit, VIEWER, OWNER);

      expect(screen.view()).toMatchObject({
        status: 'refused',
        refusal: { code },
      });
    },
  );

  test('чтение человека отказало — отказ экрана с его кодом', async () => {
    const kit = new ProfileWorld().kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit, VIEWER, OWNER);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVER_INTERNAL' },
    });
  });
});

describe('профиль — форма имени', () => {
  const rename = (screen: Opened, name: string) =>
    screen.act({ action: 'rename', input: { name }, revision: 1, trace });

  test('непригодное имя — замечание у поля name, UC не зван', async () => {
    const kit = new ProfileWorld().kit();
    const screen = await open(kit, OWNER);

    const outcome = await rename(screen, '.');

    expect(outcome).toMatchObject({
      kind: 'rejected',
      issues: [{ field: 'name' }],
    });
    expect(callsOf(kit, 'renameUser')).toEqual([]);
  });

  test('пригодное имя — выход renamed, UC вызван с { name }', async () => {
    const kit = new ProfileWorld().kit();
    const screen = await open(kit, OWNER);

    const outcome = await rename(screen, 'Марина Иванова');

    expect(outcome).toEqual({ kind: 'exited', exit: 'renamed' });
    expect(callsOf(kit, 'renameUser').map((call) => call.input)).toEqual([
      { name: 'Марина Иванова' },
    ]);
  });
});

describe('профиль — кнопка группы сообщества', () => {
  const communityShown = async (
    subject: string,
    userId: string | undefined,
    nick: string | undefined,
  ) => {
    const world = new ProfileWorld().withNick(nick);
    return actionNames(await open(world.kit(), subject, userId)).includes(
      'community',
    );
  };

  test('чужой без ника — кнопка есть', async () => {
    expect(await communityShown(VIEWER, OWNER, undefined)).toBe(true);
  });

  test('чужой с ником недопустимого вида — как без ника, кнопка есть', async () => {
    expect(await communityShown(VIEWER, OWNER, 'marina u7')).toBe(true);
  });

  test('чужой с ником допустимого вида — кнопки нет', async () => {
    expect(await communityShown(VIEWER, OWNER, 'marina_u7')).toBe(false);
  });

  test('владельцу без ника — кнопки нет', async () => {
    expect(await communityShown(OWNER, undefined, undefined)).toBe(false);
  });
});

describe('профиль — переход к часовому поясу', () => {
  test('«Часовой пояс» — переход на экран timeZone', async () => {
    const screen = await open(new ProfileWorld().kit(), OWNER);

    const outcome = await screen.act({
      action: 'timeZone',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('timeZone', {}));
  });

  test('чужому «Часового пояса» нет', async () => {
    const screen = await open(new ProfileWorld().kit(), VIEWER, OWNER);

    expect(actionNames(screen)).not.toContain('timeZone');
  });
});
