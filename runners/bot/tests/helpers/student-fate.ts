import { existsSync } from 'node:fs';
import { STUDENT_EXAMPLES_FILE } from '@o-scl/assembly/testing';
import {
  PeerReviewModuleDef,
  REVIEW_WINDOW_DAYS,
  SyncReviewTasksJobDef,
} from '@o-scl/domain/peer-review/contract';
import {
  CompleteStudentUcDef,
  DropStudentUcDef,
  type ModuleOutcome,
  StartSessionUcDef,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { JsonFile } from 'dmg-core/app';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { SchoolWorld } from './open-school-world.types';
import type { TestApp } from './test-app';

/**
 * Судьба студента потока через настоящие UC модуля `stream`: событие
 * `stream.student.*` публикует UoW модуля, а не публикация на legacy-шине
 * (legacy-шина отдаёт DMG-подписчикам только по карте `inbound`).
 * Вызывающий — ментор потока (или сам студент для `dropStudent`).
 */

export async function completeStudent(
  app: TestApp,
  args: {
    callerTelegramId: number;
    streamId: string;
    studentId: string;
    outcome: ModuleOutcome;
  },
): Promise<void> {
  const caller = await app.userByTelegramId(args.callerTelegramId);
  expectOk(
    await app.apiApp.dispatch(
      StreamModuleDef,
      CompleteStudentUcDef.command({
        streamId: args.streamId,
        studentId: args.studentId,
        outcome: args.outcome,
      }),
      caller,
      testTrace(),
    ),
  );
}

/**
 * Студент начинает занятие (или продолжает идущее — `reused`): шаг
 * отмечается только внутри занятия. Подготовка мира через настоящий UC.
 */
export async function startSession(
  app: TestApp,
  args: { studentTelegramId: number; streamId: string; studentId: string },
): Promise<void> {
  const caller = await app.userByTelegramId(args.studentTelegramId);
  expectOk(
    await app.apiApp.dispatch(
      StreamModuleDef,
      StartSessionUcDef.command({
        streamId: args.streamId,
        studentId: args.studentId,
      }),
      caller,
      testTrace(),
    ),
  );
}

export async function dropStudent(
  app: TestApp,
  args: { studentTelegramId: number; streamId: string; studentId: string },
): Promise<void> {
  const caller = await app.userByTelegramId(args.studentTelegramId);
  expectOk(
    await app.apiApp.dispatch(
      StreamModuleDef,
      DropStudentUcDef.command({
        streamId: args.streamId,
        studentId: args.studentId,
      }),
      caller,
      testTrace(),
    ),
  );
}

/** Окно «завершил» Андрея из мира `core-education` (`camp-live-passed`). */
const ANDREY_WINDOW = 'c1a11111-1111-4111-8111-111111111111';

/**
 * Мир даёт Андрею, который ещё учится, окно «завершил»: окно той же судьбы
 * второй раз не открывается. Чтобы итог открыл окно и задачи, окно мира
 * убирается из временной копии стенда.
 */
export async function forgetAndreyWindow(app: TestApp): Promise<void> {
  const file = new JsonFile(app.fixtures.peerReview.campaigns);
  const rows = (await file.read()) as { uuid: string }[];
  await file.write(rows.filter((row) => row.uuid !== ANDREY_WINDOW));
}

/**
 * Отзывы написать не успели: окно закрылось, сверки сняли их задачи и открыли
 * ментору «поток можно завершить», если держать его больше нечему.
 */
export async function letReviewsExpire({
  app,
  now,
  setNow,
}: SchoolWorld['core']): Promise<void> {
  setNow(now() + (REVIEW_WINDOW_DAYS.streamFate * 24 + 1) * 60 * 60 * 1000);
  expectOk(await app.runJob(PeerReviewModuleDef, SyncReviewTasksJobDef));
  expectOk(await app.runJob(StreamModuleDef, SyncStreamTasksJobDef));
}

/**
 * Дополнение фикстуры стенда: студент потока «учится» и успел пройти шаг
 * (иначе уход классифицируется как `never_started`, а не «забросил»).
 * Правит временную копию `students.json` стенда, общий мир не меняется
 * (иначе Job бездействия подхватил бы студента во всех стендах). Вызывают до
 * первого чтения студентов: участие и исход примеров заносятся в polis при
 * нём, и правка файла после ничего бы не изменила.
 */
export async function makeStudentActive(
  app: TestApp,
  studentId: string,
): Promise<void> {
  const { dbDir } = app.fixtures;
  if (existsSync(`${dbDir}/${STUDENT_EXAMPLES_FILE}`)) {
    throw new Error('Студенты стенда уже прочитаны: правка опоздала');
  }
  const file = new JsonFile(`${dbDir}/streams/students.json`);
  const students = (await file.read()) as Array<Record<string, unknown>>;
  const student = students.find((s) => s.uuid === studentId);
  if (!student) throw new Error(`Нет студента фикстуры ${studentId}`);
  const stepId = 'd0d0d0d0-d0d0-d0d0-d0d0-d0d0d0d0d0d0';
  student.status = 'active';
  student.currentStepId = stepId;
  student.steps = [
    {
      stepId,
      status: 'completed',
      issuedAt: student.enrolledAt,
      completedAt: student.enrolledAt,
    },
  ];
  await file.write(students);
}
