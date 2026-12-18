import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STUDENT_GROUP_KEY,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { makeEnv } from '../../group-participant/group-participant-uc.fixture';
import { ListTopicChoiceExclusionsUc } from './list-topic-choice-exclusions.uc';
import {
  REQ,
  STUDENT,
  streamOf,
  studentState,
  system,
  T0,
  USER,
} from './student-uc.fixture';

// Получатели сообщения о выводе по смене выбора (`topicGroupExcludedOnChoice`,
// событие `nextPreferenceChosen`): тот же вывод, что у `listGroupExclusions`,
// но только если тема потока записи удалена — читается поток записи (V1
// ревью Ф4). Ветки — тесты `GroupExclusionsDqs.afterTopicRemoval`; здесь —
// что поток записи и её состояние читаются из хранилища.

let env: ReturnType<typeof makeEnv>;

const ask = (studentId = STUDENT) =>
  new ListTopicChoiceExclusionsUc(
    {
      ...env.deps,
      school: {
        organizerIds: () => [],
        rolesOf: () => [],
        groupInviteUrl: () => undefined,
      },
    },
    StreamModuleDef,
  ).handle({ studentId }, system, REQ);

/** Выпускник потока `STREAM` с выбором «Пока не решил». */
const graduate = (extra = {}) =>
  studentState('advanced', {
    completedAt: T0,
    completionDetails: { nextPreference: 'undecided' },
    ...extra,
  });

beforeEach(() => {
  env = makeEnv();
});

describe('ListTopicChoiceExclusionsUc', () => {
  it('тема потока записи удалена, оснований нет — получатель — пользователь записи', async () => {
    env.seedStreams(streamOf('completed', { topicRemovedAt: T0 }));
    env.seedStudents(graduate());

    expect(expectOk(await ask())).toEqual([
      { community: STUDENT_GROUP_KEY, person: USER },
    ]);
  });

  it('тема жива, запись убрана при пересмотре — пусто: сообщение «тема удалена» было бы неправдой', async () => {
    env.seedStreams(streamOf('completed'));
    env.seedStudents(
      graduate({ alumniReview: { decision: 'removed', at: T0 } }),
    );

    expect(expectOk(await ask())).toEqual([]);
  });

  it('записи нет — пусто, не ошибка', async () => {
    env.seedStudents();

    expect(expectOk(await ask())).toEqual([]);
  });
});
