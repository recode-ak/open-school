import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { TaskAr } from './task/task.ar';
import type { TaskRefs } from './task/task.state';
import { TaskSyncDcs } from './task-sync.dcs';
import type { TaskSyncItem, TaskSyncRequest } from './task-sync.types';

// Сверка задач вида с тем, что сейчас ждёт у владельца: что открыть, что
// обновить, что закрыть. Вход — открытые задачи вида у всех исполнителей
// (выборка UC) и поводы со своими исполнителями; открытие задачи — через
// `TaskOpeningDcs` (Р-1).

const KIND = 'stream.groupJoinRequest';
const OTHER_KIND = 'stream.groupOutsider';
const A = testUuid(1);
const B = testUuid(2);
const C = testUuid(3);
const T_OLD = Date.UTC(2026, 11, 1, 9);
const T_MID = Date.UTC(2026, 11, 5, 9);
const T0 = Date.UTC(2026, 11, 8, 9);
const T1 = Date.UTC(2026, 11, 9, 9);

const refsOf = (key: string): TaskRefs => ({
  participantId: key,
  userId: `user-${key}`,
});
type Item = Omit<TaskSyncItem, 'executorIds'>;
const item = (key: string, since?: number): Item => ({
  key,
  refs: refsOf(key),
  since,
});
/** Одни исполнители у всех поводов — как у организаторов. */
const request = (
  executorIds: string[],
  items: Item[],
  kind = KIND,
): TaskSyncRequest => ({
  kind,
  items: items.map((i) => ({ ...i, executorIds })),
});
/** Свои исполнители у каждого повода — как у анкет. */
const perItem = (
  items: [key: string, executorIds: string[]][],
): TaskSyncRequest => ({
  kind: KIND,
  items: items.map(([key, executorIds]) => ({ ...item(key), executorIds })),
});

/** Фабрика id новых задач: по порядку вызова. */
function ids() {
  let n = 100;
  return () => testUuid(++n);
}

const open = (executorId: string, key: string, kind = KIND, at = T0) =>
  expectOk(
    TaskAr.create(
      {
        uuid: crypto.randomUUID(),
        kind,
        key,
        refs: refsOf(key),
        executorId,
        announce: false,
      },
      at,
    ),
  );

const sync = (tasks: TaskAr[], req: TaskSyncRequest) =>
  expectOk(new TaskSyncDcs(tasks).apply(req, ids(), T1));

describe('TaskSyncDcs', () => {
  it('открытых нет: два повода × два исполнителя — четыре новые, createdAt — since повода', () => {
    const res = sync(
      [],
      request([A, B], [item('p1', T_OLD), item('p2', T_MID)]),
    );

    expect(res.closed).toEqual([]);
    expect(res.refreshed).toEqual([]);
    expect(
      res.opened
        .map((t) => [t.executorId, t.key, t.snapshot().createdAt])
        .sort(),
    ).toEqual(
      [
        [A, 'p1', T_OLD],
        [B, 'p1', T_OLD],
        [A, 'p2', T_MID],
        [B, 'p2', T_MID],
      ].sort(),
    );
  });

  it('ключа задачи нет среди поводов — закрыта cancelled в at, остальные не тронуты', () => {
    const gone = open(A, 'p1');
    const stays = open(A, 'p2');

    const res = sync([gone, stays], request([A], [item('p2')]));

    expect(res.closed).toEqual([gone]);
    expect(gone.snapshot()).toMatchObject({
      status: 'closed',
      outcome: 'cancelled',
      closedAt: T1,
    });
    expect(stays.snapshot().status).toBe('open');
    expect(res.opened).toEqual([]);
    expect(res.refreshed).toEqual([]);
  });

  it('состав исполнителей: ушедшему закрыто, пришедшему открыто всё ждущее, оставшемуся не тронуто', () => {
    const left = open(A, 'p1');
    const stayed = open(B, 'p1');

    const res = sync(
      [left, stayed],
      request([B, C], [item('p1', T_OLD), item('p2', T_MID)]),
    );

    expect(res.closed).toEqual([left]);
    expect(left.snapshot().outcome).toBe('cancelled');
    expect(
      res.opened
        .map((t) => [t.executorId, t.key, t.snapshot().createdAt])
        .sort(),
    ).toEqual(
      [
        [B, 'p2', T_MID],
        [C, 'p1', T_OLD],
        [C, 'p2', T_MID],
      ].sort(),
    );
    expect(res.refreshed).toEqual([]);
    expect(stayed.snapshot()).toMatchObject({ status: 'open', version: 0 });
  });

  it('всё сходится — все три списка пусты', () => {
    const tasks = [open(A, 'p1'), open(A, 'p2'), open(B, 'p1'), open(B, 'p2')];

    const res = sync(tasks, request([A, B], [item('p1'), item('p2')]));

    expect(res).toEqual({ opened: [], refreshed: [], closed: [] });
  });

  it('другие refs у ждущего повода — задача в refreshed, момент открытия прежний', () => {
    const task = open(A, 'p1');

    const res = sync(
      [task],
      request(
        [A],
        [{ key: 'p1', refs: { participantId: 'p1', userId: 'new' } }],
      ),
    );

    expect(res.refreshed).toEqual([task]);
    expect(task.snapshot()).toMatchObject({
      refs: { participantId: 'p1', userId: 'new' },
      createdAt: T0,
    });
    expect(res.opened).toEqual([]);
    expect(res.closed).toEqual([]);
  });

  it('срок задачи: недостающему исполнителю — новая задача со сроком, открытой — срок обновлён', () => {
    const task = open(A, 'p1');
    const expiresAt = T1 + 7 * 24 * 60 * 60 * 1000;

    const res = sync([task], {
      kind: KIND,
      items: [{ ...item('p1'), executorIds: [A, B], expiresAt }],
    });

    expect(res.refreshed).toEqual([task]);
    expect(task.snapshot().expiresAt).toBe(expiresAt);
    expect(
      res.opened.map((t) => [t.executorId, t.snapshot().expiresAt]),
    ).toEqual([[B, expiresAt]]);
  });

  it('срок задачи наступил, повода нет среди ждущих — сверка её не закрывает (закроет задание сводки «истекло»)', () => {
    const expired = expectOk(
      TaskAr.create(
        {
          uuid: crypto.randomUUID(),
          kind: KIND,
          key: 'p1',
          refs: refsOf('p1'),
          executorId: A,
          announce: false,
          expiresAt: T1,
        },
        T0,
      ),
    );
    const gone = open(A, 'p2');

    const res = sync([expired, gone], request([A], []));

    expect(res.closed).toEqual([gone]);
    expect(expired.snapshot().status).toBe('open');
  });

  it('дубль у исполнителя по ключу — давняя осталась, другая закрыта', () => {
    const newer = open(A, 'p1', KIND, T1);
    const older = open(A, 'p1', KIND, T0);

    const res = sync([newer, older], request([A], [item('p1')]));

    expect(res.closed).toEqual([newer]);
    expect(newer.snapshot().outcome).toBe('cancelled');
    expect(older.snapshot().status).toBe('open');
    expect(res.opened).toEqual([]);
  });

  describe('исполнители у каждого повода', () => {
    it('задача одного исполнителя не закрывает задачу другого', () => {
      const a = open(A, 'q1');
      const b = open(B, 'q2');

      const res = sync(
        [a, b],
        perItem([
          ['q1', [A]],
          ['q2', [B]],
        ]),
      );

      expect(res).toEqual({ opened: [], refreshed: [], closed: [] });
    });

    it('исполнителя нет у её повода, хотя он есть у другого, — закрыта, исполнителю повода открыта', () => {
      const mine = open(A, 'q1');
      const stranger = open(A, 'q2');

      const res = sync(
        [mine, stranger],
        perItem([
          ['q1', [A]],
          ['q2', [B]],
        ]),
      );

      expect(res.closed).toEqual([stranger]);
      expect(stranger.snapshot().outcome).toBe('cancelled');
      expect(mine.snapshot().status).toBe('open');
      expect(res.opened.map((t) => [t.executorId, t.key])).toEqual([[B, 'q2']]);
    });

    it('у повода нет исполнителей — закрыты задачи только этого повода', () => {
      const emptied = open(A, 'q1');
      const stays = open(A, 'q2');

      const res = sync(
        [emptied, stays],
        perItem([
          ['q1', []],
          ['q2', [A]],
        ]),
      );

      expect(res.closed).toEqual([emptied]);
      expect(stays.snapshot().status).toBe('open');
      expect(res.opened).toEqual([]);
    });
  });

  describe('края', () => {
    it('поводов нет — закрыты все задачи вида', () => {
      const tasks = [open(A, 'p1'), open(B, 'p2')];

      const res = sync(tasks, request([A, B], []));

      expect(res.closed).toEqual(tasks);
      expect(res.opened).toEqual([]);
    });

    it('исполнителей нет — закрыты все задачи вида', () => {
      const tasks = [open(A, 'p1'), open(B, 'p1')];

      const res = sync(tasks, request([], [item('p1')]));

      expect(res.closed).toEqual(tasks);
      expect(res.opened).toEqual([]);
    });

    it('ключ повторён среди поводов — одна задача на исполнителя, берётся первый', () => {
      const res = sync(
        [],
        request([A], [item('p1', T_OLD), item('p1', T_MID)]),
      );

      expect(res.opened.map((t) => t.snapshot().createdAt)).toEqual([T_OLD]);
    });

    it('задача другого вида во входе — не тронута', () => {
      const foreign = open(A, 'x1', OTHER_KIND);

      const res = sync([foreign], request([A], [item('p1')]));

      expect(res.closed).toEqual([]);
      expect(foreign.snapshot().status).toBe('open');
      expect(res.opened).toHaveLength(1);
    });
  });
});

describe('TaskSyncDcs — тихо', () => {
  it('недостающая задача и недостающий исполнитель у известного повода открыты без событий', () => {
    const res = sync(
      [open(A, 'p1')],
      request([A, B], [item('p1'), item('p2')]),
    );

    expect(res.opened.map((t) => [t.executorId, t.key]).sort()).toEqual(
      [
        [A, 'p2'],
        [B, 'p1'],
        [B, 'p2'],
      ].sort(),
    );
    expect(res.opened.flatMap((t) => t.pullEvents())).toEqual([]);
  });
});
