import { describe, expect, it } from 'bun:test';
import type { SchoolRole } from '@o-scl/domain/member/contract';
import { StreamAr } from './stream/stream.ar';
import { STREAM, stored as streamStored } from './stream/stream.fixture';
import { StreamTopicLeaversDqs } from './stream-topic-leavers.dqs';
import type { TopicLeaverCandidate } from './stream-topic-leavers.types';
import { StudentAr } from './student/student.ar';
import {
  issued,
  OTHER_USER,
  STEP_1,
  stored as studentStored,
  T0,
  USER,
} from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { STUDENT_GROUP_KEY } from './student-group.const';

// Выпускники потока, у которых после удаления темы не останется основания.
// Основания — `GroupBasesDqs` (ветки — его тест); здесь —
// только то, что добавляет этот DQS: набор «тема удалена» = факты кандидата ∪
// {поток}, «теряет из-за этой темы» (без неё основание есть), отказ без
// удалённой темы и исходы предупреждения. Кандидатов
// собирает прикладной слой — выпускников этого потока.

const OTHER_STREAM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const UUIDS = [
  'a1111111-1111-4111-8111-111111111111',
  'a2222222-2222-4222-8222-222222222222',
  'a3333333-3333-4333-8333-333333333333',
];
const T1 = Date.UTC(2026, 5, 2);
const HANDLE = '-1001234567890:42';

type Choice = 'wants_next' | 'wants_repeat' | 'undecided';

/** Поток: тема жива, удалена или потока без темы. */
const stream = (topic: 'live' | 'removed' | 'none') =>
  StreamAr.restore(
    streamStored(
      'completed',
      topic === 'live'
        ? { topic: { handle: HANDLE, removeAt: T1 } }
        : topic === 'removed'
          ? { topicRemovedAt: T1 }
          : {},
    ),
  );

/** Запись студента: выпускник потока `streamId` с выбором `choice` или другой статус. */
const record = (
  status: StudentState['status'],
  extra: { choice?: Choice; streamId?: string; index?: number } = {},
) =>
  StudentAr.restore(
    studentStored(status, {
      uuid: UUIDS[extra.index ?? 0] as string,
      streamId: extra.streamId ?? STREAM,
      ...(extra.choice === undefined
        ? {}
        : { completionDetails: { nextPreference: extra.choice } }),
    }),
  );

/** Кандидат: человек, его записи и факты (роли, чьи темы уже удалены). */
const candidate = (
  userId: string,
  records: readonly StudentAr[],
  facts: {
    roles?: readonly SchoolRole[];
    removed?: readonly string[];
    admittedByOrganizer?: boolean;
  } = {},
): TopicLeaverCandidate => ({
  userId,
  records,
  facts: {
    schoolRoles: facts.roles ?? [],
    removedTopicStreamIds: new Set(facts.removed ?? []),
    admittedByOrganizer: facts.admittedByOrganizer ?? false,
  },
});

/** Выпускник без выбора «что дальше»: остаётся только основание `graduate`. */
const graduate = (extra: { streamId?: string; index?: number } = {}) =>
  record('advanced', { choice: 'undecided', ...extra });

/** Выпускник, который после выпуска пришёл в другой поток и ушёл: уже выведен. */
const alreadyOut = () => [
  graduate(),
  StudentAr.restore(
    studentStored('abandoned', {
      uuid: UUIDS[1] as string,
      streamId: OTHER_STREAM,
      steps: [issued(STEP_1, T0 + 1)],
      stays: [{ from: T0 + 1, came: 'self', gone: { at: T0 + 2, by: 'self' } }],
    }),
  ),
];

describe('StreamTopicLeaversDqs.toExclude — кого исключить после удаления темы', () => {
  it('потока нет — исключать некого', () => {
    const dqs = new StreamTopicLeaversDqs(undefined, [
      candidate(USER, [graduate()]),
    ]);

    expect(dqs.toExclude()).toEqual([]);
  });

  it('тема ещё жива — пусто: устаревшее событие не исключает', () => {
    const dqs = new StreamTopicLeaversDqs(stream('live'), [
      candidate(USER, [graduate()]),
    ]);

    expect(dqs.toExclude()).toEqual([]);
  });

  it('тема удалена, кроме неё оснований нет — исключается: цель — человек в группе студентов', () => {
    const dqs = new StreamTopicLeaversDqs(stream('removed'), [
      candidate(USER, [graduate()]),
    ]);

    expect(dqs.toExclude()).toEqual([
      { community: STUDENT_GROUP_KEY, person: USER },
    ]);
  });

  it('выпускник и другого потока с живой темой — основание graduate остаётся', () => {
    const dqs = new StreamTopicLeaversDqs(stream('removed'), [
      candidate(USER, [
        graduate(),
        graduate({ streamId: OTHER_STREAM, index: 1 }),
      ]),
    ]);

    expect(dqs.toExclude()).toEqual([]);
  });

  it('тема другого потока удалена раньше: набор фактов дополняется этим потоком — оснований не остаётся', () => {
    const dqs = new StreamTopicLeaversDqs(stream('removed'), [
      candidate(
        USER,
        [graduate(), graduate({ streamId: OTHER_STREAM, index: 1 })],
        { removed: [OTHER_STREAM] },
      ),
    ]);

    expect(dqs.toExclude()).toEqual([
      { community: STUDENT_GROUP_KEY, person: USER },
    ]);
  });

  it('основания не было и до удаления темы — не исключается второй раз; кто теряет его сейчас — исключается', () => {
    const dqs = new StreamTopicLeaversDqs(stream('removed'), [
      candidate(USER, alreadyOut(), { removed: [STREAM] }),
      candidate(OTHER_USER, [graduate()], { removed: [STREAM] }),
    ]);

    expect(dqs.toExclude()).toEqual([
      { community: STUDENT_GROUP_KEY, person: OTHER_USER },
    ]);
  });
});

describe('StreamTopicLeaversDqs.toWarn — кому написать до удаления темы', () => {
  it('потока нет — писать некому, даже когда у кандидата нет основания', () => {
    const dqs = new StreamTopicLeaversDqs(undefined, [
      candidate(USER, [graduate()], { removed: [STREAM] }),
    ]);

    expect(dqs.toWarn()).toEqual([]);
  });

  it('потока без темы тоже: выпускник теряет основание и без неё — ссылка на «Что дальше?»', () => {
    const dqs = new StreamTopicLeaversDqs(stream('none'), [
      candidate(USER, [graduate()]),
    ]);

    expect(dqs.toWarn()).toEqual([USER]);
  });

  it('выбравший «дальше» не получает ничего, остальные — в порядке кандидатов', () => {
    const dqs = new StreamTopicLeaversDqs(stream('live'), [
      candidate(USER, [graduate()]),
      candidate(OTHER_USER, [record('advanced', { choice: 'wants_repeat' })]),
      candidate('c0c0c0c0-c0c0-40c0-80c0-c0c0c0c0c0c0', [graduate()]),
    ]);

    expect(dqs.toWarn()).toEqual([
      USER,
      'c0c0c0c0-c0c0-40c0-80c0-c0c0c0c0c0c0',
    ]);
  });

  it('основания уже нет — предупреждать не о чем', () => {
    const dqs = new StreamTopicLeaversDqs(stream('live'), [
      candidate(USER, alreadyOut()),
    ]);

    expect(dqs.toWarn()).toEqual([]);
  });
});
