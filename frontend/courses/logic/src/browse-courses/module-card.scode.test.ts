import { describe, expect, test } from 'bun:test';
import { movedTo } from '@o-scl/fe-app/testing';
import { ModuleCardScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  CatalogWorld,
  courseId,
  courseOf,
  moduleId,
  projectId,
  snapshotOf,
} from '../courses-catalog.test-kit';

// Код карточки модуля: область — этап модуля (у курса с этапами) или вся
// программа; соседи — по порядку модулей области, а не списка курса.

const trace = requestTrace('r-act');

const projects = snapshotOf([
  [1, 'П1', [[1, 'У1', 0]]],
  [
    2,
    'П2',
    [
      [2, 'У2', 0],
      [3, 'У3', 0],
    ],
  ],
]);

/** Курс 1 с этапами (модули 1–2 | 3–5), курс 2 без этапов (модули 3–5). */
const world = () =>
  new CatalogWorld()
    .withCourse(
      courseOf(
        1,
        'С этапами',
        [1, 2, 3, 4, 5],
        [
          ['Первый', [1, 2]],
          ['Второй', [3, 4, 5]],
        ],
      ),
    )
    .withCourse(courseOf(2, 'Без этапов', [3, 4, 5]))
    .withModule(1, 'М1')
    .withModule(2, 'М2')
    .withModule(3, 'М3')
    .withModule(4, 'М4', projects)
    .withModule(5, 'М5');

const open = (course: number, module: number, w = world()) =>
  w.kit().runtime.open(
    ModuleCardScreenDef.at({
      courseId: courseId(course),
      moduleId: moduleId(module),
    }),
    RuntimeKit.options(),
  );

const actionNames = (screen: Awaited<ReturnType<typeof open>>) =>
  screen.view().actions.map((action) => action.name);

describe('карточка модуля', () => {
  test('курс с этапами — крошки с этапом, позиция и соседи в этапе, проекты с числом уроков; openProject и prev', async () => {
    const screen = await open(1, 4);

    expect(screen.view().data).toEqual({
      module: {
        crumbs: [
          { level: 'course', title: 'С этапами' },
          { level: 'stage', title: 'Второй' },
        ],
        title: 'М4',
        position: { index: 1, total: 3 },
        prevId: moduleId(3),
        nextId: moduleId(5),
        projects: [
          {
            number: 1,
            title: 'П1',
            label: '1. П1',
            childCount: 1,
            projectId: projectId(1),
          },
          {
            number: 2,
            title: 'П2',
            label: '2. П2',
            childCount: 2,
            projectId: projectId(2),
          },
        ],
      },
    });
    expect(actionNames(screen)).toEqual(['openProject', 'prev', 'next']);
    expect(
      await screen.act({
        action: 'openProject',
        input: { projectId: projectId(2) },
        revision: 1,
        trace,
      }),
    ).toEqual(
      movedTo('projectCard', {
        courseId: courseId(1),
        moduleId: moduleId(4),
        projectId: projectId(2),
      }),
    );
    expect(await screen.act({ action: 'prev', revision: 1, trace })).toEqual(
      movedTo('moduleCard', { courseId: courseId(1), moduleId: moduleId(3) }),
    );
  });

  test('курс без этапов — область вся программа: позиция в программе, крайний модуль без «Пред.», next ведёт на соседа', async () => {
    const screen = await open(2, 3);

    expect(screen.view().data).toMatchObject({
      module: {
        crumbs: [{ level: 'course', title: 'Без этапов' }],
        position: { index: 0, total: 3 },
        nextId: moduleId(4),
      },
    });
    expect(actionNames(screen)).not.toContain('prev');
    expect(await screen.act({ action: 'next', revision: 1, trace })).toEqual(
      movedTo('moduleCard', { courseId: courseId(2), moduleId: moduleId(4) }),
    );
  });

  test('модуль вне программы курса — карточки нет', async () => {
    const screen = await open(2, 1);

    expect(screen.view().data).toEqual({});
    expect(actionNames(screen)).toEqual([]);
  });
});
