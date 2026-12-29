import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import {
  issued,
  OTHER_ID,
  owner,
  STEP_1,
  studentState,
} from '../../student/uc/student-uc.fixture';
import {
  approvedBy,
  makeEnv,
  participantState,
  REQ,
  STREAM,
  studying,
  T0,
  USER,
  withSchool,
} from '../group-participant-uc.fixture';
import { GetGroupStandingUc } from './get-group-standing.uc';

// Основание вызывающего остаться в группе студентов — для строки о группе
// после ухода (прощание, «перестал учиться»). Ветки оснований — тесты
// `group-bases.dqs.test.ts`; здесь — обязанности UC: читаются записи, роли и
// запись участника самого вызывающего (во входе ни `userId`, ни записи нет),
// ответ — только признак, без ссылки и без ошибок.

/** Вторая запись вызывающего — в другом потоке. */
const OTHER_STREAM_RECORD = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let env: ReturnType<typeof makeEnv>;

const ask = (school: Parameters<typeof withSchool>[1] = {}) =>
  new GetGroupStandingUc(withSchool(env, school), StreamModuleDef).handle(
    {},
    owner,
    REQ,
  );

/** Ушедшая запись вызывающего в потоке `STREAM`. */
const left = () => studentState('abandoned', { streamId: STREAM });

beforeEach(() => {
  env = makeEnv();
  env.seedStudents();
});

describe('GetGroupStandingUc', () => {
  it('только ушедшая запись — основания нет', async () => {
    env.seedStudents(left());

    expect(expectOk(await ask())).toEqual({ hasBasis: false });
  });

  it('учится в другом потоке — основание есть', async () => {
    env.seedStudents(left(), {
      ...studying(),
      uuid: OTHER_STREAM_RECORD,
      streamId: OTHER_ID,
    });

    expect(expectOk(await ask())).toEqual({ hasBasis: true });
  });

  it('выпускник другого потока выбрал «Хочу учиться дальше» — основание есть', async () => {
    env.seedStudents(
      left(),
      studentState('advanced', {
        uuid: OTHER_STREAM_RECORD,
        streamId: OTHER_ID,
        completedAt: T0,
        completionDetails: { nextPreference: 'wants_next' },
      }),
    );

    expect(expectOk(await ask())).toEqual({ hasBasis: true });
  });

  it('выпускник записался дальше и ушёл — основания нет: строка о группе будет', async () => {
    env.seedStudents(
      studentState('abandoned', {
        streamId: STREAM,
        enrolledAt: T0 + 1,
        steps: [issued(STEP_1)],
        updatedAt: T0 + 2,
      }),
      studentState('advanced', {
        uuid: OTHER_STREAM_RECORD,
        streamId: OTHER_ID,
        completedAt: T0,
        completionDetails: { nextPreference: 'wants_next' },
      }),
    );

    expect(expectOk(await ask())).toEqual({ hasBasis: false });
  });

  it('роль школы — основание есть: роли читаются портом по userId вызывающего', async () => {
    env.seedStudents(left());
    const asked: string[] = [];

    const res = await ask({
      rolesOf: (userId) => {
        asked.push(userId);
        return ['MENTOR'];
      },
    });

    expect(expectOk(res)).toEqual({ hasBasis: true });
    expect(asked).toEqual([USER]);
  });

  it('заявку в группу принял организатор — основание есть: запись участника вызывающего читается', async () => {
    env.seedStudents(left());
    env.participants.seed(
      participantState({ request: approvedBy('organizer') }),
    );

    expect(expectOk(await ask())).toEqual({ hasBasis: true });
  });

  it('чужое основание не в счёт: учится другой человек, у вызывающего только ушедшая запись — основания нет', async () => {
    env.seedStudents(left(), {
      ...studying(),
      uuid: OTHER_STREAM_RECORD,
      userId: OTHER_ID,
    });

    expect(expectOk(await ask())).toEqual({ hasBasis: false });
  });
});
