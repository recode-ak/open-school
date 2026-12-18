import { describe, expect, test } from 'bun:test';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamProgramScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  FINISHED_TREE,
  LearningWorld,
  lessonId,
  PROGRAM_SUBJECTS,
  type ProgramAudience,
  programWorld,
  projectId,
  STUDENT,
  STUDENT_RECORD,
  stepId,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../learning-world.test-kit';

// Код корня программы: проекты — из снимка потока, аудитория — из ответов
// `getStream` (`canManage`) и `getStudentInStream` — запись любого статуса даёт
// студента, без неё гость (DOM-18, D-72); студенту статусы и прогресс — из
// дерева `getStudentProgress`, без пересчёта; «К текущему шагу» — из того же
// дерева, только живой записи.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

const open = (kit: RuntimeKit, subject = VIEWER, id = STREAM) =>
  kit.runtime.open(
    StreamProgramScreenDef.at({ streamId: id }),
    RuntimeKit.options(subjectContext(subject)),
  );

const openAs = (audience: ProgramAudience) => {
  const kit = programWorld(audience).kit();
  return open(kit, PROGRAM_SUBJECTS[audience]).then((screen) => ({
    kit,
    screen,
  }));
};

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Текущий шаг дерева по умолчанию — шаг 2 урока 1 проекта 1. */
const CURRENT_STEP = {
  projectId: projectId(1),
  lessonId: lessonId(1),
  stepId: stepId(2),
};

const STUDENT_ROWS = [
  {
    projectId: projectId(1),
    title: 'Основы JavaScript',
    label: '1. Основы JavaScript (0/2)',
    status: 'current',
  },
  {
    projectId: projectId(2),
    title: 'Массивы',
    label: '2. Массивы (0/1)',
    status: 'locked',
  },
];

const MENTOR_ROWS = [
  {
    projectId: projectId(1),
    title: 'Основы JavaScript',
    label: '1. Основы JavaScript',
    meta: '(2 урока)',
  },
  {
    projectId: projectId(2),
    title: 'Массивы',
    label: '2. Массивы',
    meta: '(1 урок)',
  },
];

describe('программа модуля — три аудитории', () => {
  test('ментор: проекты снимка с числом уроков, без статусов; дерево и запись студента не читаются', async () => {
    const { kit, screen } = await openAs('mentor');

    expect(screen.view().data).toStrictEqual({ projects: MENTOR_ROWS });
    expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
    expect(callsOf(kit, 'getStudentInStream')).toEqual([]);
  });

  test('пример student: статусы дерева, пройденные уроки из общего числа в подписи, числа уроков нет, текущий шаг из дерева', async () => {
    const { kit, screen } = await openAs('student');

    expect(screen.view().data).toStrictEqual({
      projects: STUDENT_ROWS,
      currentStep: CURRENT_STEP,
    });
    expect(
      callsOf(kit, 'getStudentInStream').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toMatchObject([{ studentId: STUDENT_RECORD }]);
  });

  test('запись закрыта (ушёл): те же статусы из дерева, у «в процессе» — stopped («📍 Остановился здесь»); текущего шага и кнопки к нему нет', async () => {
    const kit = new LearningWorld()
      .withProgram()
      .withRecord(STUDENT, STREAM, 'closed')
      .withTree()
      .kit();

    const screen = await open(kit, STUDENT);

    expect(screen.view().data).toStrictEqual({
      projects: [{ ...STUDENT_ROWS[0], stopped: true }, STUDENT_ROWS[1]],
    });
    expect(screen.view().actions.map((action) => action.name)).not.toContain(
      'toCurrent',
    );
  });

  test('гость: как у ментора — число уроков без статусов; прогресс не читается', async () => {
    const { kit, screen } = await openAs('guest');

    expect(screen.view().data).toStrictEqual({ projects: MENTOR_ROWS });
    expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
  });

  test('студент другого потока — гость этого: прогресс не читается', async () => {
    const { kit, screen } = await openAs('outsider');

    expect(screen.view().data).toStrictEqual({ projects: MENTOR_ROWS });
    expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
    expect(
      callsOf(kit, 'getStudentInStream').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
  });
});

describe('программа модуля — края', () => {
  test('ответ getStudentProgress без progress — отказ «поток не найден»: прогресс живёт в снимке потока', async () => {
    const kit = programWorld('student').withProgressGone().kit();

    const screen = await open(kit, STUDENT);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'STREAM_NOT_FOUND' },
    });
  });
});

describe('программа модуля — действия', () => {
  test('строка проекта — переход в проект с потоком и id', async () => {
    const { screen } = await openAs('mentor');

    const outcome = await screen.act({
      action: 'openProject',
      input: { projectId: projectId(2) },
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('programProject', { streamId: STREAM, projectId: projectId(2) }),
    );
  });

  test('«⬅️ К потоку» — переход в карточку потока', async () => {
    const { screen } = await openAs('student');

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });
});

describe('программа модуля — «К текущему шагу»', () => {
  const namesOf = (screen: Awaited<ReturnType<typeof open>>) =>
    screen.view().actions.map((action) => action.name);

  test('студент: действие есть, переход — на текущий шаг дерева с потоком, проектом и уроком', async () => {
    const { screen } = await openAs('student');

    expect(namesOf(screen)).toContain('toCurrent');
    expect(
      await screen.act({ action: 'toCurrent', revision: 1, trace }),
    ).toEqual(
      movedTo('programStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(1),
        stepId: stepId(2),
      }),
    );
  });

  test('нет текущего шага (программа пройдена): currentStep в данных нет, кнопки нет', async () => {
    const kit = programWorld('student').withTree(FINISHED_TREE).kit();

    const screen = await open(kit, STUDENT);

    expect(screen.view().data).not.toHaveProperty('currentStep');
    expect(namesOf(screen)).not.toContain('toCurrent');
  });
});

describe('программа модуля — длинная программа', () => {
  /** 24 проекта: на этой длине программа ломала строку экрана. */
  const LONG_SNAPSHOT = Array.from({ length: 24 }, (_, index) => ({
    projectId: projectId(index + 1),
    projectTitle: `Проект ${index + 1}: Тема ${index + 1}`,
    lessons: [],
  }));

  test('24 проекта — все строкой на экране: список не режется и не листается', async () => {
    const kit = new LearningWorld()
      .withStream(streamOf(1, { contentSnapshot: LONG_SNAPSHOT }))
      .kit();

    const screen = await open(kit);
    const projects = (
      screen.view().data as {
        projects: {
          projectId: string;
          title: string;
          label: string;
          meta: string;
        }[];
      }
    ).projects;

    expect(projects).toHaveLength(24);
    expect(projects[0]).toEqual({
      projectId: projectId(1),
      title: 'Тема 1',
      label: '1. Тема 1',
      meta: '(0 уроков)',
    });
    expect(projects[23]?.label).toBe('24. Тема 24');
  });
});
