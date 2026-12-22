import { describe, expect, it } from 'bun:test';
import type { SchoolRole } from '@o-scl/domain/member/contract';
import { GroupBasesDqs } from './group-bases.dqs';
import { StudentAr } from './student/student.ar';
import { STREAM, stored, T0 } from './student/student.fixture';
import type { StudentState } from './student/student.state';
import type { GroupBasisFacts } from './student-group.types';

// Основания членства в группе студентов школы: факты — записи
// пользователя, роли школы, потоки, тему которых удалил бот, и решение
// организатора о принятой заявке. Порядок оснований фиксирован: studying,
// wants_to_continue, graduate, school_role, organizer_decision.

const OTHER_STREAM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const UUIDS = [
  'a1111111-1111-4111-8111-111111111111',
  'a2222222-2222-4222-8222-222222222222',
  'a3333333-3333-4333-8333-333333333333',
];

type Choice = 'wants_next' | 'wants_repeat' | 'undecided';
type Decision = 'kept' | 'removed';

/**
 * Запись; `choice` — выбор «что дальше» у завершённой, `index` — отдельный
 * uuid, `decision` — решение организатора при пересмотре выпускников.
 */
const record = (
  status: StudentState['status'],
  extra: {
    choice?: Choice;
    streamId?: string;
    index?: number;
    decision?: Decision;
  } = {},
) =>
  StudentAr.restore(
    stored(status, {
      uuid: UUIDS[extra.index ?? 0] as string,
      streamId: extra.streamId ?? STREAM,
      ...(extra.choice === undefined
        ? {}
        : { completionDetails: { nextPreference: extra.choice } }),
      ...(extra.decision === undefined
        ? {}
        : { alumniReview: { decision: extra.decision, at: T0 + 1 } }),
    }),
  );

const facts = (
  schoolRoles: readonly SchoolRole[] = [],
  removed: readonly string[] = [],
  admittedByOrganizer = false,
): GroupBasisFacts => ({
  schoolRoles,
  removedTopicStreamIds: new Set(removed),
  admittedByOrganizer,
});

describe('GroupBasesDqs', () => {
  // Какие статусы и выборы дают `isInProgress`, `wantsToContinue`,
  // `holdsAlumniBasis` — таблицы `StudentAr`; здесь — проводка вопросов в основания.
  it('живая запись — основание studying', () => {
    const dqs = new GroupBasesDqs([record('active')], facts());

    expect(dqs.bases()).toEqual(['studying']);
    expect(dqs.hasBasis()).toBe(true);
  });

  it('заявка в потоке — оснований нет', () => {
    const dqs = new GroupBasesDqs([record('requested')], facts());

    expect(dqs.bases()).toEqual([]);
    expect(dqs.hasBasis()).toBe(false);
  });

  it('выбор «дальше» — wants_to_continue, даже когда тему потока удалили', () => {
    const dqs = new GroupBasesDqs(
      [record('advanced', { choice: 'wants_next' })],
      facts([], [STREAM]),
    );

    expect(dqs.bases()).toEqual(['wants_to_continue']);
    expect(dqs.hasBasis()).toBe(true);
  });

  it('выпускник без выбора — graduate, пока тема потока не удалена', () => {
    const dqs = new GroupBasesDqs(
      [record('advanced', { choice: 'undecided' })],
      facts(),
    );

    expect(dqs.bases()).toEqual(['graduate']);
  });

  it('выпускник без выбора теряет основание, когда бот удалил тему его потока', () => {
    const dqs = new GroupBasesDqs(
      [record('advanced', { choice: 'undecided' })],
      facts([], [STREAM]),
    );

    expect(dqs.bases()).toEqual([]);
    expect(dqs.hasBasis()).toBe(false);
  });

  it('удалена тема другого потока — graduate остаётся', () => {
    const dqs = new GroupBasesDqs(
      [record('advanced', { choice: 'undecided' })],
      facts([], [OTHER_STREAM]),
    );

    expect(dqs.bases()).toEqual(['graduate']);
  });

  it('убранный организатором выпускник — оба основания выпуска (graduate и wants_to_continue) сняты', () => {
    const dqs = new GroupBasesDqs(
      [record('advanced', { choice: 'wants_next', decision: 'removed' })],
      facts(),
    );

    expect(dqs.bases()).toEqual([]);
  });

  it('роли школы — school_role без записей', () => {
    const dqs = new GroupBasesDqs([], facts(['MENTOR', 'ORGANIZER']));

    expect(dqs.bases()).toEqual(['school_role']);
  });

  it('решение организатора — основание само по себе: у ушедшего с потока остаётся', () => {
    const dqs = new GroupBasesDqs([record('abandoned')], facts([], [], true));

    expect(dqs.bases()).toEqual(['organizer_decision']);
  });

  it('все основания вместе — в фиксированном порядке, не зависящем от порядка записей', () => {
    const records = [
      record('advanced', { choice: 'undecided', index: 2 }),
      record('advanced', {
        choice: 'wants_next',
        streamId: OTHER_STREAM,
        index: 1,
      }),
      record('active', { index: 0 }),
    ];

    const dqs = new GroupBasesDqs(records, facts(['MENTOR'], [], true));

    expect(dqs.bases()).toEqual([
      'studying',
      'wants_to_continue',
      'graduate',
      'school_role',
      'organizer_decision',
    ]);
  });
});
