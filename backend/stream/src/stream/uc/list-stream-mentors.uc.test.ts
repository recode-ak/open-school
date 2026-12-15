import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { ListStreamMentorsUc } from './list-stream-mentors.uc';
import { MENTOR_ID, makeEnv, REQ, state, system } from './stream-uc.fixture';

// Ментор потока — получатель уведомлений о студентах потока: выход —
// массив из 0–1 элемента (его читают получатели `from: 'query'`), потока нет
// — пустой массив, не ошибка.

const S = (n: number) =>
  `0b6f2c1e-8a4d-4f3b-9c2e-${String(n).padStart(12, '0')}`;

let env: ReturnType<typeof makeEnv>;
const ask = (streamId: string, caller = system) =>
  new ListStreamMentorsUc(env.deps, StreamModuleDef).handle(
    { streamId },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('active', { uuid: S(1), mentorId: MENTOR_ID }));
});

describe('ListStreamMentorsUc', () => {
  it('поток есть — один ментор потока', async () => {
    expect(expectOk(await ask(S(1)))).toEqual([{ mentorId: MENTOR_ID }]);
  });

  it('потока нет — пустой массив, не ошибка', async () => {
    expect(expectOk(await ask(S(2)))).toEqual([]);
  });
});
