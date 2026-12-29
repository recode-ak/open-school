import { beforeEach, describe, expect, it } from 'bun:test';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import type { StudentState } from '@o-scl/domain/stream';
import {
  FinishPolisStepsJobDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { CoreErrors } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { FinishPolisStepsJob } from '../student/job/finish-polis-steps.job';
import { CompleteStepUc } from '../student/uc/complete-step.uc';
import { CompleteStudentUc } from '../student/uc/complete-student.uc';
import { DropStudentUc } from '../student/uc/drop-student.uc';
import { EnrollStudentUc } from '../student/uc/enroll-student.uc';
import { ReinstateStudentUc } from '../student/uc/reinstate-student.uc';
import {
  inSession,
  issued,
  MENTOR_ID,
  makeEnv,
  mentor,
  owner,
  REQ,
  SCHOOL_POLIS,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  T0,
  USER,
} from '../student/uc/student-uc.fixture';
import { DerivedPolisIds } from './derived-polis-ids';
import { C1, F1, H1, H2, PROGRAM } from './study-program.fixture';

// Учёба студента в polis вслед за его действиями (п25). Какие шаги из какого
// места — `study-goals.dcs.test.ts` домена; здесь — что записала школа, что
// polis и чем кончается обрыв между ними.

const SILENT = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
const WAIT = 60_000;
const STAY = { from: T0, came: 'self' as const, periodId: testUuid(700) };

let env: ReturnType<typeof makeEnv>;
const polisOf = () => new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId;
const own = { streamId: STREAM, studentId: STUDENT };
const complete = (stepId: string) =>
  new CompleteStepUc(env.deps, StreamModuleDef).handle(
    { ...own, stepId },
    owner,
    REQ,
  );
const drop = () =>
  new DropStudentUc(env.deps, StreamModuleDef).handle(own, owner, REQ);
const reinstate = () =>
  new ReinstateStudentUc(env.deps, StreamModuleDef).handle(own, mentor, REQ);
const outcome = () =>
  new CompleteStudentUc(env.deps, StreamModuleDef).handle(
    { ...own, outcome: 'advanced' },
    mentor,
    REQ,
  );
/** Разбор после срока. */
const finish = async () => {
  env.ctx.setNow(env.ctx.app.clock() + WAIT);
  const job = new FinishPolisStepsJob(env.deps, StreamModuleDef);
  return expectOk(await job.handle(Trace.forJob(FinishPolisStepsJobDef)));
};
const stored = () => env.students.restoredOrThrow(STUDENT).snapshot();
const goals = () => env.polis.study.goals();
const lessons = () =>
  env.polis.study.tasks('study.lesson').map(({ text }) => text);
const studying = (extra: Partial<StudentState> = {}) =>
  inSession({
    currentStepId: H1,
    steps: [issued(H1)],
    stays: [STAY],
    ...extra,
  });
/** Прошёл первый урок: цели заведены, открыт второй. */
const inFooter = async () => {
  expectOk(await complete(H1));
  expectOk(await complete(H2));
};

beforeEach(() => {
  env = makeEnv();
  env.polis.organizers = [MENTOR_ID];
  env.seedStreams(streamOf('active', { contentSnapshot: PROGRAM }));
  env.seedStudents(studying());
});

describe('завершение шага и polis', () => {
  it('шаг внутри урока в polis не пишет и polis не ждёт', async () => {
    env.polis.refuse('getPolis', SILENT);

    expect(expectOk(await complete(H1))).toMatchObject({ level: 'step' });

    expect(env.polis.written()).toEqual([]);
    expect(env.deps.taskTurns.taken).toEqual([]);
    expect(stored().goals).toBeUndefined();
  });

  it('целей ещё нет — конец урока заводит их и открывает следующий урок', async () => {
    expectOk(await complete(H1));

    expect(expectOk(await complete(H2))).toEqual({
      level: 'lesson',
      currentStepId: F1,
      completedLessonId: expect.any(String),
    });

    expect(goals()).toEqual(['Айгерим — учёба: open', '  Сайт-визитка: open']);
    expect(lessons()).toEqual(['Урок «Подвал»']);
    expect(stored().begun).toBeUndefined();
    expect(stored().currentStepId).toBe(F1);
    expect(stored().goals).toHaveLength(1);
  });

  it('конец проекта — он выполнен, следующий заведён; конец программы — цель студента ждёт исхода', async () => {
    await inFooter();

    expect(expectOk(await complete(F1))).toMatchObject({ level: 'project' });
    expect(goals()).toEqual([
      'Айгерим — учёба: open',
      '  Сайт-визитка: completed — Проект пройден, 2 урока',
      '  Магазин: open',
    ]);
    expect(lessons()).toEqual(['Урок «Корзина»']);

    expect(expectOk(await complete(C1))).toMatchObject({ level: 'stream' });
    expect(goals()[0]).toBe('Айгерим — учёба: open');
    expect(goals()[2]).toStartWith('  Магазин: completed');
    expect(lessons()).toEqual([]);
    expect(env.ctx.published.map(({ name }) => name)).toContain(
      'stream.student.programFinished',
    );
  });

  it('пройденный шаг повторно — polis не тронут', async () => {
    await inFooter();
    const before = env.polis.written().length;

    expect(expectOk(await complete(H2))).toMatchObject({
      level: 'already_completed',
    });
    expect(env.polis.written()).toHaveLength(before);
  });

  it('к вызову polis «начато» с шагом уже записано, шаг ещё не пройден', async () => {
    await inFooter();
    let before: unknown;
    env.polis.on('closeAppTask', () => {
      const { begun, currentStepId } = stored();
      before = { begun, currentStepId };
    });

    expectOk(await complete(F1));

    expect(before).toMatchObject({
      begun: { action: 'completeStep', stepId: F1, at: T0 },
      currentStepId: F1,
    });
  });

  it('polis лежит до «начато» — «недоступно», шаг не пройден', async () => {
    expectOk(await complete(H1));
    env.polis.refuse('getPolis', SILENT);

    expectErr(await complete(H2), 'SERVICE_UNAVAILABLE');
    expect(stored().begun).toBeUndefined();
    expect(stored().currentStepId).toBe(H2);
  });

  it('имени не получили — «недоступно», ничего не начато; оно нужно лишь новой цели', async () => {
    expectOk(await complete(H1));
    env.people.isSilent = true;

    expectErr(await complete(H2), 'SERVICE_UNAVAILABLE');
    expect(stored().begun).toBeUndefined();
    expect(env.polis.written()).toEqual([]);

    env.people.isSilent = false;
    expectOk(await complete(H2));
    env.people.isSilent = true;
    expectOk(await complete(F1));
  });

  it('человека сервис не знает — «Без имени»', async () => {
    env.people.names.set(USER, undefined);

    await inFooter();

    expect(goals()[0]).toBe('Без имени — учёба: open');
  });

  it('тёзка — цель с номером', async () => {
    env.polis.study.create({
      projectId: testUuid(800),
      polisId: polisOf(),
      name: 'Айгерим — учёба',
      result: 'Готово',
    });

    await inFooter();

    expect(goals()[1]).toBe('Айгерим — учёба (2): open');
  });

  it('пока читали полис, урок из программы убрали — конфликт, шаг не пройден', async () => {
    expectOk(await complete(H1));
    const [card] = PROGRAM;
    const [header] = card?.lessons ?? [];
    if (!card || !header) throw new Error('в программе нет урока');
    env.polis.on('getPolis', () =>
      env.seedStreams(
        streamOf('active', {
          contentSnapshot: [
            { ...card, lessons: [{ ...header, stepIds: [H1, H2, C1] }] },
          ],
          version: 1,
        }),
      ),
    );

    expectErr(await complete(H2), 'VERSION_CONFLICT');
    expect(stored().begun).toBeUndefined();
    expect(stored().currentStepId).toBe(H2);
  });

  describe('polis замолчал — разбор доводит без вторых целей', () => {
    const DONE = [
      'Айгерим — учёба: open',
      '  Сайт-визитка: completed — Проект пройден, 2 урока',
      '  Магазин: open',
    ];

    it.each([
      'closeAppTask',
      'completeProject',
      'addGoal',
      'startGoal',
      'openAppTask',
    ])('на шаге %s', async (name) => {
      await inFooter();
      env.polis.refuse(name, SILENT);

      expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');
      expect(stored().currentStepId).toBe(F1);
      expect(stored().begun).toMatchObject({ action: 'completeStep' });

      env.polis.recover(name);
      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(goals()).toEqual(DONE);
      expect(lessons()).toEqual(['Урок «Корзина»']);
      expect(stored().begun).toBeUndefined();
      expect(stored().currentStepId).toBe(C1);
      expect(stored().steps.at(-2)).toMatchObject({ completedAt: T0 });
    });

    it('записалось, а ответ потерян: повтор всего даёт то же', async () => {
      await inFooter();
      env.polis.refuseOnce('openAppTask', SILENT);
      expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');

      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(goals()).toEqual(DONE);
    });

    it('новой цели нет, а человека не назвали — разбор ждёт его имени', async () => {
      expectOk(await complete(H1));
      env.polis.refuse('createProject', SILENT);
      expectErr(await complete(H2), 'STUDENT_POLIS_SILENT');
      env.polis.recover('createProject');
      env.people.isSilent = true;

      expect(await finish()).toEqual({ processed: 0, failed: 1 });
      expect(stored().begun).toBeDefined();

      env.people.isSilent = false;
      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(goals()[0]).toBe('Айгерим — учёба: open');
    });
  });

  describe('polis отказал закрыть урок', () => {
    const REFUSED = CoreErrors.SERVICE_REFUSED.make({
      service: 'polis',
      code: 'TASK_NEW_RULE',
    });

    it('урок открыт — шага не было: снято, человеку причина', async () => {
      await inFooter();
      env.polis.refuse('closeAppTask', REFUSED);

      expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');
      expect(await finish()).toEqual({ processed: 1, failed: 0 });

      expect(stored().begun).toBeUndefined();
      expect(stored().currentStepId).toBe(F1);
      expect(env.ctx.published.at(-1)).toMatchObject({
        name: 'stream.student.actionCancelled',
        payload: { action: 'completeStep', by: USER },
      });
    });

    it('урока среди открытых нет — первый вызов прошёл: шаг доводят', async () => {
      await inFooter();
      env.polis.refuse('closeAppTask', REFUSED);
      expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');
      for (const task of env.polis.study.tasks()) env.polis.study.close(task);

      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(stored().currentStepId).toBe(C1);
      expect(lessons()).toEqual(['Урок «Корзина»']);
    });
  });

  it.each([
    ['addGoal', []],
    // Не начатый проект урока не лишает: пропущен один этот шаг
    ['startGoal', ['Урок «Корзина»']],
  ])(
    '%s: отказ после решающего шаг не держит, в журнале ошибка',
    async (name, open) => {
      await inFooter();
      const error = ProjectErrors.MANAGER_NOT_MEMBER.make({
        managerId: MENTOR_ID,
      });
      env.polis.refuse(name, error);

      expectOk(await complete(F1));

      expect(stored().begun).toBeUndefined();
      expect(stored().currentStepId).toBe(C1);
      expect(stored().lesson !== undefined).toBe(open.length > 0);
      expect(lessons()).toEqual(open);
      expect(env.ctx.logs).toContainEqual(
        expect.objectContaining({
          level: 'error',
          message: `polis не принял учёбу: ${name} — PROJECT_MANAGER_NOT_MEMBER`,
        }),
      );
    },
  );
});

describe('polis ломается на шаге учёбы каждый раз', () => {
  const FAULT = CoreErrors.SERVER_INTERNAL.make();
  const HOUR = 60 * 60_000;
  /** Разбор через `after` от нажатия. */
  const finishAfter = (pressed: number, after: number) => {
    env.ctx.setNow(pressed + after - WAIT);
    return finish();
  };
  const press = async () => {
    await inFooter();
    const pressed = env.ctx.app.clock();
    env.polis.refuse('addGoal', FAULT);
    expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');
    return pressed;
  };

  it('час ждём, дальше шаг пропущен: действие доведено, студент свободен', async () => {
    const pressed = await press();

    expect(await finishAfter(pressed, HOUR)).toEqual({
      processed: 0,
      failed: 1,
    });
    expect(stored().begun).toMatchObject({ action: 'completeStep' });
    expectErr(await drop(), 'STUDENT_POLIS_PENDING');

    expect(await finishAfter(pressed, HOUR + WAIT)).toEqual({
      processed: 1,
      failed: 0,
    });
    expect(stored().begun).toBeUndefined();
    expect(stored().currentStepId).toBe(C1);
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        message: 'polis не принял учёбу: addGoal — SERVER_INTERNAL',
        meta: expect.objectContaining({ studentId: STUDENT }),
      }),
    );
    expectOk(await drop());
  });

  it('ломается на `startGoal` — через час пропущен он один, урок открыт', async () => {
    await inFooter();
    const pressed = env.ctx.app.clock();
    env.polis.refuse('startGoal', FAULT);
    expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');

    expect(await finishAfter(pressed, HOUR + WAIT)).toEqual({
      processed: 1,
      failed: 0,
    });
    expect(stored().begun).toBeUndefined();
    expect(lessons()).toEqual(['Урок «Корзина»']);
  });

  it('polis не отвечает — ждём и дольше часа', async () => {
    const pressed = await press();
    env.polis.refuse('addGoal', SILENT);

    expect(await finishAfter(pressed, 5 * HOUR)).toEqual({
      processed: 0,
      failed: 1,
    });
    expect(stored().begun).toMatchObject({ action: 'completeStep' });
  });

  it('ломается на решающем шаге — ждём и дольше часа', async () => {
    await inFooter();
    const pressed = env.ctx.app.clock();
    env.polis.refuse('closeAppTask', FAULT);
    expectErr(await complete(F1), 'STUDENT_POLIS_SILENT');

    expect(await finishAfter(pressed, 5 * HOUR)).toEqual({
      processed: 0,
      failed: 1,
    });
    expect(stored().begun).toMatchObject({ action: 'completeStep' });
  });
});

describe('уход, исход и возвращение', () => {
  beforeEach(inFooter);

  it('уход: урок снят, проект и цель студента остановлены каждый своими словами', async () => {
    expectOk(await drop());

    expect(goals()).toEqual([
      'Айгерим — учёба: stopped — Ушёл сам, пройден 1 урок из 3',
      '  Сайт-визитка: stopped — Ушёл сам, пройден 1 урок из 2',
    ]);
    expect(lessons()).toEqual([]);
    expect(stored().status).toBe('abandoned');
    expect(stored().lesson).toBeUndefined();
  });

  it('вернулся — новая цель с номером', async () => {
    expectOk(await drop());

    expectOk(await reinstate());

    expect(goals().slice(2)).toEqual([
      'Айгерим — учёба (2): open',
      '  Сайт-визитка: open',
    ]);
    expect(lessons()).toEqual(['Урок «Подвал»']);
    expect(stored().goals).toHaveLength(2);
  });

  it('исход: программа пройдена — цель студента выполнена, нет — остановлена', async () => {
    expectOk(await complete(F1));
    expectOk(await complete(C1));

    expectOk(await outcome());

    expect(goals()[0]).toStartWith('Айгерим — учёба: completed — ');
  });

  it('пройдено не всё, а итог поставлен — как при уходе', async () => {
    expectOk(await outcome());

    expect(goals()[0]).toBe(
      'Айгерим — учёба: stopped — Поток завершён, пройден 1 урок из 3',
    );
    expect(lessons()).toEqual([]);
  });

  it.each(['closeAppTask', 'stopProject'])(
    'уход, polis замолчал на %s — разбор доводит',
    async (name) => {
      env.polis.refuse(name, SILENT);
      expectErr(await drop(), 'STUDENT_POLIS_SILENT');

      env.polis.recover(name);
      expect(await finish()).toEqual({ processed: 1, failed: 0 });
      expect(goals().every((it) => it.includes('stopped'))).toBe(true);
      expect(stored().status).toBe('abandoned');
    },
  );

  it('уход под замком «Задач» не зависает: замок учёбы — внутри', async () => {
    const { taskTurns } = env.deps;

    expectOk(await taskTurns.run('tasks', drop));

    expect(taskTurns.taken.slice(-2)).toEqual(['tasks', 'study.lesson']);
  });
});

describe('приход', () => {
  const enroll = () =>
    new EnrollStudentUc(env.deps, StreamModuleDef).handle(
      { streamId: STREAM },
      owner,
      REQ,
    );

  it('в поток, где идёт набор, — целей нет, имя не спрошено', async () => {
    env = makeEnv();
    env.seedStreams(streamOf('enrollment', { contentSnapshot: PROGRAM }));
    env.people.isSilent = true;

    expectOk(await enroll());

    expect(env.polis.written()).toEqual(['joinPolis']);
  });

  it('снимок прода без целей: вернувшемуся они заводятся как первые', async () => {
    env.seedStudents(
      studentState('abandoned', {
        currentStepId: H1,
        steps: [issued(H1)],
        stays: [{ ...STAY, gone: { at: T0, by: 'self' } }],
      }),
    );

    expectOk(await reinstate());

    expect(goals()).toEqual(['Айгерим — учёба: open', '  Сайт-визитка: open']);
    expect(lessons()).toEqual(['Урок «Вёрстка шапки»']);
  });
});
