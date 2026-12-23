import { beforeEach, describe, expect, it } from 'bun:test';
import type { StepView } from '@o-scl/domain/course/contract';
import { GetSnapshotStepsUcDef } from '@o-scl/domain/course/contract';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { type Caller, ok } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import {
  done,
  issued,
  makeEnv,
  mentor,
  OTHER_STREAM,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  STREAM,
  streamOf,
  studentState,
} from '../../student/uc/student-uc.fixture';
import { GetStreamStepUc } from './get-stream-step.uc';

// Ф4а, сценарий 6. Чтение шага из потока по снимку: содержимое берётся через
// курсовой system-UC `getSnapshotSteps` (stub), а не через `getStep` — у
// студента нет права на неопубликованное в курсе. Предполагаемый контракт:
// `GetStreamStepUcDef` ('getStreamStep', `type: 'query'`, `callers: ['user']`),
// вход `{ streamId, stepId }`, выход `StepView`, ошибки `STREAM_NOT_FOUND`,
// `STEP_NOT_FOUND` (шаг вне снимка потока), `ACCESS_DENIED` (не участник).
// Снимок потока — `contentSnapshot` фикстуры: STEP_1, STEP_2.
//
// Замок по прогрессу (решение Нурболата, Ф4а): студент видит содержимое шага,
// только если шаг в его прогрессе `completed` или `issued`; не выданный —
// `ACCESS_DENIED`, курс не спрашивается. Статус записи (учится, ушёл, прошёл,
// не прошёл) на замок не влияет. Ментор потока и модератор замка не знают.

const OUTSIDE = '99999999-9999-4999-8999-999999999991';

/** Шаг как его отдаёт курс: draft в курсе, но в снимке потока он есть. */
const courseView = (uuid: string, status: StepView['status']) =>
  ({
    uuid,
    moduleId: '3f2e1d0c-9b8a-4765-8432-10fedcba9876',
    kind: 'text',
    description: `Шаг ${uuid.slice(0, 2)}`,
    content: 'Текст шага',
    status,
    createdAt: 0,
    updatedAt: 0,
    version: 0,
  }) as unknown as StepView;

let env: ReturnType<typeof makeEnv>;
beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
  env.seedStudents(studentState('active', { steps: [done(STEP_1)] }));
  env.course.answer(GetSnapshotStepsUcDef, ({ stepIds }) =>
    ok(stepIds.map((id) => courseView(id, 'draft'))),
  );
});

const ask = (
  stepId: string,
  caller: Caller<StreamUser> = owner,
  streamId = STREAM,
) =>
  new GetStreamStepUc(env.deps, StreamModuleDef).handle(
    { streamId, stepId },
    caller,
    REQ,
  );

describe('GetStreamStepUc', () => {
  it('студент потока видит шаг из снимка, даже если в курсе он draft', async () => {
    const view = expectOk(await ask(STEP_1));

    expect(view.uuid).toBe(STEP_1);
    expect(view.status).toBe('draft');
  });

  it('ментор потока без записи студента видит не выданный студентам шаг', async () => {
    env.seedStudents();

    expect(expectOk(await ask(STEP_2, mentor)).uuid).toBe(STEP_2);
  });

  // Замок — по записи этого потока, а не по любой живой (`inStream`);
  // выбор записи при нескольких — `own-student.dqs.test.ts`.
  it('замок — по записи этого потока: шаг записи другого потока в этом потоке закрыт', async () => {
    env.seedStudents(
      studentState('active', {
        uuid: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        streamId: OTHER_STREAM,
        steps: [done(STEP_2)],
      }),
      studentState('active', { steps: [issued(STEP_1)] }),
    );

    expect(expectOk(await ask(STEP_1)).uuid).toBe(STEP_1);
    expectErr(await ask(STEP_2), 'ACCESS_DENIED');
  });

  it('студент: шаг не выдан (locked) — ACCESS_DENIED, курс не спрашивается', async () => {
    expectErr(await ask(STEP_2), 'ACCESS_DENIED');
    expect(env.course.received).toEqual([]);
  });

  // Решение Нурболата (Ф4а): статус записи на замок не влияет.
  it('студент с записью abandoned: пройденный шаг виден', async () => {
    env.seedStudents(studentState('abandoned', { steps: [done(STEP_1)] }));

    expect(expectOk(await ask(STEP_1)).uuid).toBe(STEP_1);
  });

  it('шаг вне снимка важнее замка — STEP_NOT_FOUND даже для студента без шагов, курс не спрашивается', async () => {
    env.seedStudents(studentState('active', { steps: [] }));

    expectErr(await ask(OUTSIDE), 'STEP_NOT_FOUND');
    expect(env.course.received).toEqual([]);
  });

  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const other = '99999999-9999-4999-8999-999999999999';

    const error = expectErr(
      await ask(STEP_1, owner, other),
      'STREAM_NOT_FOUND',
    );

    expect(error.payload).toEqual({ streamId: other });
  });

  it('курс спрашивается ровно по запрошенному шагу', async () => {
    await ask(STEP_1);

    expect(env.course.received).toHaveLength(1);
    expect(env.course.received[0]?.input).toEqual({ stepIds: [STEP_1] });
  });
});
