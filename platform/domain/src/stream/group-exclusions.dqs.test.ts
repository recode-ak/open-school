import { describe, expect, it } from 'bun:test';
import { GroupExclusionsDqs } from './group-exclusions.dqs';
import { StudentAr } from './student/student.ar';
import { STUDENT, stored, USER } from './student/student.fixture';
import type { StudentState } from './student/student.state';
import { STUDENT_GROUP_KEY } from './student-group.const';
import type { GroupBasisFacts, GroupMemberTarget } from './student-group.types';

// Ветки самих оснований (роли, выпускники, удалённые темы) — в
// `group-bases.dqs.test.ts`; здесь — вывод исключения: цель, «основание есть —
// не исключать», «записи нет» и одна цель на «Убрать» человека с двумя
// записями-выпускниками (П-7: событие `alumniRemoved` — на каждую запись, вывод
// и сообщение о нём — одни); вывод по смене выбора, о котором говорит
// сообщение «тема удалена», — только когда тема потока записи удалена (V1
// ревью Ф4).

const STREAM_A = 'a1111111-1111-4111-8111-111111111111';
const STREAM_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_STUDENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const NO_FACTS: GroupBasisFacts = {
  schoolRoles: [],
  removedTopicStreamIds: new Set(),
  admittedByOrganizer: false,
};

const T1 = 1_000;
const T2 = 2_000;

/** Запись-выпускник, убранная организатором при пересмотре в момент `at`. */
const removedOf = (uuid: string, at: number, streamId = STREAM_A) =>
  recordOf('advanced', {
    uuid,
    streamId,
    completedAt: 0,
    alumniReview: { decision: 'removed', at },
  });

const recordOf = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
) => StudentAr.restore(stored(status, { uuid: STUDENT, ...extra }));

describe('GroupExclusionsDqs', () => {
  it('запись выбыла, оснований нет — исключить пользователя записи', () => {
    const left = recordOf('abandoned');

    expect(new GroupExclusionsDqs(left, [left], NO_FACTS).exclusions()).toEqual(
      [{ community: STUDENT_GROUP_KEY, person: USER }],
    );
  });

  it('ушёл из потока A, в потоке B учится — исключать некого', () => {
    const left = recordOf('abandoned', { streamId: STREAM_A });
    const other = recordOf('active', {
      uuid: OTHER_STUDENT,
      streamId: STREAM_B,
    });

    expect(
      new GroupExclusionsDqs(left, [left, other], NO_FACTS).exclusions(),
    ).toEqual([]);
  });

  it('записи нет — исключать некого', () => {
    expect(
      new GroupExclusionsDqs(undefined, [], NO_FACTS).exclusions(),
    ).toEqual([]);
  });

  describe('«Убрать» человека с двумя записями-выпускниками (П-7)', () => {
    const TARGET: GroupMemberTarget[] = [
      { community: STUDENT_GROUP_KEY, person: USER },
    ];

    it('обе убраны одним нажатием — цель только у записи с меньшим id, у второй пусто', () => {
      const first = removedOf(OTHER_STUDENT, T1, STREAM_B);
      const second = removedOf(STUDENT, T1);
      const records = [first, second];

      expect(
        new GroupExclusionsDqs(first, records, NO_FACTS).exclusions(),
      ).toEqual([]);
      expect(
        new GroupExclusionsDqs(second, records, NO_FACTS).exclusions(),
      ).toEqual(TARGET);
    });

    it('убраны в разные дни — цель у последней убранной: её «Убрать» и вывело', () => {
      const earlier = removedOf(STUDENT, T1);
      const later = removedOf(OTHER_STUDENT, T2, STREAM_B);
      const records = [earlier, later];

      expect(
        new GroupExclusionsDqs(earlier, records, NO_FACTS).exclusions(),
      ).toEqual([]);
      expect(
        new GroupExclusionsDqs(later, records, NO_FACTS).exclusions(),
      ).toEqual(TARGET);
    });

    it('убрана одна запись, вторая держит выпуск — исключать некого', () => {
      const removed = removedOf(STUDENT, T1);
      const graduate = recordOf('advanced', {
        uuid: OTHER_STUDENT,
        streamId: STREAM_B,
        completedAt: 0,
      });

      expect(
        new GroupExclusionsDqs(
          removed,
          [removed, graduate],
          NO_FACTS,
        ).exclusions(),
      ).toEqual([]);
    });

    it('ушёл из потока, а прежний выпуск убран раньше — уход выводит: отбор только среди убранных записей', () => {
      const removed = removedOf(OTHER_STUDENT, T1, STREAM_B);
      const left = recordOf('abandoned');

      expect(
        new GroupExclusionsDqs(left, [removed, left], NO_FACTS).exclusions(),
      ).toEqual(TARGET);
    });
  });

  describe('вывод по смене выбора после удаления темы (`afterTopicRemoval`)', () => {
    const TARGET: GroupMemberTarget[] = [
      { community: STUDENT_GROUP_KEY, person: USER },
    ];
    const graduate = (extra: Partial<StudentState> = {}) =>
      recordOf('advanced', { streamId: STREAM_A, completedAt: 0, ...extra });
    const topicRemoved: GroupBasisFacts = {
      ...NO_FACTS,
      removedTopicStreamIds: new Set([STREAM_A]),
    };

    it('тема потока записи удалена, оснований нет — цель', () => {
      const record = graduate();

      expect(
        new GroupExclusionsDqs(
          record,
          [record],
          topicRemoved,
        ).afterTopicRemoval(),
      ).toEqual(TARGET);
    });

    it('тема жива, запись убрана при пересмотре — вывод не от темы: пусто', () => {
      const record = graduate({
        alumniReview: { decision: 'removed', at: T1 },
      });

      expect(
        new GroupExclusionsDqs(record, [record], NO_FACTS).afterTopicRemoval(),
      ).toEqual([]);
      expect(
        new GroupExclusionsDqs(record, [record], NO_FACTS).exclusions(),
      ).toEqual(TARGET);
    });

    it('тема удалена, но основание есть (учится в другом потоке) — пусто', () => {
      const record = graduate();
      const other = recordOf('active', {
        uuid: OTHER_STUDENT,
        streamId: STREAM_B,
      });

      expect(
        new GroupExclusionsDqs(
          record,
          [record, other],
          topicRemoved,
        ).afterTopicRemoval(),
      ).toEqual([]);
    });
  });
});
