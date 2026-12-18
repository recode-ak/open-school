import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk, testUuid } from 'dmg-core/testing';
import {
  makeEnv,
  OTHER_STREAM,
  REQ,
  STREAM,
  studentState,
  system,
} from '../../student/uc/student-uc.fixture';
import { ListStreamLearnersUc } from './list-stream-learners.uc';

// Получатели «поток начался»: записи «учится» этого потока (`StudentAr.
// isLearning`), `userId` без повторов. Зовёт система без субъекта.

let env: ReturnType<typeof makeEnv>;

const ask = async () =>
  expectOk(
    await new ListStreamLearnersUc(env.deps, StreamModuleDef).handle(
      { streamId: STREAM },
      system,
      REQ,
    ),
  );

const record = (
  n: number,
  status: Parameters<typeof studentState>[0],
  extra: Parameters<typeof studentState>[1] = {},
) =>
  studentState(status, {
    uuid: testUuid(n),
    userId: testUuid(100 + n),
    ...extra,
  });

beforeEach(() => {
  env = makeEnv();
});

describe('ListStreamLearnersUc', () => {
  it('учащиеся этого потока — получатели; ушедшие до старта, заявки, выпускники и другие потоки — нет', async () => {
    env.seedStudents(
      record(1, 'active'),
      record(2, 'active'),
      record(3, 'abandoned'),
      record(4, 'requested'),
      record(5, 'advanced'),
      record(6, 'active', { streamId: OTHER_STREAM }),
    );

    expect(await ask()).toEqual([
      { userId: testUuid(101) },
      { userId: testUuid(102) },
    ]);
  });

  it('две записи «учится» одного человека — один получатель', async () => {
    env.seedStudents(
      record(1, 'active'),
      record(2, 'active', { userId: testUuid(101) }),
    );

    expect(await ask()).toEqual([{ userId: testUuid(101) }]);
  });

  it('в программе нет шагов — запуск не меняет зачисленных: получателей нет', async () => {
    env.seedStudents(record(1, 'enrolled'), record(2, 'enrolled'));

    expect(await ask()).toEqual([]);
  });
});
