import { describe, expect, it } from 'bun:test';
import { WishAr } from './wish/wish.ar';
import {
  stored,
  T0,
  T1,
  COURSE_TARGET as target,
  USER,
} from './wish/wish.fixture';
import type { WishState, WishStatus, WishTargetVo } from './wish/wish.state';
import { WishSelectionDqs } from './wish-selection.dqs';

describe('WishSelectionDqs.current — активное желание пользователя на цель', () => {
  const OTHER_USER = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  const OTHER_TARGET: WishTargetVo = {
    kind: 'course',
    courseId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  };
  const wish = (status: WishStatus, over: Partial<WishState> = {}): WishAr =>
    WishAr.restore({ ...stored(status), uuid: crypto.randomUUID(), ...over });
  const current = (wishes: WishAr[]) =>
    new WishSelectionDqs(wishes).current(USER, target);

  it('находит активное, даже если оно не первое (завершённые раньше)', () => {
    const active = wish('pending');
    expect(
      current([
        wish('abandoned'),
        wish('cancelled'),
        active,
        wish('fulfilled'),
      ]),
    ).toBe(active);
  });

  // `current` не доверяет выборке вызывающего: фильтрует сам.
  it.each([
    [
      'только завершённые',
      () => [wish('abandoned'), wish('cancelled'), wish('fulfilled')],
    ],
    [
      'чужой пользователь и чужая цель',
      () => [
        wish('pending', { userId: OTHER_USER }),
        wish('pending', { target: OTHER_TARGET }),
      ],
    ],
  ])('%s — нет текущего', (_, list) => {
    expect(current(list())).toBeUndefined();
  });

  it('желание-модуль с тем же uuid, что у курса-цели, не считается', () => {
    const module = wish('pending', {
      target: { kind: 'module', moduleId: target.courseId },
    });
    expect(current([module])).toBeUndefined();
  });
});

// Выбор «текущего» — решение домена, а не хранилища: среди активных —
// последнее созданное, иначе последнее созданное из всех.
describe('WishSelectionDqs.latest — последнее желание, активные в приоритете', () => {
  const wish = (status: WishStatus, createdAt: number): WishAr =>
    WishAr.restore({ ...stored(status), uuid: crypto.randomUUID(), createdAt });
  const latest = (wishes: WishAr[]) => new WishSelectionDqs(wishes).latest();

  it('нет желаний — нет текущего', () => {
    expect(latest([])).toBeUndefined();
  });

  it('активных нет — последнее созданное из всех', () => {
    const older = wish('cancelled', T0);
    const newer = wish('abandoned', T1);
    expect(latest([newer, older])).toBe(newer);
  });

  it('активное предпочитается более позднему неактивному', () => {
    const active = wish('confirmed', T0);
    const cancelled = wish('cancelled', T1);
    expect(latest([cancelled, active])).toBe(active);
  });

  it('несколько активных — последнее созданное', () => {
    const first = wish('expressed', T0);
    const middle = wish('pending', T1);
    const last = wish('confirmed', T1 + 1);
    expect(latest([middle, last, first])).toBe(last);
  });
});

describe('WishSelectionDqs.courseIds — курсы желаний человека на курс', () => {
  const OTHER_USER = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  const SECOND = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
  const wish = (status: WishStatus, over: Partial<WishState> = {}): WishAr =>
    WishAr.restore({ ...stored(status), uuid: crypto.randomUUID(), ...over });
  const second = { target: { kind: 'course' as const, courseId: SECOND } };

  it('любой статус, без повторов, в порядке желаний', () => {
    const dqs = new WishSelectionDqs([
      wish('confirmed'),
      wish('cancelled', second),
      wish('fulfilled'),
      wish('abandoned', second),
    ]);
    expect(dqs.courseIds(USER)).toEqual([target.courseId, SECOND]);
  });

  it('желание на модуль и желание другого человека — не кандидаты', () => {
    const dqs = new WishSelectionDqs([
      wish('confirmed', {
        target: {
          kind: 'module',
          moduleId: '6c7d8e9f-0a1b-4c2d-9e4f-5a6b7c8d9e0f',
        },
      }),
      wish('confirmed', { userId: OTHER_USER, ...second }),
    ]);
    expect(dqs.courseIds(USER)).toEqual([]);
  });
});

describe('WishSelectionDqs.awaiting — чьё желание ждёт анкету', () => {
  const ROUND = 'c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f';
  const round = { roundId: ROUND, personId: USER, courseId: target.courseId };
  const wish = (status: WishStatus, over: Partial<WishState> = {}): WishAr =>
    WishAr.restore({ ...stored(status), uuid: crypto.randomUUID(), ...over });

  it('среди желаний на тот же курс — ждущее', () => {
    const waiting = wish('pending', { roundId: ROUND });
    const all = [wish('cancelled', { roundId: ROUND }), waiting];

    expect(new WishSelectionDqs(all).awaiting(round)).toBe(waiting);
  });

  it('ждущих нет — некому', () => {
    const all = [wish('confirmed', { roundId: ROUND })];

    expect(new WishSelectionDqs(all).awaiting(round)).toBeUndefined();
  });
});
