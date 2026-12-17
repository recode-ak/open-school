import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { GetStudentUc } from './get-student.uc';
import {
  makeEnv,
  OTHER_STREAM,
  REQ,
  STUDENT,
  studentState,
  system,
  USER,
} from './student-uc.fixture';

// П-1 брифа Ф3: запись по id для соседних модулей; нет — пусто, не ошибка.

let env: ReturnType<typeof makeEnv>;
const ask = (studentId = STUDENT) =>
  new GetStudentUc(env.deps, StreamModuleDef).handle(
    { studentId },
    system,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('GetStudentUc', () => {
  it('запись есть — вид с потоком, человеком и исходом', async () => {
    env.seedStudents(studentState('requested', { streamId: OTHER_STREAM }));

    expect(expectOk(await ask()).student).toMatchObject({
      uuid: STUDENT,
      streamId: OTHER_STREAM,
      userId: USER,
      outcome: { category: 'requested' },
    });
  });

  it('записи нет — пусто', async () => {
    expect(expectOk(await ask())).toStrictEqual({});
  });
});
