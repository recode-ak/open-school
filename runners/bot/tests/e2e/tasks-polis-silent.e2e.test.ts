import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  CompleteStepUcDef,
  InactivitySweepJobDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { RemindTasksJobDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';
import { openTaskKinds } from '../helpers/open-task-kinds';
import {
  completeStudent,
  forgetAndreyWindow,
  letReviewsExpire,
  startSession,
} from '../helpers/student-fate';

// «На мне», когда polis молчит: карточку задачи приносит вклад владельца, и
// сведений о потоке у него нет. Экран говорит «Сервис недоступен», а не
// «Внутренняя ошибка» и не «Ничего не ждёт». Задача открыта при живом polis, и
// к ней ведёт «▶️ К задаче» её «Новой задачи» — так открыта карточка именно
// этого вида. Сообщения о задаче («Новая задача», утренняя сводка) при молчании
// уходят со словами «данные не получены». Граница: прочие виды задач — тесты кода вкладов
// (`*-task.pcode.test.ts`), прочий отказ — там же; ответ экрана —
// `my-tasks.scode.test.ts`.

const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2 (запись `f0f0…`)
const MENTOR_TG = 1004; // «Алексей» — ментор потока 2
const STREAM = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'; // «JS Core — Поток 2»
const RECORD = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';

/** Шаги модуля потока 2 в порядке выдачи: на последнем — программа пройдена. */
const PROGRAM_STEPS = [
  'd0d0d0d0-d0d0-d0d0-d0d0-d0d0d0d0d0d0',
  'd1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1',
  'd2d2d2d2-d2d2-d2d2-d2d2-d2d2d2d2d2d2',
  'd6d6d6d6-d6d6-d6d6-d6d6-d6d6d6d6d6d6',
  'd7d7d7d7-d7d7-d7d7-d7d7-d7d7d7d7d7d7',
] as const;

const NEW_CASE = '📋 Новая задача';
const REMINDER = '📋 Ждёт тебя';
const SILENT_TASK = 'Задача: [данные не получены]';
const TO_TASK = '▶️ К задаче';
const UNAVAILABLE = 'Сервис недоступен';

/** Простой Андрея: к якорю мира он не занимается 15 дней. */
const sweepIdle = async (world: SchoolWorld) => {
  expectOk(await world.core.app.runJob(StreamModuleDef, InactivitySweepJobDef));
};

/** День старта потока, который ещё набирают, наступил. */
const noticeStarts = async (world: SchoolWorld) => {
  expectOk(await world.core.app.runJob(StreamModuleDef, SyncStreamTasksJobDef));
};

/** Андрей проходит всю программу — ментору пора поставить итог. */
const finishProgram = async (world: SchoolWorld) => {
  const { app } = world.core;
  for (const stepId of PROGRAM_STEPS) {
    await startSession(app, {
      studentTelegramId: ANDREY_TG,
      streamId: STREAM,
      studentId: RECORD,
    });
    expectOk(
      await app.apiApp.dispatch(
        StreamModuleDef,
        CompleteStepUcDef.command({
          studentId: RECORD,
          streamId: STREAM,
          stepId,
        }),
        await app.userByTelegramId(ANDREY_TG),
        testTrace(),
      ),
    );
  }
};

/** Последнему — итог, время отзывов вышло: поток 2 можно завершить. */
const setLastOutcome = async (world: SchoolWorld) => {
  await forgetAndreyWindow(world.core.app);
  await completeStudent(world.core.app, {
    callerTelegramId: MENTOR_TG,
    streamId: STREAM,
    studentId: RECORD,
    outcome: 'unfinished',
  });
  await world.settled();
  await letReviewsExpire(world.core);
};

describe('E2E: «На мне», polis замолчал', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('tasks-polis-silent-e2e', {
      silentPolis: 'after-restart',
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test.each([
    ['учёба стоит', 'studyStalled', 'andrey', sweepIdle, 'стоит'],
    ['студент не занимается', 'studentIdle', 'dev', sweepIdle, 'не занимается'],
    [
      'пора запустить поток',
      'startDue',
      'dev',
      noticeStarts,
      'поток ещё не запущен',
    ],
    ['пора поставить итог', 'outcomeDue', 'dev', finishProgram, 'ждёт итога'],
    ['поток можно завершить', 'completable', 'dev', setLastOutcome, 'заверш'],
  ] as const)('%s: «Сервис недоступен»', async (_, kind, key, open, words) => {
    const person = world.person(key);
    await open(world);
    await world.settled();
    const lines = person
      .lines()
      .filter(({ text }) => text.startsWith(NEW_CASE) && text.includes(words));
    expect(lines).toHaveLength(1);
    const tg = key === 'andrey' ? ANDREY_TG : MENTOR_TG;
    expect(await openTaskKinds(world.core.app, tg)).toContain(
      STREAM_TASK_KINDS[kind],
    );
    await world.restart();

    await person.pressIn(lines[0]?.text ?? '', TO_TASK);

    expect(person.last().text).toBe(UNAVAILABLE);
  });

  // Задачу открывает задание приложения мира — его polis жив; сообщение о ней
  // собирает узел бота, и у него polis молчит. Реакции потоков на общей шине —
  // у обоих приложений, и «Новых задач» две, у живого бота — одна.
  test('«Новая задача» уходит: на месте задачи — «данные не получены», «▶️ К задаче» — при ней', async () => {
    const student = world.person('andrey');
    await world.restart();

    await sweepIdle(world);
    await world.settled();

    const notes = student
      .lines()
      .filter(({ text }) => text.startsWith(NEW_CASE));
    expect([...new Set(notes.map(({ text }) => text))]).toEqual([
      `${NEW_CASE}.\n${SILENT_TASK}`,
    ]);
    await student.pressIn(notes[0]?.text ?? '', TO_TASK);
    expect(student.last().text).toBe(UNAVAILABLE);
  });

  test('утренняя сводка уходит: на месте задачи — «данные не получены», «📋 На мне» — при ней', async () => {
    const mentor = world.person('dev');
    await finishProgram(world);
    await world.settled();
    await world.restart();
    world.core.setNow(world.core.now() + 4 * 24 * 60 * 60 * 1000);

    expectOk(await world.core.app.runJob(TaskModuleDef, RemindTasksJobDef));
    await world.settled();

    const notes = mentor
      .lines()
      .filter(({ text }) => text.startsWith(REMINDER));
    expect(notes.map(({ text }) => text)).toEqual([
      `${REMINDER}:\n${SILENT_TASK}`,
    ]);
    await mentor.pressIn(notes[0]?.text ?? '', '📋 На мне');
    expect(mentor.last().text).toBe(UNAVAILABLE);
  });
});
