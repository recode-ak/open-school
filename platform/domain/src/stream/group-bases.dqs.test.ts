import { describe, expect, it } from 'bun:test';
import type { SchoolRole } from '@o-scl/domain/member/contract';
import { expectOk } from 'dmg-core/testing';
import { GroupBasesDqs } from './group-bases.dqs';
import { StreamAr } from './stream/stream.ar';
import { MENTOR, stored as streamStored } from './stream/stream.fixture';
import { StreamLaunchDcs } from './stream-launch.dcs';
import { StudentAr } from './student/student.ar';
import {
  DAY,
  issued,
  STEP_1,
  STREAM,
  stored,
  T0,
} from './student/student.fixture';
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

// «Записался дальше и ушёл»: пришёл — начало последнего периода участия,
// выпуск — первая постановка исхода. Выпуск — `GRADUATED`, тема жива.
describe('GroupBasesDqs — ушёл из потока, куда пришёл после выпуска', () => {
  const GRADUATED = T0 + 10 * DAY;
  const BEFORE = GRADUATED - DAY;
  const AFTER = GRADUATED + DAY;
  const LEFT = GRADUATED + 5 * DAY;
  type Stays = NonNullable<StudentState['stays']>;

  const graduate = (extra: Partial<StudentState> = {}) =>
    StudentAr.restore(
      stored('advanced', {
        uuid: UUIDS[0] as string,
        completedAt: GRADUATED,
        completionDetails: { nextPreference: 'undecided' },
        ...extra,
      }),
    );

  const stay = (from: number, goneAt?: number): Stays[number] => ({
    from,
    came: 'self',
    ...(goneAt === undefined ? {} : { gone: { at: goneAt, by: 'self' } }),
  });

  /**
   * Запись в другом потоке с периодами участия; шаг выдан в первом из них —
   * поток при ней шёл. Занятий нет: ушедший по сроку, ни разу не
   * занимавшийся, — такой же.
   */
  const next = (status: StudentState['status'], ...stays: Stays) =>
    StudentAr.restore(
      stored(status, {
        uuid: UUIDS[1] as string,
        streamId: OTHER_STREAM,
        steps: [issued(STEP_1, stays[0]?.from ?? AFTER)],
        stays,
      }),
    );

  const basesOf = (...records: StudentAr[]) =>
    new GroupBasesDqs(records, facts()).bases();

  it.each(['undecided', 'wants_next', 'wants_repeat'] as const)(
    'прошлый выпуск с выбором %s больше не держит',
    (nextPreference) => {
      expect(
        basesOf(
          graduate({ completionDetails: { nextPreference } }),
          next('abandoned', stay(AFTER, LEFT)),
        ),
      ).toEqual([]);
    },
  );

  it('ушёл раньше выпуска — выпуск держит', () => {
    expect(basesOf(graduate(), next('abandoned', stay(T0, BEFORE)))).toEqual([
      'graduate',
    ]);
  });

  it('пришёл до выпуска, ушёл после: после выпуска никуда не записывался — выпуск держит', () => {
    expect(basesOf(graduate(), next('abandoned', stay(BEFORE, LEFT)))).toEqual([
      'graduate',
    ]);
  });

  it('ушёл до выпуска, после него вернулся в тот же поток и снова ушёл — не держит: в счёт последний период', () => {
    expect(
      basesOf(
        graduate(),
        next('abandoned', stay(T0, BEFORE), stay(AFTER, LEFT)),
      ),
    ).toEqual([]);
  });

  /** Зачисленный в набор другого потока после выпуска. */
  const enrolled = () =>
    StudentAr.restore(
      stored('enrolled', {
        uuid: UUIDS[1] as string,
        streamId: OTHER_STREAM,
        stays: [stay(AFTER)],
      }),
    );

  const launch = (student: StudentAr, at: number) =>
    expectOk(
      new StreamLaunchDcs(StreamAr.restore(streamStored('enrollment')), [
        student,
      ]).launch(MENTOR, at),
    );

  it('отменил запись до старта потока — это не уход: выпуск держит и до запуска, и после него', () => {
    const cancelled = enrolled();
    expectOk(cancelled.drop(AFTER + DAY));
    expect(basesOf(graduate(), cancelled)).toEqual(['graduate']);

    // Запуск выдаёт первый шаг и ушедшему без шагов
    launch(cancelled, AFTER + 2 * DAY);
    expect(cancelled.hasNoSteps()).toBe(false);
    expect(basesOf(graduate(), cancelled)).toEqual(['graduate']);
  });

  it('ушёл после запуска, ни разу не позанимавшись, — не держит', () => {
    const student = enrolled();
    launch(student, AFTER + DAY);
    expectOk(student.drop(AFTER + 2 * DAY));

    expect(basesOf(graduate(), student)).toEqual([]);
  });

  // День ухода прежней записи — последняя перемена: у отменённой это сама
  // выдача шага при запуске.
  it.each([
    ['отменил, потом поток запустили', LEFT, ['graduate']],
    ['ушёл с учёбы позже выдачи шага', LEFT + 1, []],
  ] as const)('прежняя запись без периодов: %s', (_, updatedAt, expected) => {
    const old = StudentAr.restore(
      stored('abandoned', {
        uuid: UUIDS[1] as string,
        streamId: OTHER_STREAM,
        enrolledAt: AFTER,
        steps: [issued(STEP_1, LEFT)],
        updatedAt,
      }),
    );

    expect(basesOf(graduate(), old)).toEqual([...expected]);
  });

  it('вернулся и учится — держат и учёба, и выпуск', () => {
    expect(
      basesOf(graduate(), next('active', stay(AFTER, LEFT), stay(LEFT + DAY))),
    ).toEqual(['studying', 'graduate']);
  });

  it('заявку отклонили — в потоке он не был: выпуск держит', () => {
    expect(basesOf(graduate(), next('declined'))).toEqual(['graduate']);
  });

  it('исход сменили после ухода — выпуском остаётся первая постановка: не держит', () => {
    expect(
      basesOf(
        graduate({ firstOutcomeAt: GRADUATED, completedAt: LEFT + DAY }),
        next('abandoned', stay(AFTER, LEFT)),
      ),
    ).toEqual([]);
  });

  it('после ухода закончил ещё один поток — держит новый выпуск, прежний выбор «дальше» — нет', () => {
    const later = StudentAr.restore(
      stored('advanced', {
        uuid: UUIDS[2] as string,
        streamId: OTHER_STREAM,
        completedAt: LEFT + 9 * DAY,
      }),
    );

    expect(
      basesOf(
        graduate({ completionDetails: { nextPreference: 'wants_next' } }),
        next('abandoned', stay(AFTER, LEFT)),
        later,
      ),
    ).toEqual(['graduate']);
  });

  it('роль школы и решение организатора держат, как прежде', () => {
    const dqs = new GroupBasesDqs(
      [graduate(), next('abandoned', stay(AFTER, LEFT))],
      facts(['MENTOR'], [], true),
    );

    expect(dqs.bases()).toEqual(['school_role', 'organizer_decision']);
  });
});
