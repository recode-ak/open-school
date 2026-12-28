import { describe, expect, test } from 'bun:test';
import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  GetCourseUsageUcDef,
  GetUserStudyUcDef,
  ListStreamsUcDef,
} from '@o-scl/domain/stream/contract';
import { ProfileAuthoringScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  courseIdOf,
  moduleIdOf,
  movedTo,
  OWNER,
  ProfileWorld,
  refuse,
} from '../profile-world.test-kit';

// Код окна «Авторство»: только курсы автора (модули не показываются и не
// читаются). Курсы — обязательное чтение: окно и есть эти данные, отказ —
// отказ экрана. Карточка — курс номер `page`, за концом — последний; его
// строки «Модулей» — длина программы курса, остальное — `getCourseUsage`:
// читается только для показанной карточки и декоративно (отказ — строк
// использования нет, окно открыто). Автор одних модулей окна не получает —
// это правило `ProfileAchievements` (его тесты). Слова — вид окна.

type Data = DataOf<typeof ProfileAuthoringScreenDef>;

const trace = requestTrace('r-act');

const open = (kit: RuntimeKit, page = 0) =>
  kit.runtime.open(
    ProfileAuthoringScreenDef.at({ userId: OWNER, page }),
    RuntimeKit.options(),
  );

const dataOf = async (world: ProfileWorld, page = 0): Promise<Data> =>
  (await open(world.kit(), page)).view().data as Data;

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('окно «Авторство» — чтения', () => {
  test('курсы — по автору без статуса и limit; потоки платформы и модули не читаются', async () => {
    const kit = new ProfileWorld().withCourses(1).kit();

    await open(kit);

    expect(callsOf(kit, ListCoursesUcDef.name)[0]?.input).toStrictEqual({
      authorId: OWNER,
    });
    expect(callsOf(kit, 'listModules')).toEqual([]);
    expect(
      callsOf(kit, 'listStreams').filter(
        (call) => (call.input as { mentorId?: string }).mentorId === undefined,
      ),
    ).toEqual([]);
  });

  test('использование читается только для показанного курса — по его id', async () => {
    const kit = new ProfileWorld().withCourses(3).kit();

    await open(kit, 1);

    expect(
      callsOf(kit, GetCourseUsageUcDef.name).map((call) => call.input),
    ).toStrictEqual([{ courseId: courseIdOf(1) }]);
  });

  test('курсов нет — использование не читается', async () => {
    const kit = new ProfileWorld().kit();

    await open(kit);

    expect(callsOf(kit, GetCourseUsageUcDef.name)).toEqual([]);
  });

  test('отказ listCourses — отказ экрана', async () => {
    const kit = new ProfileWorld().withCourses(1).kit();
    kit.ucs.answer(ListCoursesUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const view = (await open(kit)).view();

    expect(view).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVER_INTERNAL' },
    });
  });

  test('отказ getCourseUsage декоративен — окно открыто, курс и «Модулей» на месте, строк использования нет', async () => {
    const kit = new ProfileWorld()
      .withCourseTitles(['Основы JS'])
      .withCourseProgram(0, [moduleIdOf(1), moduleIdOf(2)])
      .kit();
    kit.ucs.answer(
      GetCourseUsageUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect((screen.view().data as Data).item).toStrictEqual({
      title: 'Основы JS',
      modules: 2,
    });
    expect(kit.faults).toEqual([]);
  });
});

describe('окно «Авторство» — polis молчит', () => {
  test('окно открыто: использование и остальные окна названы неполученными', async () => {
    const kit = new ProfileWorld().withCourseTitles(['Основы JS']).kit();
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    for (const uc of [
      GetCourseUsageUcDef,
      GetUserStudyUcDef,
      ListStreamsUcDef,
    ]) {
      kit.ucs.answer(uc, refuse(silent));
    }

    expect((await open(kit)).view().data).toStrictEqual({
      item: { title: 'Основы JS', modules: 0, usageSilent: true },
      silentKinds: ['student', 'mentor'],
      index: 0,
      courses: 1,
    });
  });
});

describe('окно «Авторство» — карточка курса', () => {
  test('название, модулей по длине программы курса, использование — как отдал getCourseUsage; всего курсов', async () => {
    const world = new ProfileWorld()
      .withCourseTitles(['Основы JS'])
      .withCourseProgram(0, [moduleIdOf(1), moduleIdOf(2), moduleIdOf(3)])
      .withCourseUsage(0, { steps: 142, streams: 5, schools: 2, mentors: 3 });

    const data = await dataOf(world);

    expect(data).toStrictEqual({
      item: {
        title: 'Основы JS',
        modules: 3,
        usage: { steps: 142, streams: 5, schools: 2, mentors: 3 },
      },
      index: 0,
      courses: 1,
    });
  });

  test('автор одних модулей: курсов нет — карточки нет, окно пустое', async () => {
    const data = await dataOf(new ProfileWorld());

    expect(data).toStrictEqual({ index: 0, courses: 0 });
  });
});

describe('окно «Авторство» — листание', () => {
  const world = () => new ProfileWorld().withCourses(3);

  test('номер за концом — последний курс', async () => {
    const data = await dataOf(world(), 9);

    expect(data.item?.title).toBe('Курс 3');
    expect(data.index).toBe(2);
  });

  test.each([
    [0, ['next']],
    [1, ['prev', 'next']],
    [2, ['prev']],
  ] as const)('карточка %p — кнопки листания %p', async (page, shown) => {
    const screen = await open(world().kit(), page);

    expect(
      screen
        .view()
        .actions.map((action) => action.name)
        .filter((name) => name === 'prev' || name === 'next'),
    ).toEqual([...shown]);
  });

  test('один курс — листать нечего', async () => {
    const screen = await open(new ProfileWorld().withCourses(1).kit());

    expect(
      screen
        .view()
        .actions.map((action) => action.name)
        .filter((name) => name === 'prev' || name === 'next'),
    ).toEqual([]);
  });

  test.each([
    ['prev', 0],
    ['next', 2],
  ] as const)(
    '«%s» со второй карточки — тот же экран, тот же userId, страница %p',
    async (action, page) => {
      const screen = await open(world().kit(), 1);

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toEqual(
        movedTo('profileAuthoring', { userId: OWNER, page }),
      );
    },
  );
});
