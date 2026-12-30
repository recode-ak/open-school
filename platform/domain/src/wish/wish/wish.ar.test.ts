import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import coursePools from './pools/course.json';
import { findCoursePool } from './pools/course-pool';
import { WishAr } from './wish.ar';
import { WishEvents } from './wish.events';
import {
  stored,
  T1,
  COURSE_TARGET as target,
  USER,
  WISH,
} from './wish.fixture';
import type { WishStatus, WishTargetVo } from './wish.state';

const restore = (status: WishStatus) => WishAr.restore(stored(status));

const POOLED = Object.keys(coursePools)[0] as string;

describe('WishAr.createForCourse', () => {
  it('у курса есть пул — pending, outcome questionnaire, анкета: пул и { courseId }', () => {
    const wish = expectOk(
      WishAr.createForCourse(
        { uuid: WISH, userId: USER, courseId: POOLED },
        T1,
      ),
    );
    expect(wish.snapshot()).toEqual({
      ...stored('pending'),
      target: { kind: 'course', courseId: POOLED },
      createdAt: T1,
      updatedAt: T1,
    });
    expect(wish.outcome()).toBe('questionnaire');
    expect(wish.questionnaire()?.pool).toBeDefined();
    expect(wish.questionnaire()?.pool).toBe(findCoursePool(POOLED));
    expect(wish.questionnaire()?.owner).toEqual({ courseId: POOLED });
    expect(wish.pullEvents()).toEqual([]);
  });

  it('у курса нет пула — expressed, outcome instant, анкеты нет', () => {
    const wish = expectOk(
      WishAr.createForCourse(
        { uuid: WISH, userId: USER, courseId: target.courseId },
        T1,
      ),
    );
    expect(wish.snapshot()).toEqual({
      ...stored('expressed'),
      createdAt: T1,
      updatedAt: T1,
    });
    expect(wish.outcome()).toBe('instant');
    expect(wish.questionnaire()).toBeUndefined();
    expect(wish.pullEvents()).toEqual([]);
  });
});

describe('WishAr.createForModule', () => {
  const MODULE = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';

  it('всегда expressed (без анкеты), цель — модуль, событий нет', () => {
    const wish = expectOk(
      WishAr.createForModule(
        { uuid: WISH, userId: USER, moduleId: MODULE },
        T1,
      ),
    );
    expect(wish.snapshot()).toEqual({
      ...stored('expressed'),
      target: { kind: 'module', moduleId: MODULE },
      createdAt: T1,
      updatedAt: T1,
    });
    expect(wish.outcome()).toBe('instant');
    expect(wish.questionnaire()).toBeUndefined();
    expect(wish.pullEvents()).toEqual([]);
  });
});

describe('WishAr.questionnaire / outcome — вопросы из state', () => {
  it('не pending — анкеты нет, outcome instant', () => {
    const confirmed = WishAr.restore({
      ...stored('confirmed'),
      target: { kind: 'course', courseId: POOLED },
    });
    expect(confirmed.questionnaire()).toBeUndefined();
    expect(confirmed.outcome()).toBe('instant');
  });
});

/**
 * Успешный переход: статус `to`, `updatedAt` = `at`, версия +1,
 * накоплены события `events`.
 */
function expectMoved(
  ar: WishAr,
  to: WishStatus,
  events: ReturnType<WishAr['pullEvents']> = [],
): void {
  expect(ar.snapshot()).toEqual({
    ...stored(to),
    updatedAt: T1,
    version: 1,
  });
  expect(ar.pullEvents()).toEqual(events);
}

// Отказ по статусу у перехода Def — одна строка (ловит метод в обход
// `transition`); таблицу `rejects` держат тип и снимок `docs/state` (TST-01).
describe('WishAr.confirm', () => {
  it('pending → confirmed, событие confirmed', () => {
    const ar = restore('pending');
    expectOk(ar.confirm(T1));
    expectMoved(ar, 'confirmed', [
      WishEvents.confirmed.make({ userId: USER, courseId: target.courseId }),
    ]);
  });

  it('module-желание в pending — canConfirm false и WISH_NOT_CONFIRMABLE, без событий', () => {
    const module: WishTargetVo = { kind: 'module', moduleId: target.courseId };
    const pending = { ...stored('pending'), target: module };
    const ar = WishAr.restore(pending);
    expect(ar.canConfirm()).toBe(false);
    expectErr(ar.confirm(T1), 'WISH_NOT_CONFIRMABLE');
    expect(ar.snapshot()).toEqual(pending);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('из expressed — WISH_NOT_CONFIRMABLE, без изменений и событий', () => {
    const ar = restore('expressed');
    expectErr(ar.confirm(T1), 'WISH_NOT_CONFIRMABLE');
    expect(ar.snapshot()).toEqual(stored('expressed'));
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('WishAr.abandon', () => {
  it('pending → abandoned', () => {
    const ar = restore('pending');
    expectOk(ar.abandon(T1));
    expectMoved(ar, 'abandoned');
  });

  it('из expressed — WISH_NOT_ABANDONABLE', () => {
    expectErr(restore('expressed').abandon(T1), 'WISH_NOT_ABANDONABLE');
  });
});

describe('WishAr.cancel', () => {
  it('expressed → cancelled', () => {
    const ar = restore('expressed');
    expectOk(ar.cancel(T1));
    expectMoved(ar, 'cancelled');
  });

  it('из pending — WISH_NOT_CANCELLABLE', () => {
    expectErr(restore('pending').cancel(T1), 'WISH_NOT_CANCELLABLE');
  });
});

describe('WishAr.fulfill', () => {
  it('expressed → fulfilled', () => {
    const ar = restore('expressed');
    expectOk(ar.fulfill(T1));
    expectMoved(ar, 'fulfilled');
  });

  it('из pending — WISH_NOT_FULFILLABLE', () => {
    expectErr(restore('pending').fulfill(T1), 'WISH_NOT_FULFILLABLE');
  });
});

// `invite` — не переход Def: страж `canInvite` самописный, его таблица
// статусов живёт только здесь — успех и отказ по каждому статусу.
describe('WishAr.invite — приглашение на поток', () => {
  const STREAM = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  const OTHER_STREAM = '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9';
  const moduleId = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
  const to = { streamId: STREAM, telegramId: 42 };
  const forModule = (status: WishStatus) =>
    WishAr.restore({ ...stored(status), target: { kind: 'module', moduleId } });

  it.each(['expressed', 'confirmed'] as const)(
    '%s на курс: событие invited с целью-курсом, статус не меняется',
    (status) => {
      const ar = restore(status);
      expectOk(ar.invite(T1, to));
      expect(ar.snapshot()).toEqual({
        ...stored(status),
        invitedStreamIds: [STREAM],
        updatedAt: T1,
        version: 1,
      });
      expect(ar.pullEvents()).toEqual([
        WishEvents.invited.make({
          userId: USER,
          telegramId: 42,
          streamId: STREAM,
          targetKind: 'course',
          courseId: target.courseId,
        }),
      ]);
    },
  );

  it('на модуль: событие invited с целью-модулем', () => {
    const ar = forModule('expressed');
    expectOk(ar.invite(T1, to));
    expect(ar.pullEvents()).toEqual([
      WishEvents.invited.make({
        userId: USER,
        telegramId: 42,
        streamId: STREAM,
        targetKind: 'module',
        moduleId,
      }),
    ]);
  });

  it('приглашение на второй поток дописывает к первому', () => {
    const ar = WishAr.restore(
      stored('expressed', { invitedStreamIds: [OTHER_STREAM] }),
    );
    expectOk(ar.invite(T1, to));
    expect(ar.snapshot().invitedStreamIds).toEqual([OTHER_STREAM, STREAM]);
  });

  it('повторное приглашение на тот же поток — WISH_ALREADY_INVITED, события нет', () => {
    const ar = WishAr.restore(
      stored('expressed', { invitedStreamIds: [STREAM] }),
    );
    expectErr(ar.invite(T1, to), 'WISH_ALREADY_INVITED');
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot().invitedStreamIds).toEqual([STREAM]);
  });

  it.each(['pending', 'cancelled', 'abandoned', 'fulfilled'] as const)(
    'из %s — WISH_NOT_INVITABLE, без событий и изменений',
    (status) => {
      const ar = restore(status);
      expectErr(ar.invite(T1, to), 'WISH_NOT_INVITABLE');
      expect(ar.snapshot()).toEqual(stored(status));
      expect(ar.pullEvents()).toEqual([]);
    },
  );
});

describe('WishAr.isInvitedBy — совпадение цели с набором', () => {
  const moduleId = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
  const forModule = (status: WishStatus) =>
    WishAr.restore({ ...stored(status), target: { kind: 'module', moduleId } });
  const none = { courseIds: [], moduleIds: [] };
  const matched = { courseIds: [target.courseId], moduleIds: [moduleId] };

  it('неприглашаемое (pending) не приглашается, даже если цель совпала', () => {
    expect(restore('pending').isInvitedBy(matched)).toBe(false);
    expect(forModule('pending').isInvitedBy(matched)).toBe(false);
  });

  it('приглашается, если цель среди совпавших; вид цели важен', () => {
    expect(restore('expressed').isInvitedBy(matched)).toBe(true);
    expect(forModule('confirmed').isInvitedBy(matched)).toBe(true);
    expect(restore('expressed').isInvitedBy(none)).toBe(false);
    const swapped = { courseIds: [moduleId], moduleIds: [target.courseId] };
    expect(restore('expressed').isInvitedBy(swapped)).toBe(false);
    expect(forModule('expressed').isInvitedBy(swapped)).toBe(false);
  });
});

describe('WishAr.isFulfilledBy — вид цели', () => {
  const moduleId = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
  const forModule = (status: WishStatus) =>
    WishAr.restore({ ...stored(status), target: { kind: 'module', moduleId } });

  it('вид цели важен: id курса среди модулей не реализует желание на курс', () => {
    const swapped = { courseIds: [moduleId], moduleIds: [target.courseId] };
    expect(restore('expressed').isFulfilledBy(swapped)).toBe(false);
    expect(forModule('expressed').isFulfilledBy(swapped)).toBe(false);
  });
});

describe('WishAr.isCreatedAfter — порядок создания', () => {
  it('созданное одновременно — не «позже» (на равенстве первое остаётся последним)', () => {
    const a = WishAr.restore(stored('expressed', { createdAt: T1 }));
    const b = WishAr.restore(stored('expressed', { createdAt: T1 }));
    expect(a.isCreatedAfter(b)).toBe(false);
  });
});

describe('WishAr.isExpressedAfter — касается ли желания событие момента', () => {
  it.each([
    ['позже момента', T1 - 1, true],
    ['в тот же момент', T1, false],
    ['раньше', T1 + 1, false],
  ] as const)('выражено %s', (_, at, expected) => {
    const wish = WishAr.restore(stored('expressed', { createdAt: T1 }));
    expect(wish.isExpressedAfter(at)).toBe(expected);
  });
});
