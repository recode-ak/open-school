import { beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { StreamAr, UserMentoringDqs } from '@o-scl/domain/stream';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  owner,
  REQ,
  streamOf,
  studentState,
  T0,
} from '../../student/uc/student-uc.fixture';
import { GetUserMentoringUc } from './get-user-mentoring.uc';

// Сводка «Менторство» человека: UC — только проводка. Потоки — выборка по
// `mentorId` из входа, участники — одним чтением по всем потокам (`findByStreams`), сборка —
// `UserMentoringDqs`. Счёт людей, разбивка, заявки — тесты DQS
// (user-mentoring.dqs.test.ts).

const OWN_1 = '11111111-1111-4111-8111-111111111111';
const OWN_2 = '22222222-2222-4222-8222-222222222223';
const FOREIGN_1 = '33333333-3333-4333-8333-333333333334';
const MY_STREAM = '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f10';
const MY_SECOND_STREAM = 'a1111111-1111-4111-8111-111111111111';
const FOREIGN_STREAM = 'a2222222-2222-4222-8222-222222222222';

let env: ReturnType<typeof makeEnv>;
const ask = (userId: string) =>
  new GetUserMentoringUc(env.deps, StreamModuleDef).handle(
    { userId },
    owner,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
  const streams = [
    streamOf('active', { uuid: MY_STREAM, mentorId: MENTOR_ID }),
    streamOf('completed', { uuid: MY_SECOND_STREAM, mentorId: MENTOR_ID }),
    streamOf('active', { uuid: FOREIGN_STREAM, mentorId: OTHER_ID }),
  ];
  env.seedStreams(...streams);
  // Выборка фейка отвечает по фильтру: ответит правильно, только если UC передал mentorId.
  env.streams.findAll = async (filter) =>
    streams
      .filter(
        (s) => filter?.mentorId === undefined || s.mentorId === filter.mentorId,
      )
      .map((s) => StreamAr.restore(s));
  env.seedStudents(
    studentState('active', { uuid: OWN_1, userId: OWN_1, streamId: MY_STREAM }),
    studentState('advanced', {
      uuid: OWN_2,
      userId: OWN_2,
      streamId: MY_SECOND_STREAM,
    }),
    studentState('active', {
      uuid: FOREIGN_1,
      userId: FOREIGN_1,
      streamId: FOREIGN_STREAM,
    }),
  );
  // Участники — одним чтением по всем потокам (`findByStreams`); ответ по
  // набору id, поэтому чужой поток попадёт, только если UC передаст его id.
  env.students.findByStreams = async (streamIds) =>
    env.rows().filter((s) => streamIds.some((id) => s.belongsToStream(id)));
  env.students.findByStream = async () => {
    throw new Error(
      'findByStream не должен звониться: участники — findByStreams',
    );
  };
});

describe('GetUserMentoringUc', () => {
  it('потоки только указанного ментора: поток другого ментора не попадает', async () => {
    const res = expectOk(await ask(MENTOR_ID));

    expect(res.streams.map((row) => row.streamId).sort()).toEqual(
      [MY_STREAM, MY_SECOND_STREAM].sort(),
    );
  });

  it('у строки — полис её потока', async () => {
    const res = expectOk(await ask(MENTOR_ID));

    for (const { streamId, polisId } of res.streams) {
      const ids = new DerivedPolisIds(env.deps.polis.id, streamId);
      expect(polisId).toBe(ids.polisId);
    }
    expect(res.streams).toHaveLength(2);
  });

  it('участники каждого потока подгружены: студенты в строках — только из потоков ментора', async () => {
    const res = expectOk(await ask(MENTOR_ID));

    const rowOf = (streamId: string) =>
      res.streams.find((row) => row.streamId === streamId);
    expect(rowOf(MY_STREAM)?.breakdown?.total).toBe(1);
    expect(rowOf(MY_SECOND_STREAM)?.breakdown?.total).toBe(1);
    expect(res.summary?.breakdown.total).toBe(2);
  });

  it('«сейчас» (this.now()) передаётся в сборку сводки (DOM-14)', async () => {
    const build = spyOn(UserMentoringDqs.prototype, 'build');
    try {
      expectOk(await ask(MENTOR_ID));
      expect(build).toHaveBeenCalledWith(T0);
    } finally {
      build.mockRestore();
    }
  });

  it('breakdown строки и итогов отдаётся в ответе UC', async () => {
    const res = expectOk(await ask(MENTOR_ID));

    const mine = res.streams.find((row) => row.streamId === MY_STREAM);
    expect(mine?.breakdown).toMatchObject({ total: 1, studying: 1, passed: 0 });
    expect(res.summary?.breakdown).toMatchObject({
      total: 2,
      studying: 1,
      passed: 1,
    });
  });
});
