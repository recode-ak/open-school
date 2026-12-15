import { describe, expect, test } from 'bun:test';
import { movedTo } from '@o-scl/fe-app/testing';
import { ProjectCardScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  CatalogWorld,
  courseId,
  courseOf,
  lessonId,
  moduleId,
  projectId,
  snapshotOf,
} from '../courses-catalog.test-kit';

// Код карточки проекта: данные — из снимка модуля, соседи — по порядку
// проектов, число шагов урока — по видимым шагам из ответа getStepsByLessons.

const trace = requestTrace('r-act');

const world = () =>
  new CatalogWorld()
    .withCourse(courseOf(1, 'Курс', [1]))
    .withSteps(1, [['Первый шаг', 'published']])
    .withModule(
      1,
      'Модуль',
      snapshotOf([
        [1, 'П1', []],
        [
          2,
          'П2',
          [
            [1, 'У1', 2],
            [2, 'У2', 0],
          ],
        ],
        [3, 'П3', []],
      ]),
    );

const open = (project: number) =>
  world()
    .kit()
    .runtime.open(
      ProjectCardScreenDef.at({
        courseId: courseId(1),
        moduleId: moduleId(1),
        projectId: projectId(project),
      }),
      RuntimeKit.options(),
    );

describe('карточка проекта', () => {
  test('средний проект — крошки курса и модуля, позиция и соседи, уроки с числом шагов; openLesson, prev и next', async () => {
    const screen = await open(2);

    expect(screen.view().data).toEqual({
      project: {
        crumbs: [
          { level: 'course', title: 'Курс' },
          { level: 'module', title: 'Модуль' },
        ],
        title: 'П2',
        position: { index: 1, total: 3 },
        prevId: projectId(1),
        nextId: projectId(3),
        lessons: [
          {
            number: 1,
            title: 'У1',
            label: '1. У1',
            childCount: 1,
            lessonId: lessonId(1),
          },
          {
            number: 2,
            title: 'У2',
            label: '2. У2',
            childCount: 0,
            lessonId: lessonId(2),
          },
        ],
      },
    });
    expect(
      await screen.act({
        action: 'openLesson',
        input: { lessonId: lessonId(2) },
        revision: 1,
        trace,
      }),
    ).toEqual(
      movedTo('lessonCard', {
        courseId: courseId(1),
        moduleId: moduleId(1),
        projectId: projectId(2),
        lessonId: lessonId(2),
      }),
    );
    expect(await screen.act({ action: 'prev', revision: 1, trace })).toEqual(
      movedTo('projectCard', {
        courseId: courseId(1),
        moduleId: moduleId(1),
        projectId: projectId(1),
      }),
    );
    expect(await screen.act({ action: 'next', revision: 1, trace })).toEqual(
      movedTo('projectCard', {
        courseId: courseId(1),
        moduleId: moduleId(1),
        projectId: projectId(3),
      }),
    );
  });

  test('проект вне снимка — карточки нет', async () => {
    const screen = await open(9);

    expect(screen.view().data).toEqual({});
    expect(screen.view().actions).toEqual([]);
  });
});
