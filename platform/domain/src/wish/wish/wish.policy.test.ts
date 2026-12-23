import { describe, expect, it } from 'bun:test';
import { allowed } from 'dmg-core';
import { WishAr } from './wish.ar';
import {
  type RequestQuestionnaireCtx,
  type WishCtx,
  WishPolicy,
} from './wish.policy';

type User = { readonly uuid: string };
type Category = NonNullable<RequestQuestionnaireCtx['request']>['category'];

const OWNER = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';
const OTHER = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const user = (uuid: string): User => ({ uuid });

const ctx: WishCtx = {
  wish: WishAr.restore({
    uuid: '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f10',
    userId: OWNER,
    target: {
      kind: 'course',
      courseId: '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
    },
    status: 'expressed',
    createdAt: 0,
    updatedAt: 0,
    version: 0,
  }),
};

const canCancel = WishPolicy.rules.canCancel;

describe('WishPolicy.canCancel', () => {
  it('владелец желания — allowed', () => {
    expect(canCancel.evaluate(user(OWNER), ctx)).toEqual(allowed);
  });

  it('чужой пользователь — denied правилом isAuthor', () => {
    expect(canCancel.evaluate(user(OTHER), ctx)).toMatchObject({
      allowed: false,
      rule: 'isAuthor',
    });
  });
});

describe('WishPolicy.canReadRequestQuestionnaire — ментор потока, пока заявка ждёт', () => {
  const MENTOR = '1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';
  const OTHER_MENTOR = '2e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b';
  const STUDENT_OF_STREAM = '3f4a5b6c-7d8e-4f9a-8b1c-2d3e4f5a6b7c';
  const MODERATOR = '4a5b6c7d-8e9f-4a0b-9c2d-3e4f5a6b7c8d';
  const request = (
    category: Category = 'requested',
  ): RequestQuestionnaireCtx['request'] => ({
    userId: OWNER,
    streamId: '5b6c7d8e-9f0a-4b1c-8d3e-4f5a6b7c8d9e',
    moduleId: '6c7d8e9f-0a1b-4c2d-9e4f-5a6b7c8d9e0f',
    mentorId: MENTOR,
    category,
  });
  const canRead = WishPolicy.rules.canReadRequestQuestionnaire;

  it('ментор потока записи, заявка ждёт — allowed', () => {
    expect(canRead.evaluate(user(MENTOR), { request: request() })).toEqual(
      allowed,
    );
  });

  // Подпись правила — `{ uuid }`, но субъект в бою отвечает и на вопросы о
  // ролях: модератор отвечает «да» на `isModerator()`, чтобы обход ролью был
  // виден. Модуль `wish` от `member` не зависит (ARC-04) — субъект свой.
  const moderator = { uuid: MODERATOR, isModerator: () => true };
  it.each([
    ['другой ментор', user(OTHER_MENTOR), { request: request() }],
    ['подавший', user(OWNER), { request: request() }],
    ['другой студент потока', user(STUDENT_OF_STREAM), { request: request() }],
    ['модератор', moderator, { request: request() }],
    [
      'ментор, заявка принята',
      user(MENTOR),
      { request: request('in_progress') },
    ],
    [
      'ментор, заявка отклонена',
      user(MENTOR),
      { request: request('declined') },
    ],
    ['ментор, контекста записи нет', user(MENTOR), {}],
  ])('%s — denied', (_, subject: User, ctx: RequestQuestionnaireCtx) => {
    expect(canRead.evaluate(subject, ctx)).toMatchObject({
      allowed: false,
      rule: 'isRequestMentor',
    });
  });
});
