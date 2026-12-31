import { describe, expect, it } from 'bun:test';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { allowed } from 'dmg-core';
import { WishAr } from './wish.ar';
import {
  type RequestQuestionnaireCtx,
  type WishCtx,
  WishPolicy,
} from './wish.policy';

type User = { readonly uuid: string };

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

describe('WishPolicy.canReadRequestQuestionnaire', () => {
  const MENTOR = '1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';
  type Request = NonNullable<RequestQuestionnaireCtx['request']>;
  const ctxOf = (
    category: Request['category'] = 'requested',
  ): RequestQuestionnaireCtx => ({
    request: {
      userId: OWNER,
      moduleId: '6c7d8e9f-0a1b-4c2d-9e4f-5a6b7c8d9e0f',
      mentorId: MENTOR,
      category,
    },
  });
  const canRead = WishPolicy.rules.canReadRequestQuestionnaire;
  const organizer = openSchoolSubject({ uuid: OTHER, school: ['ORGANIZER'] });
  const mentor = openSchoolSubject({ uuid: MENTOR, school: ['MENTOR'] });
  const applicant = openSchoolSubject({ uuid: OWNER });

  it.each([
    ['организатор школы, заявка ждёт', organizer, ctxOf()],
    ['организатор школы, заявка принята', organizer, ctxOf('in_progress')],
    ['организатор школы, заявка отклонена', organizer, ctxOf('declined')],
    ['ментор потока, заявка ждёт', mentor, ctxOf()],
    ['сам подавший, заявка ждёт', applicant, ctxOf()],
    ['сам подавший, заявка принята', applicant, ctxOf('in_progress')],
    ['сам подавший, заявка отклонена', applicant, ctxOf('declined')],
  ])('%s — allowed', (_, subject, ctx) => {
    expect(canRead.evaluate(subject, ctx)).toEqual(allowed);
  });

  it.each([
    [
      'другой ментор школы',
      openSchoolSubject({ uuid: OTHER, school: ['MENTOR'] }),
      ctxOf(),
    ],
    ['другой подавший', openSchoolSubject({ uuid: OTHER }), ctxOf()],
    [
      'модератор и автор курсов',
      openSchoolSubject({ uuid: OTHER, moderator: true, author: true }),
      ctxOf(),
    ],
    ['ментор потока, заявка принята', mentor, ctxOf('in_progress')],
    ['ментор потока, заявка отклонена', mentor, ctxOf('declined')],
    ['ментор, записи нет', mentor, {}],
    ['подавший, записи нет', applicant, {}],
  ])('%s — denied', (_, subject, ctx) => {
    expect(canRead.evaluate(subject, ctx).allowed).toBe(false);
  });
});
