import { describe, expect, test } from 'bun:test';
import {
  type MyRecipientsView,
  ReviewCampaignErrors,
} from '@o-scl/domain/peer-review/contract';
import { CoreErrors } from 'dmg-core';
import { CampaignWindow } from './campaign-window';

// Разбор ответов чтения окна кампании: какой отказ значит «кампании для
// автора нет» (несуществующая и чужая неотличимы) и когда окно закрыто
// (остаток 0). Прочий отказ «нет кампании» не значит — его отдаёт экран.

describe('окно кампании — разбор ответов', () => {
  test.each([
    {
      error: ReviewCampaignErrors.NOT_FOUND.make({
        campaignId: '00000000-0000-4000-8000-0000000a0001',
      }),
      absent: true,
    },
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'isCampaignAuthor',
        denyMessage: 'Только авторы окна',
      }),
      absent: true,
    },
    { error: CoreErrors.SERVER_INTERNAL.make(), absent: false },
  ])(
    'Т-1. отказ $error.code — «кампании нет»: $absent',
    ({ error, absent }) => {
      expect(CampaignWindow.isAbsent(error)).toBe(absent);
    },
  );

  test.each([
    { daysLeft: 0, closed: true },
    { daysLeft: 1, closed: false },
  ])(
    'Т-1. остаток $daysLeft дн. — окно закрыто: $closed',
    ({ daysLeft, closed }) => {
      const view: MyRecipientsView = {
        campaignId: '00000000-0000-4000-8000-0000000a0001',
        context: 'stream_fate',
        myRole: 'subject',
        mentorId: '00000000-0000-4000-8000-0000000b0001',
        subjectOutcome: 'completed_passed',
        daysLeft,
        recipients: [],
      };

      expect(CampaignWindow.isClosed(view)).toBe(closed);
    },
  );
});
