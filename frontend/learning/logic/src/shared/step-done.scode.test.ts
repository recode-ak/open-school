import { describe, expect, test } from 'bun:test';
import { StudentErrors } from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StepDoneScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  FINISHED_TREE,
  lessonId,
  PROGRAM_SUBJECTS,
  type ProgramAudience,
  programWorld,
  projectId,
  STUDENT,
  STUDENT_RECORD,
  stepId,
  streamId,
  subjectContext,
  treeAtStep,
  type WorldSession,
} from '../learning-world.test-kit';

// Код экрана «шаг завершён»: уровень (урок, проект, программа) и адрес
// завершённого проекта и урока — в параметрах; всё остальное экран считает
// заново по дереву прогресса, поэтому повторное открытие (старая ссылка,
// перезапуск) идемпотентно, а `next` всегда ведёт на текущий шаг дерева в
// занятии (`studyStep`), а не на «следующий по моменту завершения». Данных нет — не студент потока или
// адрес не из снимка. Тесты `пример <имя>:` — по одному на пример экрана.
//
// Занятие: следующее действие выбирает занятие. Идёт —
// «Следующий урок» / «Следующий проект» и «Завершить занятие»; закрыто —
// «Начать занятие» вместо них, на текущий шаг; конец программы — только
// «Моя учёба», а итог занятия — блоком `closed`, если занятие закрыл конец
// программы. «📖 К программе» нет: на неё ведёт «Моя учёба».

const trace = requestTrace('r-act');
const STREAM = streamId(1);

type Level = 'lesson' | 'project' | 'program';
type At = { level: Level; project: number; lesson: number };

const open = (kit: RuntimeKit, audience: ProgramAudience, at: At) =>
  kit.runtime.open(
    StepDoneScreenDef.at({
      streamId: STREAM,
      level: at.level,
      projectId: projectId(at.project),
      lessonId: lessonId(at.lesson),
    }),
    RuntimeKit.options(subjectContext(PROGRAM_SUBJECTS[audience])),
  );

const LESSON_DONE: At = { level: 'lesson', project: 1, lesson: 1 };
const PROJECT_DONE: At = { level: 'project', project: 1, lesson: 2 };
const PROGRAM_DONE: At = { level: 'program', project: 2, lesson: 3 };

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

/** Занятие идёт. */
const SESSION_OPEN: WorldSession = {
  open: {
    startedAt: Date.UTC(2026, 11, 5, 14, 40),
    lastActionAt: Date.UTC(2026, 11, 5, 15, 10),
    idleMinutes: 60,
  },
};

/** Занятие закрыто `closedBy` с итогом 1 ч 25 мин и четырьмя шагами. */
const closedBy = (
  by: 'self' | 'timeout' | 'program_end' | 'reconstructed',
): WorldSession => ({
  last: {
    startedAt: Date.UTC(2026, 11, 5, 12, 15),
    endedAt: Date.UTC(2026, 11, 5, 13, 40),
    closedBy: by,
    returned: false,
    durationMinutes: 85,
    steps: 4,
    idleMinutes: 60,
  },
});

/** Студент потока 1: занятие идёт, дерево — `tree`. */
const sessionWorld = (tree = treeAtStep(4)) =>
  programWorld('student').withTree(tree).withSession(SESSION_OPEN);

describe('шаг завершён — три уровня', () => {
  test('пример lessonInSession: конец урока, занятие идёт — название урока, прогресс, следующий шаг, запись и sessionOpen; «Следующий урок» и «Завершить занятие»', async () => {
    const kit = sessionWorld().kit();

    const screen = await open(kit, 'student', LESSON_DONE);

    expect(screen.view().data).toStrictEqual({
      done: {
        level: 'lesson',
        title: 'Переменные',
        module: { completed: 3, total: 5 },
        project: { completed: 3, total: 4 },
        next: {
          projectId: projectId(1),
          lessonId: lessonId(2),
          stepId: stepId(4),
        },
        studentId: STUDENT_RECORD,
        sessionOpen: true,
      },
    });
    expect(actionNames(screen)).toEqual(['nextLesson', 'end']);
  });

  test('пример projectInSession: конец проекта, занятие идёт — без прогресса проекта; «Следующий проект» и «Завершить занятие»', async () => {
    const kit = sessionWorld(treeAtStep(5)).kit();

    const screen = await open(kit, 'student', PROJECT_DONE);

    expect(screen.view().data).toStrictEqual({
      done: {
        level: 'project',
        title: 'Основы JavaScript',
        module: { completed: 4, total: 5 },
        next: {
          projectId: projectId(2),
          lessonId: lessonId(3),
          stepId: stepId(5),
        },
        studentId: STUDENT_RECORD,
        sessionOpen: true,
      },
    });
    expect(actionNames(screen)).toEqual(['nextProject', 'end']);
  });

  test('пример lessonNoSession: занятие закрыто — sessionOpen: false; только «Начать занятие», «Следующий урок» и «Завершить» скрыты', async () => {
    const kit = programWorld('student')
      .withTree(treeAtStep(4))
      .withSession(closedBy('timeout'))
      .kit();

    const screen = await open(kit, 'student', LESSON_DONE);

    expect(screen.view().data).toStrictEqual({
      done: {
        level: 'lesson',
        title: 'Переменные',
        module: { completed: 3, total: 5 },
        project: { completed: 3, total: 4 },
        next: {
          projectId: projectId(1),
          lessonId: lessonId(2),
          stepId: stepId(4),
        },
        studentId: STUDENT_RECORD,
        sessionOpen: false,
      },
    });
    expect(actionNames(screen)).toEqual(['begin']);
  });

  test('пример programClosed: конец программы — занятие закрыто концом программы: closed с итогом занятия, только «Моя учёба»', async () => {
    const kit = programWorld('student')
      .withTree(FINISHED_TREE)
      .withSession(closedBy('program_end'))
      .kit();

    const screen = await open(kit, 'student', PROGRAM_DONE);

    expect(screen.view().data).toStrictEqual({
      done: {
        level: 'program',
        module: { completed: 5, total: 5 },
        studentId: STUDENT_RECORD,
        sessionOpen: false,
        closed: { durationMinutes: 85, steps: 4 },
      },
    });
    expect(actionNames(screen)).toEqual(['toStudy']);
  });

  test.each(['self', 'timeout', 'reconstructed'] as const)(
    'конец программы, последнее занятие закрыто иначе (%s): блока closed нет — итог показывает хаб',
    async (by) => {
      const kit = programWorld('student')
        .withTree(FINISHED_TREE)
        .withSession(closedBy(by))
        .kit();

      const screen = await open(kit, 'student', PROGRAM_DONE);

      expect(screen.view().data).toStrictEqual({
        done: {
          level: 'program',
          module: { completed: 5, total: 5 },
          studentId: STUDENT_RECORD,
          sessionOpen: false,
        },
      });
    },
  );

  test('конец программы, занятий нет: блока closed нет, sessionOpen: false', async () => {
    const kit = programWorld('student').withTree(FINISHED_TREE).kit();

    const screen = await open(kit, 'student', PROGRAM_DONE);

    expect(screen.view().data).toMatchObject({
      done: { level: 'program', sessionOpen: false },
    });
    expect(screen.view().data).not.toHaveProperty('done.closed');
  });

  test('читает поток, запись и прогресс — тела шагов и заголовки уроков не нужны', async () => {
    const kit = sessionWorld().kit();

    await open(kit, 'student', LESSON_DONE);

    expect([...new Set(kit.ucs.names())].sort()).toEqual(
      ['getStream', 'getStudentInStream', 'getStudentProgress'].sort(),
    );
  });
});

describe('шаг завершён — идемпотентность и текущий шаг', () => {
  test('старая ссылка: студент ушёл на два шага дальше — next ведёт на текущий шаг дерева', async () => {
    const kit = sessionWorld(treeAtStep(5)).kit();

    const screen = await open(kit, 'student', LESSON_DONE);

    expect(screen.view().data).toMatchObject({
      done: {
        level: 'lesson',
        next: {
          projectId: projectId(2),
          lessonId: lessonId(3),
          stepId: stepId(5),
        },
      },
    });
  });

  test('урок завершён, а текущего шага нет (программа пройдена): next нет, «Следующий урок» и «Начать занятие» скрыты — «Моя учёба»', async () => {
    const kit = programWorld('student').withTree(FINISHED_TREE).kit();

    const screen = await open(kit, 'student', LESSON_DONE);

    expect(screen.view().data).toMatchObject({ done: { level: 'lesson' } });
    expect(screen.view().data).not.toHaveProperty('done.next');
    expect(actionNames(screen)).toEqual(['toStudy']);
  });

  test('запись закрыта (ушёл): данные завершения есть, next нет; «Следующий урок», «Начать занятие» и «Завершить занятие» нет — «Моя учёба»', async () => {
    const kit = programWorld('student')
      .withRecord(STUDENT, STREAM, 'closed')
      .withTree(treeAtStep(4))
      .kit();

    const screen = await open(kit, 'student', LESSON_DONE);

    expect(screen.view().data).toMatchObject({
      done: {
        level: 'lesson',
        title: 'Переменные',
        module: { completed: 3, total: 5 },
      },
    });
    expect(screen.view().data).not.toHaveProperty('done.next');
    expect(actionNames(screen)).toEqual(['toStudy']);
  });
});

describe('шаг завершён — пример missing: данных нет', () => {
  test.each(['guest', 'mentor'] as const)(
    'не студент потока (%s): данных нет, остаётся «Моя учёба» вместо «К программе»; прогресс не читается',
    async (audience) => {
      const kit = programWorld(audience).kit();

      const screen = await open(kit, audience, LESSON_DONE);

      expect(screen.view().status).toBe('ready');
      expect(screen.view().data).toEqual({});
      expect(actionNames(screen)).toEqual(['toStudy']);
      expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
    },
  );

  test.each([
    ['урока нет в проекте', { level: 'lesson', project: 1, lesson: 3 }],
    ['проекта нет в снимке', { level: 'project', project: 9, lesson: 1 }],
  ] satisfies readonly [string, At][])(
    'студент, устаревший адрес — %s: данных нет, «Моя учёба»',
    async (_name, at) => {
      const kit = sessionWorld().kit();

      const screen = await open(kit, 'student', at);

      expect(screen.view().data).toEqual({});
      expect(actionNames(screen)).toEqual(['toStudy']);
    },
  );
});

describe('шаг завершён — пример stale: итог устарел', () => {
  test('пример stale: старая ссылка на итог программы при незавершённой программе — итог устарел, только «Моя учёба»', async () => {
    const kit = sessionWorld().kit();

    const screen = await open(kit, 'student', PROGRAM_DONE);

    expect(screen.view().data).toStrictEqual({ stale: true });
    expect(actionNames(screen)).toEqual(['toStudy']);
  });

  test('урок не пройден целиком — итог урока устарел, «Следующий урок» нет', async () => {
    const kit = sessionWorld(treeAtStep(2)).kit();

    const screen = await open(kit, 'student', LESSON_DONE);

    expect(screen.view().data).toStrictEqual({ stale: true });
    expect(actionNames(screen)).toEqual(['toStudy']);
  });

  test('проект не пройден целиком — итог проекта устарел', async () => {
    const kit = sessionWorld(treeAtStep(2)).kit();

    const screen = await open(kit, 'student', PROJECT_DONE);

    expect(screen.view().data).toStrictEqual({ stale: true });
    expect(actionNames(screen)).toEqual(['toStudy']);
  });
});

describe('шаг завершён — действия', () => {
  const INPUT = { studentId: STUDENT_RECORD, streamId: STREAM };

  test('«Следующий урок» — переход на текущий шаг дерева с потоком, проектом, уроком и шагом', async () => {
    const kit = sessionWorld().kit();
    const screen = await open(kit, 'student', LESSON_DONE);

    expect(
      await screen.act({ action: 'nextLesson', revision: 1, trace }),
    ).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(2),
        stepId: stepId(4),
      }),
    );
  });

  test('«Следующий проект» — переход на текущий шаг дерева', async () => {
    const kit = sessionWorld(treeAtStep(5)).kit();
    const screen = await open(kit, 'student', PROJECT_DONE);

    expect(
      await screen.act({ action: 'nextProject', revision: 1, trace }),
    ).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(2),
        lessonId: lessonId(3),
        stepId: stepId(5),
      }),
    );
  });

  test('«Начать занятие» — StartSession с записью и потоком; переход на текущий шаг дерева', async () => {
    const kit = programWorld('student')
      .withTree(treeAtStep(4))
      .withSession(closedBy('timeout'))
      .kit();
    const screen = await open(kit, 'student', LESSON_DONE);

    const outcome = await screen.act({ action: 'begin', revision: 1, trace });

    expect(callsOf(kit, 'startSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(2),
        stepId: stepId(4),
      }),
    );
  });

  test('«Начать занятие» кончило паузу — переход на текущий шаг с заметкой «пауза закончилась»', async () => {
    const kit = programWorld('student')
      .withTree(treeAtStep(4))
      .withSession(closedBy('timeout'))
      .withPauseEnded('2026-12-30')
      .kit();
    const screen = await open(kit, 'student', LESSON_DONE);

    const outcome = await screen.act({ action: 'begin', revision: 1, trace });

    expect(outcome).toEqual({
      ...movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(2),
        stepId: stepId(4),
      }),
      note: '⏸ Пауза закончилась — с возвращением.',
    });
  });

  test('«Начать занятие» закрыло занятие в другом потоке (closedElsewhere): адрес шага несёт closedStreamId этого потока', async () => {
    const kit = programWorld('student')
      .withTree(treeAtStep(4))
      .withSession(closedBy('timeout'))
      .withClosedElsewhere(streamId(2))
      .kit();
    const screen = await open(kit, 'student', LESSON_DONE);

    const outcome = await screen.act({ action: 'begin', revision: 1, trace });

    expect(outcome).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(2),
        stepId: stepId(4),
        closedStreamId: streamId(2),
      }),
    );
  });

  test('«Завершить занятие» — EndSession с записью и потоком; переход в хаб этого потока', async () => {
    const kit = sessionWorld().kit();
    const screen = await open(kit, 'student', LESSON_DONE);

    const outcome = await screen.act({ action: 'end', revision: 1, trace });

    expect(callsOf(kit, 'endSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual(movedTo('studyHub', { streamId: STREAM }));
  });

  test('«🎓 Моя учёба» — переход в хаб этого потока', async () => {
    const kit = programWorld('student').withTree(FINISHED_TREE).kit();
    const screen = await open(kit, 'student', PROGRAM_DONE);

    const outcome = await screen.act({
      action: 'toStudy',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('studyHub', { streamId: STREAM }));
  });

  test('отказ действия занятия — исход refused с кодом ошибки, перехода нет', async () => {
    const kit = sessionWorld()
      .withSessionRefusal(StudentErrors.SESSION_NOT_OPEN.make())
      .kit();
    const screen = await open(kit, 'student', LESSON_DONE);

    const outcome = await screen.act({ action: 'end', revision: 1, trace });

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: StudentErrors.SESSION_NOT_OPEN.code },
    });
  });
});
