import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { GetUserStudyUc } from './get-user-study.uc';
import {
  done,
  makeEnv,
  OTHER_ID,
  OTHER_STREAM,
  owner,
  REQ,
  STEP_1,
  STEP_2,
  streamOf,
  studentState,
  T0,
  USER,
} from './student-uc.fixture';

// Сводка «Учёба» человека: UC — только проводка. Читает записи человека из входа
// (`findByUser(userId)`) и отдаёт сборку `UserStudyDqs` на зоне школы и
// «сейчас». Что входит в строки и итоги, ритм, заявки — тесты DQS
// (user-study.dqs.test.ts); допуск `allowAll` — по построению.

const OWN = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHERS = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

let env: ReturnType<typeof makeEnv>;
const ask = (userId: string) =>
  new GetUserStudyUc(env.deps, StreamModuleDef).handle({ userId }, owner, REQ);

beforeEach(() => {
  env = makeEnv();
});

describe('GetUserStudyUc', () => {
  it('читаются записи указанного userId, а не вызывающего', async () => {
    env.seedStreams(
      streamOf('active'),
      streamOf('completed', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      studentState('active', { uuid: OWN, userId: USER }),
      studentState('advanced', {
        uuid: OTHERS,
        userId: OTHER_ID,
        streamId: OTHER_STREAM,
      }),
    );

    const res = expectOk(await ask(OTHER_ID));

    expect(res.streams.map((row) => row.studentId)).toEqual([OTHERS]);
    expect(res.streams[0]?.streamId).toBe(OTHER_STREAM);
  });

  it('зона школы применена: занятия в 18:30 и 19:30 UTC — два дня школы (в UTC был бы один)', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('active', {
        uuid: OWN,
        steps: [
          done(STEP_1, T0, Date.UTC(2026, 5, 1, 18, 30)),
          done(STEP_2, T0, Date.UTC(2026, 5, 1, 19, 30)),
        ],
        currentStepId: STEP_2,
      }),
    );

    const res = expectOk(await ask(USER));

    expect(res.summary?.studyDays).toBe(2);
  });
});

// Пауза в учёбе: в профиль паузы не идут (план § 5а) — сводка отдаёт
// только адреса записей и итоги.
describe('GetUserStudyUc — без пауз', () => {
  it('охранный: у записи с паузой строка — только адреса, сводка — без пауз', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('active', {
        uuid: OWN,
        userId: USER,
        pauses: [
          { takenAt: T0, until: T0 + 7 * 24 * 3_600_000, extensions: 0 },
        ],
      }),
    );

    const res = expectOk(await ask(USER));

    expect(Object.keys(res).sort()).toEqual(['streams', 'summary']);
    expect(res.streams.map((row) => Object.keys(row).sort())).toEqual([
      ['streamId', 'studentId'],
    ]);
    expect(JSON.stringify(res)).not.toContain('takenAt');
  });
});
