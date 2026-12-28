import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  type PauseState,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StudyStepScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  FINISHED_TREE,
  type LearningWorld,
  lessonId,
  PROGRAM_SUBJECTS,
  type ProgramAudience,
  programWorld,
  projectId,
  refuse,
  STUDENT,
  STUDENT_RECORD,
  stepId,
  streamId,
  streamOf,
  subjectContext,
  treeAtStep,
  type WorldSession,
} from '../learning-world.test-kit';

// Код шага занятия: та же карточка шага, что у программы (`StepCard`, данные
// проверяет `program-step.scode.test.ts`), кнопки — только прохождения.
// Текущий шаг живой записи: занятие идёт — `✅ Выполнено` (`completeStep`,
// переход по уровню завершения) и `⏹ Завершить занятие`; занятия нет —
// `▶️ Начать занятие`, шаг остаётся. Не текущий шаг — `К текущему шагу` в
// занятии; текущего нет (программа пройдена, запись закрыта) — `🎓 Моя учёба`.
// Листания, «К уроку» и «К программе» нет: читать программу — `programStep`.
//
// Автосмена занятия: начало занятия, закрывшее открытое в другом потоке
// (`closedElsewhere` в ответе UC), ведёт на шаг с `closedStreamId`; код
// читает название того потока для строки «занятие завершено». Параметр живёт
// на одном экране: следующие шаги его не получают.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

/** Текущий шаг дерева по умолчанию — шаг 2 урока 1 проекта 1. */
const CURRENT_STEP = {
  projectId: projectId(1),
  lessonId: lessonId(1),
  stepId: stepId(2),
};

/** Занятие идёт (блок `session` записи в ответе `getStudentProgress`). */
const SESSION_OPEN: WorldSession = {
  open: {
    startedAt: Date.UTC(2026, 11, 5, 14, 40),
    lastActionAt: Date.UTC(2026, 11, 5, 15, 10),
    idleMinutes: 60,
  },
};

/** Занятие закрыто самим студентом: идущего нет. */
const SESSION_CLOSED: WorldSession = {
  last: {
    startedAt: Date.UTC(2026, 11, 4, 9, 0),
    endedAt: Date.UTC(2026, 11, 4, 10, 25),
    closedBy: 'self',
    returned: false,
    durationMinutes: 85,
    steps: 4,
    idleMinutes: 60,
  },
};

/** Студент потока: занятие идёт. */
const sessionWorld = () => programWorld('student').withSession(SESSION_OPEN);

const open = (
  kit: RuntimeKit,
  audience: ProgramAudience,
  at: {
    project?: number;
    lesson?: number;
    step: number;
    closedStreamId?: string;
  },
) =>
  kit.runtime.open(
    StudyStepScreenDef.at({
      streamId: STREAM,
      projectId: projectId(at.project ?? 1),
      lessonId: lessonId(at.lesson ?? 1),
      stepId: stepId(at.step),
      ...(at.closedStreamId === undefined
        ? {}
        : { closedStreamId: at.closedStreamId }),
    }),
    RuntimeKit.options(subjectContext(PROGRAM_SUBJECTS[audience])),
  );

const openAs = async (
  audience: ProgramAudience,
  at: { project?: number; lesson?: number; step: number },
) => {
  const kit = programWorld(audience).kit();
  return { kit, screen: await open(kit, audience, at) };
};

type Opened = Awaited<ReturnType<typeof openAs>>['screen'];

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('шаг занятия — кнопки по состоянию', () => {
  test('пример inSession: текущий шаг, занятие идёт — карточка шага программы с completion; «Выполнено» и «Завершить занятие»', async () => {
    const screen = await open(sessionWorld().kit(), 'student', { step: 2 });

    expect(screen.view().data).toMatchObject({
      step: {
        title: 'Объявление',
        status: 'current',
        completion: { studentId: STUDENT_RECORD, sessionOpen: true },
      },
    });
    expect(actionNames(screen)).toEqual(['complete', 'end']);
  });

  test('пример noSession — текущий шаг, занятия нет: только «Начать занятие»', async () => {
    const screen = await open(programWorld('student').kit(), 'student', {
      step: 2,
    });

    expect(actionNames(screen)).toEqual(['begin']);
    expect(screen.view().data).toMatchObject({
      step: { completion: { sessionOpen: false } },
    });
  });

  test('пример notCurrent — пройденный шаг, занятие идёт: только «К текущему шагу»', async () => {
    const kit = programWorld('student').withSession(SESSION_OPEN).kit();

    const screen = await open(kit, 'student', { step: 1 });

    expect(actionNames(screen)).toEqual(['toCurrent']);
    expect(screen.view().data).toMatchObject({ currentStep: CURRENT_STEP });
  });

  test('пример finished: программа пройдена — только «Моя учёба»', async () => {
    const kit = programWorld('student').withTree(FINISHED_TREE).kit();

    const screen = await open(kit, 'student', {
      project: 2,
      lesson: 3,
      step: 5,
    });

    expect(actionNames(screen)).toEqual(['toStudy']);
  });

  test('запись закрыта — на пройденном шаге и там, где остановился: только «Моя учёба»', async () => {
    const world = () =>
      programWorld('student').withRecord(STUDENT, STREAM, 'closed').kit();
    const completed = await open(world(), 'student', { step: 1 });
    const stopped = await open(world(), 'student', { step: 2 });

    expect(actionNames(completed)).toEqual(['toStudy']);
    expect(actionNames(stopped)).toEqual(['toStudy']);
  });

  test('шаг закрыт деревом — данных карточки нет, «К текущему шагу» есть', async () => {
    const screen = await open(programWorld('student').kit(), 'student', {
      step: 3,
    });

    expect(screen.view().data).toStrictEqual({ currentStep: CURRENT_STEP });
    expect(actionNames(screen)).toEqual(['toCurrent']);
  });

  test('пример missing: читает гость — данных нет, только «Моя учёба»', async () => {
    const screen = await open(programWorld('guest').kit(), 'guest', {
      step: 1,
    });

    expect(screen.view().data).toStrictEqual({});
    expect(actionNames(screen)).toEqual(['toStudy']);
  });
});

const completing = async (
  world: LearningWorld,
  at: { project?: number; lesson?: number; step: number },
) => {
  const kit = world.kit();
  const screen = await open(kit, 'student', at);
  return { kit, screen };
};

describe('шаг занятия — «✅ Выполнено»: переходы по уровню', () => {
  test('level step: команда с записью студента, потоком и шагом; переход — следующий шаг того же урока', async () => {
    const world = sessionWorld().withCompletion({
      level: 'step',
      currentStepId: stepId(3),
    });
    const { kit, screen } = await completing(world, { step: 2 });

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'completeStep').map((call) => call.input)).toEqual([
      { studentId: STUDENT_RECORD, streamId: STREAM, stepId: stepId(2) },
    ]);
    expect(outcome).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(1),
        stepId: stepId(3),
      }),
    );
  });

  test('level lesson: переход на stepDone урока с проектом и уроком завершённого шага', async () => {
    const world = sessionWorld()
      .withTree(treeAtStep(3))
      .withCompletion({
        level: 'lesson',
        currentStepId: stepId(4),
        completedLessonId: lessonId(1),
      });
    const { screen } = await completing(world, { step: 3 });

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('stepDone', {
        streamId: STREAM,
        level: 'lesson',
        projectId: projectId(1),
        lessonId: lessonId(1),
      }),
    );
  });

  test('level project: переход на stepDone проекта', async () => {
    const world = sessionWorld()
      .withTree(treeAtStep(4))
      .withCompletion({
        level: 'project',
        currentStepId: stepId(5),
        completedProjectId: projectId(1),
      });
    const { screen } = await completing(world, { lesson: 2, step: 4 });

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('stepDone', {
        streamId: STREAM,
        level: 'project',
        projectId: projectId(1),
        lessonId: lessonId(2),
      }),
    );
  });

  test('level stream: переход на stepDone уровня program — программа пройдена', async () => {
    const world = sessionWorld()
      .withTree(treeAtStep(5))
      .withCompletion({ level: 'stream', completed: true });
    const { screen } = await completing(world, {
      project: 2,
      lesson: 3,
      step: 5,
    });

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('stepDone', {
        streamId: STREAM,
        level: 'program',
        projectId: projectId(2),
        lessonId: lessonId(3),
      }),
    );
  });
});

describe('шаг занятия — «✅ Выполнено»: повтор без ошибки', () => {
  test('already_completed: исход stayed, карточка перечитана — «Пройден», «Выполнено» скрыто, «К текущему шагу» ведёт вперёд', async () => {
    const world = sessionWorld().withCompletion({
      level: 'already_completed',
      currentStepId: stepId(3),
    });
    const { kit, screen } = await completing(world, { step: 2 });
    const readsBefore = callsOf(kit, 'getStudentProgress').length;
    // Шаг уже отмечен в другом окне: дерево, которое увидит перечитывание.
    world.withTree(treeAtStep(3));

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'getStudentProgress').length).toBeGreaterThan(
      readsBefore,
    );
    expect(screen.view().data).toMatchObject({
      step: { status: 'completed' },
      currentStep: {
        projectId: projectId(1),
        lessonId: lessonId(1),
        stepId: stepId(3),
      },
    });
    expect(screen.view().data).not.toHaveProperty('step.completion');
    expect(actionNames(screen)).not.toContain('complete');
    expect(actionNames(screen)).toContain('toCurrent');
  });

  test('повтор на последнем шаге программы: остаёмся на карточке «Пройден», кнопок прохождения нет', async () => {
    const world = sessionWorld()
      .withTree(treeAtStep(5))
      .withCompletion({ level: 'already_completed', currentStepId: stepId(5) });
    const { screen } = await completing(world, {
      project: 2,
      lesson: 3,
      step: 5,
    });
    world.withTree(FINISHED_TREE);

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(screen.view().data).toMatchObject({ step: { status: 'completed' } });
    expect(screen.view().data).not.toHaveProperty('step.completion');
    expect(screen.view().data).not.toHaveProperty('currentStep');
    expect(actionNames(screen)).toEqual(['toStudy']);
  });
});

describe('шаг занятия — «✅ Выполнено»: отказы с причиной человеку', () => {
  test('отказ UC: исход refused с caught, перехода нет, карточка прежняя', async () => {
    const error = StudentErrors.STUDY_CLOSED;
    const world = sessionWorld().withCompletionRefusal(error.make());
    const { screen } = await completing(world, { step: 2 });
    const before = screen.view().data;

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: error.code, caught: true },
    });
    expect(screen.view().data).toEqual(before);
  });
});

describe('шаг занятия — занятие: действия', () => {
  const INPUT = { studentId: STUDENT_RECORD, streamId: STREAM };

  test('«Начать занятие» — StartSession с записью и потоком; экран остаётся на том же шаге и перечитывается: теперь «Выполнено» и «Завершить занятие»', async () => {
    const world = programWorld('student');
    const kit = world.kit();
    const screen = await open(kit, 'student', { step: 2 });
    // Занятие открыто командой: перечитывание увидит его в блоке записи.
    world.withSession(SESSION_OPEN);

    const outcome = await screen.act({ action: 'begin', revision: 1, trace });

    expect(callsOf(kit, 'startSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(actionNames(screen)).toEqual(['complete', 'end']);
  });

  test('«Завершить занятие» — EndSession с записью и потоком; переход в хаб этого потока', async () => {
    const kit = sessionWorld().kit();
    const screen = await open(kit, 'student', { step: 2 });

    const outcome = await screen.act({ action: 'end', revision: 1, trace });

    expect(callsOf(kit, 'endSession').map((call) => call.input)).toEqual([
      INPUT,
    ]);
    expect(outcome).toEqual(movedTo('studyHub', { streamId: STREAM }));
  });

  test('«К текущему шагу» — текущий шаг дерева в занятии', async () => {
    const screen = await open(sessionWorld().kit(), 'student', { step: 1 });

    const outcome = await screen.act({
      action: 'toCurrent',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('studyStep', { streamId: STREAM, ...CURRENT_STEP }),
    );
  });

  test('«🎓 Моя учёба» — переход в хаб этого потока', async () => {
    const kit = programWorld('student').withTree(FINISHED_TREE).kit();
    const screen = await open(kit, 'student', {
      project: 2,
      lesson: 3,
      step: 5,
    });

    const outcome = await screen.act({
      action: 'toStudy',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('studyHub', { streamId: STREAM }));
  });

  test('отказ действия занятия — исход refused с caught; карточка прежняя', async () => {
    const error = StudentErrors.STUDY_CLOSED;
    const world = sessionWorld().withSessionRefusal(error.make());
    const screen = await open(world.kit(), 'student', { step: 2 });
    const before = screen.view().data;

    const outcome = await screen.act({ action: 'end', revision: 1, trace });

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: error.code, caught: true },
    });
    expect(screen.view().data).toEqual(before);
  });
});

const OTHER = streamId(2);
const OTHER_TITLE = 'Основы JavaScript — лето';

/** Мир с занятием в потоке 1 и вторым потоком мира, где занятие закрыто. */
const switchedWorld = () =>
  sessionWorld().withStream(streamOf(2, { title: OTHER_TITLE }));

const streamReads = (kit: RuntimeKit) =>
  callsOf(kit, 'getStream').map((call) => call.input);

describe('шаг занятия — строка о занятии, закрытом в другом потоке', () => {
  test('closedStreamId в адресе: данные несут closedElsewhere с названием того потока; чтение getStream одно лишнее', async () => {
    const plain = sessionWorld().kit();
    await open(plain, 'student', { step: 2 });
    const kit = switchedWorld().kit();

    const screen = await open(kit, 'student', {
      step: 2,
      closedStreamId: OTHER,
    });

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      step: { status: 'current' },
      closedElsewhere: { streamTitle: OTHER_TITLE },
    });
    expect(streamReads(kit)).toContainEqual({ streamId: OTHER });
    expect(streamReads(kit)).toHaveLength(streamReads(plain).length + 1);
  });

  test('без closedStreamId: поля closedElsewhere нет, чтений чужого потока нет', async () => {
    const kit = switchedWorld().kit();

    const screen = await open(kit, 'student', { step: 2 });

    expect(screen.view().data).not.toHaveProperty('closedElsewhere');
    expect(streamReads(kit)).not.toContainEqual({ streamId: OTHER });
  });

  test('поток из closedStreamId не читается: экран готов, строки нет', async () => {
    const kit = sessionWorld().kit();

    const screen = await open(kit, 'student', {
      step: 2,
      closedStreamId: OTHER,
    });

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({ step: { status: 'current' } });
    expect(screen.view().data).not.toHaveProperty('closedElsewhere');
  });

  test('polis молчит о потоке из closedStreamId — отказ, а не шаг без строки', async () => {
    const world = sessionWorld();
    const kit = world.kit();
    kit.ucs.answer(GetStreamUcDef, ({ input }) => {
      const stream = world.streams.get(
        (input as { streamId: string }).streamId,
      );
      return stream === undefined
        ? refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }))
        : ok(stream);
    });

    const screen = await open(kit, 'student', {
      step: 2,
      closedStreamId: OTHER,
    });

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  test('closedStreamId равен текущему потоку: строки нет, лишнего чтения нет', async () => {
    const plain = sessionWorld().kit();
    await open(plain, 'student', { step: 2 });
    const kit = sessionWorld().kit();

    const screen = await open(kit, 'student', {
      step: 2,
      closedStreamId: STREAM,
    });

    expect(screen.view().data).not.toHaveProperty('closedElsewhere');
    expect(streamReads(kit)).toHaveLength(streamReads(plain).length);
  });

  test('«Начать занятие» закрыло занятие в другом потоке: переход на тот же шаг с closedStreamId', async () => {
    const world = programWorld('student').withClosedElsewhere(OTHER);
    const kit = world.kit();
    const screen = await open(kit, 'student', { step: 2 });
    world.withSession(SESSION_OPEN);

    const outcome = await screen.act({ action: 'begin', revision: 1, trace });

    expect(outcome).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        ...CURRENT_STEP,
        closedStreamId: OTHER,
      }),
    );
  });

  test('«Выполнено» на экране со строкой: следующий шаг без closedStreamId — строка не едет дальше', async () => {
    const world = switchedWorld().withCompletion({
      level: 'step',
      currentStepId: stepId(3),
    });
    const kit = world.kit();
    const screen = await open(kit, 'student', {
      step: 2,
      closedStreamId: OTHER,
    });

    const outcome = await screen.act({
      action: 'complete',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('studyStep', {
        streamId: STREAM,
        projectId: projectId(1),
        lessonId: lessonId(1),
        stepId: stepId(3),
      }),
    );
  });

  test('«К текущему шагу» на экране со строкой: адрес без closedStreamId', async () => {
    const kit = switchedWorld().kit();
    const screen = await open(kit, 'student', {
      step: 1,
      closedStreamId: OTHER,
    });

    const outcome = await screen.act({
      action: 'toCurrent',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('studyStep', { streamId: STREAM, ...CURRENT_STEP }),
    );
  });
});

describe('шаг занятия — пауза', () => {
  /** Пауза идёт по 30 дек. */
  const ONGOING: PauseState = {
    current: {
      lastDay: '2026-12-30',
      until: Date.UTC(2026, 11, 30, 19),
      number: 1,
      extensions: 0,
    },
    count: 1,
    days: 14,
    termDays: 30,
    leftDays: 16,
    offer: 'extend',
  };

  test('на паузе без занятия — у отметки шага последний день паузы: строка «начнёшь занятие — пауза закончится»', async () => {
    const kit = programWorld('student').withPause(ONGOING).kit();
    const screen = await open(kit, 'student', { step: 2 });

    expect(screen.view().data).toMatchObject({
      step: { completion: { sessionOpen: false, pauseLastDay: '2026-12-30' } },
    });
  });

  test('паузы нет — у отметки шага дня паузы нет', async () => {
    const { screen } = await openAs('student', { step: 2 });

    const completion = (screen.view().data as { step: { completion: object } })
      .step.completion;
    expect('pauseLastDay' in completion).toBe(false);
  });

  test('«Начать занятие» кончил паузу — шаг перечитан с заметкой «пауза закончилась»', async () => {
    const world = programWorld('student')
      .withPause(ONGOING)
      .withPauseEnded('2026-12-30');
    const kit = world.kit();
    const screen = await open(kit, 'student', { step: 2 });
    world.withSession(SESSION_OPEN);

    const outcome = await screen.act({ action: 'begin', revision: 1, trace });

    expect(outcome).toMatchObject({
      kind: 'stayed',
      note: '⏸ Пауза закончилась — с возвращением.',
    });
  });
});
