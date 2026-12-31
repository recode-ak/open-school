import { describe, expect, test } from 'bun:test';
import { CreateCourseWishUcDef, WishErrors } from '@o-scl/domain/wish/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { CourseCardScreenDef, NOT_NOW } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  CatalogWorld,
  courseId,
  courseOf,
  moduleId,
  snapshotOf,
} from '../courses-catalog.test-kit';
import {
  courseTarget,
  refuse,
  subjectContext,
  USER,
  wishState,
} from '../courses-wishes.test-kit';

// Код карточки курса: вид детей решает число этапов, соседи — позиция в
// опубликованном списке, желание — признак `canWant` из данных (не статус).
// Транзит рантайма (переход по `to`, выход) проверен здесь один раз на
// модуль; экраны ниже проверяют только свои данные.

const trace = requestTrace('r-act');

/** Анкета, запущенная желанием на курс с пулом. */
const QUESTIONNAIRE_ID = '3f6c9a1e-5b24-4d7a-9c80-e1d2b3a4f5c6';

const oneProject = (n: number) => snapshotOf([[n, `Проект ${n}`, []]]);

/** Каталог: курс 1 без этапов (модули 1–2), курс 2 с этапами (модули 3–5). */
const world = () =>
  new CatalogWorld()
    .withCourse(courseOf(1, 'Fullstack', [1, 2]))
    .withCourse(
      courseOf(
        2,
        'Алгоритмика',
        [3, 4, 5],
        [
          ['Сортировки', [3]],
          ['Графы', [4, 5]],
        ],
      ),
    )
    .withModule(
      1,
      'Основы',
      snapshotOf([
        [1, 'П1', []],
        [2, 'П2', []],
      ]),
    )
    .withModule(2, 'Продвинутый', oneProject(3))
    .withModule(3, 'Сортировки', oneProject(4))
    .withModule(4, 'Деревья', oneProject(5))
    .withModule(5, 'Графы', oneProject(6));

const open = (kit: RuntimeKit, params: { courseId?: string } = {}) =>
  kit.runtime.open(
    CourseCardScreenDef.at(params),
    RuntimeKit.options(subjectContext()),
  );

const actionNames = (screen: Awaited<ReturnType<typeof open>>) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('карточка курса — без этапов', () => {
  test('без courseId — первый курс: позиция 1/M, модули программы, prev скрыт; переходы next и openModule', async () => {
    const kit = world().kit();
    const screen = await open(kit);

    expect(screen.view().data).toEqual({
      course: {
        courseId: courseId(1),
        title: 'Fullstack',
        position: { index: 0, total: 2 },
        nextId: courseId(2),
        stageRows: [],
        moduleRows: [
          {
            number: 1,
            title: 'Основы',
            label: '1. Основы',
            childCount: 2,
            moduleId: moduleId(1),
          },
          {
            number: 2,
            title: 'Продвинутый',
            label: '2. Продвинутый',
            childCount: 1,
            moduleId: moduleId(2),
          },
        ],
        canWant: true,
      },
    });
    expect(actionNames(screen)).toEqual([
      'openModule',
      'next',
      'want',
      'mainMenu',
    ]);
    expect(callsOf(kit, 'listUserWishes')).toHaveLength(1);
    expect(callsOf(kit, 'getCourse')).toEqual([]);
    expect(callsOf(kit, 'getModule')).toHaveLength(2);
    expect(callsOf(kit, 'getModuleSnapshot')).toEqual([]);
    expect(
      await screen.act({
        action: 'next',
        revision: 1,
        trace,
      }),
    ).toEqual(movedTo('courseCard', { courseId: courseId(2) }));
    expect(
      await screen.act({
        action: 'openModule',
        input: { moduleId: moduleId(2) },
        revision: 1,
        trace,
      }),
    ).toEqual(
      movedTo('moduleCard', {
        courseId: courseId(1),
        moduleId: moduleId(2),
      }),
    );
  });
});

describe('карточка курса — этапы', () => {
  test('два этапа и больше — дети этапы с числом модулей, openStage ведёт на этап', async () => {
    const screen = await open(world().kit(), { courseId: courseId(2) });

    expect(screen.view().data).toMatchObject({
      course: {
        title: 'Алгоритмика',
        position: { index: 1, total: 2 },
        prevId: courseId(1),
        stageRows: [
          {
            number: 1,
            title: 'Сортировки',
            label: '1. Сортировки',
            childCount: 1,
            stage: 0,
          },
          {
            number: 2,
            title: 'Графы',
            label: '2. Графы',
            childCount: 2,
            stage: 1,
          },
        ],
        moduleRows: [],
      },
    });
    expect(actionNames(screen)).toEqual([
      'openStage',
      'prev',
      'want',
      'mainMenu',
    ]);
    expect(
      screen.view().actions.find((action) => action.name === 'openStage')?.rows,
    ).toEqual([
      { value: 0, label: '1. Сортировки' },
      { value: 1, label: '2. Графы' },
    ]);
    expect(
      await screen.act({
        action: 'openStage',
        input: { stage: 1 },
        revision: 1,
        trace,
      }),
    ).toEqual(movedTo('stageCard', { courseId: courseId(2), stage: 1 }));
  });

  test('один этап — дети модули этапа, заголовок этапа в данных; модуль с отказом getModule — без строки', async () => {
    const w = world().withCourse(
      courseOf(3, 'Один этап', [1, 9, 2], [['Синтаксис', [1, 9, 2]]]),
    );
    const screen = await open(w.kit(), { courseId: courseId(3) });

    expect(screen.view().data).toMatchObject({
      course: {
        stageTitle: 'Синтаксис',
        stageRows: [],
        moduleRows: [
          {
            number: 1,
            title: 'Основы',
            label: '1. Основы',
            childCount: 2,
            moduleId: moduleId(1),
          },
          {
            number: 3,
            title: 'Продвинутый',
            label: '3. Продвинутый',
            childCount: 1,
            moduleId: moduleId(2),
          },
        ],
      },
    });
    expect(
      screen.view().actions.find((action) => action.name === 'openModule')
        ?.rows,
    ).toEqual([
      { value: moduleId(1), label: '1. Основы' },
      { value: moduleId(2), label: '3. Продвинутый' },
    ]);
    expect(actionNames(screen)).not.toContain('openStage');
  });
});

describe('карточка курса — каталог', () => {
  test('пустой каталог — карточки нет, доступно только «Главное меню»; выход mainMenu', async () => {
    const screen = await open(new CatalogWorld().kit());

    expect(screen.view().data).toEqual({});
    expect(actionNames(screen)).toEqual(['mainMenu']);
    expect(
      await screen.act({ action: 'mainMenu', revision: 1, trace }),
    ).toEqual({ kind: 'exited', exit: 'mainMenu' });
  });

  test('курс вне списка — читается getCourse, позиции и соседей нет, листания нет', async () => {
    const w = world().withCourse(courseOf(7, 'Скрытый', [1]), false);
    const kit = w.kit();
    const screen = await open(kit, { courseId: courseId(7) });

    expect(screen.view().data).toMatchObject({ course: { title: 'Скрытый' } });
    expect(
      (screen.view().data as { course: Record<string, unknown> }).course,
    ).not.toHaveProperty('position');
    expect(actionNames(screen)).not.toContain('prev');
    expect(actionNames(screen)).not.toContain('next');
    expect(callsOf(kit, 'getCourse')).toHaveLength(1);
  });
});

describe('карточка курса — желание', () => {
  test('желания нет, курс без анкеты — «Хочу» пишет желание и ведёт на courseWish, «Моё желание» скрыто', async () => {
    const kit = world().kit();
    kit.ucs.answer(CreateCourseWishUcDef, ok({ outcome: 'instant' }));
    const screen = await open(kit, { courseId: courseId(1) });

    expect(actionNames(screen)).toContain('want');
    expect(actionNames(screen)).not.toContain('myWish');
    expect(await screen.act({ action: 'want', revision: 1, trace })).toEqual(
      movedTo('courseWish', { courseId: courseId(1) }),
    );
    expect(callsOf(kit, 'createCourseWish').map((call) => call.input)).toEqual([
      { courseId: courseId(1) },
    ]);
  });

  test('желание запустило анкету — «Хочу» ведёт на «Приглашение» анкеты по её id', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      CreateCourseWishUcDef,
      ok({ outcome: 'questionnaire', questionnaireId: QUESTIONNAIRE_ID }),
    );
    const screen = await open(kit, { courseId: courseId(1) });

    expect(await screen.act({ action: 'want', revision: 1, trace })).toEqual(
      movedTo('questionnaire', {
        questionnaireId: QUESTIONNAIRE_ID,
        intro: true,
      }),
    );
  });

  test('гонка WISH_ALREADY_EXISTS перехвачена — тоже на courseWish, без отказа', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      CreateCourseWishUcDef,
      refuse(
        WishErrors.ALREADY_EXISTS.make({
          userId: USER,
          courseId: courseId(1),
          status: 'expressed',
        }),
      ),
    );
    const screen = await open(kit, { courseId: courseId(1) });

    expect(await screen.act({ action: 'want', revision: 1, trace })).toEqual(
      movedTo('courseWish', { courseId: courseId(1) }),
    );
  });

  test('polis молчит — «Хочу» оставляет на карточке с просьбой повторить', async () => {
    const kit = world().kit();
    const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
    kit.ucs.answer(CreateCourseWishUcDef, refuse(silent));
    const screen = await open(kit, { courseId: courseId(1) });

    expect(
      await screen.act({ action: 'want', revision: 1, trace }),
    ).toMatchObject({ kind: 'stayed', note: NOT_NOW });
    expect(actionNames(screen)).toContain('want');
  });

  test('активное желание — «Моё желание» ведёт на courseWish без UC, «Хочу» скрыто', async () => {
    const w = world();
    w.wishes.push(wishState('pending', courseTarget(courseId(1))));
    const kit = w.kit();
    const screen = await open(kit, { courseId: courseId(1) });

    expect(screen.view().data).toMatchObject({
      course: { canWant: false },
    });
    expect(actionNames(screen)).toContain('myWish');
    expect(actionNames(screen)).not.toContain('want');
    expect(await screen.act({ action: 'myWish', revision: 1, trace })).toEqual(
      movedTo('courseWish', { courseId: courseId(1) }),
    );
    expect(callsOf(kit, 'createCourseWish')).toEqual([]);
  });
});
