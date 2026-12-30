import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { CourseRoundDqs } from './course-round.dqs';
import type { CourseRoundView } from './course-round.types';

// Круг из polis глазами желания: наш ли он, чем кончился и чья это анкета.

const [ROUND, PERSON, COURSE] = [testUuid(1), testUuid(2), testUuid(3)];
const AT = Date.UTC(2026, 11, 1, 10);

const dqs = (over: Partial<CourseRoundView> = {}) =>
  new CourseRoundDqs({
    ...{ roundId: ROUND, app: 'open-school' },
    occasion: { kind: 'course-wish', key: COURSE, label: 'Анкета курса' },
    ...{ closed: { by: 'all', at: AT }, answers: [{ personId: PERSON }] },
    ...over,
  });

describe('CourseRoundDqs', () => {
  it.each([
    ['all', 'finished'],
    ['app', 'abandoned'],
  ] as const)('закрыт, by: %s — анкета %s', (by, end) => {
    expect(dqs({ closed: { by, at: AT } }).outcome()).toEqual({
      ...{ roundId: ROUND, personId: PERSON, courseId: COURSE },
      ...{ closedAt: AT, end },
    });
  });

  it.each<[string, Partial<CourseRoundView>]>([
    ['круг открыт', { closed: undefined, answers: undefined }],
    ['вышел срок', { closed: { by: 'expired', at: AT } }],
    ['круг другого приложения', { app: 'hub' }],
    [
      'повод другой',
      { occasion: { kind: 'study-ended', key: COURSE, label: 'Учёба' } },
    ],
  ])('%s — исхода для желания нет', (_, over) => {
    expect(dqs(over).outcome()).toBeUndefined();
  });

  it('открытый круг: чья анкета, говорит тот, кто спросил', () => {
    const open = dqs({ closed: undefined, answers: undefined });

    expect(open.isCourseWish()).toBe(true);
    expect(open.refOf(PERSON)).toEqual({
      ...{ roundId: ROUND, personId: PERSON, courseId: COURSE },
      closedAt: undefined,
    });
  });
});
