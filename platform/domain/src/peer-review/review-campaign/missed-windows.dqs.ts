import type { StudyEnding } from '@o-scl/domain/stream/contract';
import type { ReadonlyAr, Timestamp } from 'dmg-core';
import { DAY_MS, REVIEW_WINDOW_DAYS } from './constants';
import type { ReviewCampaignAr } from './review-campaign.ar';
import { ReviewCampaignRules } from './review-campaign.rules';
import { StudentFateDqs } from './student-fate.dqs';

/**
 * DQS: какие окна отзывов не открылись вовремя — учёба кончилась, а окна этого
 * вида у пары нет, даже закрытого. Только читает: сколько окон открыл бы
 * прогон, отвечает без записи.
 *
 * @see ./missed-windows.dqs.test.ts
 */
export class MissedWindowsDqs {
  constructor(
    private readonly campaigns: readonly ReadonlyAr<ReviewCampaignAr>[],
  ) {}

  /**
   * С какого момента искать на `at`: открытое вовремя окно тех, у кого учёба
   * кончилась раньше, уже закрылось бы — старое не открываем.
   */
  static since(at: Timestamp): Timestamp {
    return at - REVIEW_WINDOW_DAYS.streamFate * DAY_MS;
  }

  missed(endings: readonly StudyEnding[]): StudyEnding[] {
    const { campaigns } = this;
    return endings.filter((ending) => {
      const key = StudentFateDqs.keyOf(ending);
      return ReviewCampaignRules.rules.unique.check({ ...key, campaigns }).ok;
    });
  }
}
