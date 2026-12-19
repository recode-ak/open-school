import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import { ListOwnStudentsUc } from './list-own-students.uc';
import {
  closedSession,
  DAY,
  MINUTE,
  makeEnv,
  OTHER_ID,
  OTHER_STREAM,
  owner,
  REQ,
  STREAM,
  stranger,
  streamOf,
  studentState,
  T0,
} from './student-uc.fixture';

// «Мои записи»: все записи вызывающего с потоками, порядок — `OwnStudentDqs.ordered()`
// (живая первой, затем по enrolledAt убыванию; порядок как правило — в тестах DQS,
// здесь — что он применён к записям субъекта). Субъект берётся из вызова: userId во
// входе нет, чужую запись запросить нельзя. Право — `allowAll` по построению.

const LIVE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const GRADUATE = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const REMOVED = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const STRANGERS = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

let env: ReturnType<typeof makeEnv>;
const ask = (caller: Caller<StreamUser> = owner) =>
  new ListOwnStudentsUc(env.deps, StreamModuleDef).handle({}, caller, REQ);

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(
    streamOf('active'),
    streamOf('completed', { uuid: OTHER_STREAM }),
  );
});

describe('ListOwnStudentsUc', () => {
  it('все записи пользователя с потоками: живая первой, затем свежие сверху; законченные итогом или уходом включены', async () => {
    env.seedStudents(
      studentState('advanced', {
        uuid: GRADUATE,
        streamId: OTHER_STREAM,
        enrolledAt: T0,
      }),
      studentState('abandoned', {
        uuid: REMOVED,
        streamId: OTHER_STREAM,
        enrolledAt: T0 + 2 * DAY,
        abandonDetails: { who: 'mentor', cause: 'by_mentor' },
      }),
      studentState('active', { uuid: LIVE, enrolledAt: T0 + DAY }),
    );

    const res = expectOk(await ask());

    expect(res.map((item) => item.student.uuid)).toEqual([
      LIVE,
      REMOVED,
      GRADUATE,
    ]);
    expect(res.map((item) => item.stream?.uuid)).toEqual([
      STREAM,
      OTHER_STREAM,
      OTHER_STREAM,
    ]);
    expect(res[0]?.student).toMatchObject({
      status: 'active',
      inProgress: true,
    });
  });

  it('чужие записи не попадают: каждый вызывающий видит только свои', async () => {
    env.seedStudents(
      studentState('active', { uuid: LIVE }),
      studentState('advanced', {
        uuid: STRANGERS,
        userId: OTHER_ID,
        streamId: OTHER_STREAM,
      }),
    );

    expect(expectOk(await ask(owner)).map((item) => item.student.uuid)).toEqual(
      [LIVE],
    );
    expect(
      expectOk(await ask(stranger)).map((item) => item.student.uuid),
    ).toEqual([STRANGERS]);
  });

  it('поток записи не найден — запись остаётся, потока в элементе нет', async () => {
    env = makeEnv();
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('advanced', { uuid: GRADUATE, streamId: OTHER_STREAM }),
    );

    const res = expectOk(await ask());

    expect(res).toHaveLength(1);
    expect(res[0]?.student.uuid).toBe(GRADUATE);
    expect(res[0]?.stream).toBeUndefined();
  });

  it('ушедший с ждущей просьбой вернуться — момент просьбы в элементе; отклонённая просьба — нет (п2 SC-5)', async () => {
    env.seedStudents(
      studentState('abandoned', {
        uuid: REMOVED,
        abandonDetails: { who: 'self', cause: 'voluntary' },
        returnRequest: { at: T0 + 5 * DAY, leftAt: T0 + DAY },
      }),
      studentState('abandoned', {
        uuid: GRADUATE,
        streamId: OTHER_STREAM,
        abandonDetails: { who: 'self', cause: 'voluntary' },
        returnRequest: {
          at: T0 + 5 * DAY,
          leftAt: T0 + DAY,
          declined: { at: T0 + 6 * DAY, reason: 'позже' },
        },
      }),
    );

    const res = expectOk(await ask());

    const byId = new Map(res.map((item) => [item.student.uuid, item]));
    expect(byId.get(REMOVED)?.returnAskedAt).toBe(T0 + 5 * DAY);
    expect(byId.get(GRADUATE)).not.toHaveProperty('returnAskedAt');
  });
});

// Окно возврата на «сейчас»: `StudentAr.view()` часов не знает,
// поэтому UC чтения отдаёт `session` на `this.now()`. Здесь — только транзит
// времени; правило срока и его граница — у `StudentAr.viewAt` (student.ar.test.ts).

const LAST = T0 + 10 * MINUTE;
const UNTIL = LAST + (60 + 180) * MINUTE;
const autoClosed = () =>
  closedSession(T0, LAST, 'timeout', { lastActionAt: LAST });

describe('ListOwnStudentsUc — окно возврата на «сейчас»', () => {
  const sessionAt = async (now: number) => {
    env = makeEnv(now);
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active', { studySessions: [autoClosed()] }));
    return expectOk(await ask())[0]?.student.session;
  };

  it('срок истёк — returnableUntil в session записи нет', async () => {
    const session = await sessionAt(UNTIL + 1);

    expect(session).toBeDefined();
    expect(session && 'returnableUntil' in session).toBe(false);
    expect(session?.last?.closedBy).toBe('timeout');
  });
});
