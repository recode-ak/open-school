import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import coursePools from './pools/course.json';
import { findCoursePool } from './pools/course-pool';
import { WishAr } from './wish.ar';
import { WishEvents } from './wish.events';
import {
  stored,
  T0,
  T1,
  COURSE_TARGET as target,
  USER,
  WISH,
} from './wish.fixture';
import type { WishState, WishStatus, WishTargetVo } from './wish.state';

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

const [ROUND, PAST_ROUND, ASKED] = [
  'c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f',
  'd4e5f6a7-b8c9-4d0e-8f1a-2b3c4d5e6f7a',
  'e5f6a7b8-c9d0-4e1f-8a2b-3c4d5e6f7a8b',
];
const DAY = 24 * 60 * 60 * 1000;
const waiting = (extra: Partial<WishState> = {}) =>
  WishAr.restore(stored('pending', extra));

describe('WishAr: круг анкеты в polis', () => {
  const round = { roundId: ROUND, personId: USER, courseId: target.courseId };

  it('создано с кругом — помнит его и ждёт', () => {
    const wish = expectOk(
      WishAr.createForCourse(
        { uuid: WISH, userId: USER, courseId: POOLED, roundId: ROUND },
        T1,
      ),
    );

    expect(wish.awaitedRoundId()).toBe(ROUND);
    expect(wish.awaitsRound({ ...round, courseId: POOLED })).toBe(true);
  });

  it('круг записан — ждёт только его, а не прошлую попытку', () => {
    const wish = waiting({ roundId: ROUND });

    expect(wish.awaitsRound(round)).toBe(true);
    expect(wish.awaitsRound({ ...round, roundId: PAST_ROUND })).toBe(false);
  });

  it.each([
    ['тот же человек и курс', {}, true],
    ['другой человек', { personId: WISH }, false],
    ['другой курс', { courseId: POOLED }, false],
    ['кончился до желания — прошлая попытка', { closedAt: T0 - 1 }, false],
    ['кончился после желания', { closedAt: T1 }, true],
  ])('круг не записан, %s', (_, over, expected) => {
    expect(waiting().awaitsRound({ ...round, ...over })).toBe(expected);
  });

  it('не ждущее анкету не ждёт и круга', () => {
    const wish = WishAr.restore(stored('confirmed', { roundId: ROUND }));

    expect(wish.awaitsRound(round)).toBe(false);
    expect(wish.awaitedRoundId()).toBeUndefined();
  });

  it('анкету закончили — подтверждено, событие одно, круг вписан', () => {
    const wish = waiting();
    expectOk(wish.settle({ roundId: ROUND, end: 'finished' }, T1));

    expect(wish.snapshot()).toMatchObject({
      ...{ status: 'confirmed', roundId: ROUND },
    });
    expect(wish.pullEvents().map(({ name }) => name)).toEqual([
      WishEvents.confirmed.name,
    ]);
  });

  it('анкету прервали — брошено, событий нет', () => {
    const wish = waiting({ roundId: ROUND });
    expectOk(wish.settle({ roundId: ROUND, end: 'abandoned' }, T1));

    expect(wish.snapshot().status).toBe('abandoned');
    expect(wish.pullEvents()).toEqual([]);
  });
});

describe('WishAr.remind — анкета молчит', () => {
  const remind = (wish: WishAr, at: number, idleSince = T0) => {
    expectOk(wish.remind(at, { askedId: ASKED, idleSince }));
    return wish.pullEvents().map(({ payload }) => payload);
  };
  const REMINDED = {
    ...{ userId: USER, courseId: target.courseId, questionnaireId: ASKED },
  };

  it('сутки и неделя — по разу; до суток и между ними — тишина', () => {
    const wish = waiting();

    expect(remind(wish, T0 + DAY - 1)).toEqual([]);
    expect(remind(wish, T0 + DAY)).toEqual([REMINDED]);
    expect(remind(wish, T0 + 2 * DAY)).toEqual([]);
    expect(remind(wish, T0 + 7 * DAY)).toEqual([REMINDED]);
    expect(remind(wish, T0 + 30 * DAY)).toEqual([]);
  });

  it('суточное пропущено — через неделю одно, а не два', () => {
    const wish = waiting();

    expect(remind(wish, T0 + 8 * DAY)).toEqual([REMINDED]);
    expect(remind(wish, T0 + 8 * DAY + 1)).toEqual([]);
  });

  it('ответил после напоминания — новое молчание считают заново', () => {
    const wish = waiting({ remindedAt: T0 + DAY });
    const answeredAt = T0 + 2 * DAY;

    expect(wish.needsReminder(answeredAt + DAY - 1, answeredAt)).toBe(false);
    expect(remind(wish, answeredAt + DAY, answeredAt)).toEqual([REMINDED]);
  });

  it('анкету не ждут — не напоминают', () => {
    const wish = WishAr.restore(stored('confirmed'));

    expect(remind(wish, T0 + DAY)).toEqual([]);
  });
});
