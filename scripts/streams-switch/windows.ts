import { join, resolve } from 'node:path';
import { DATA_FILES } from '@o-scl/assembly';
import { ReviewCampaignJsonRepo } from '@o-scl/be-peer-review';
import { MissedWindowsDqs } from '@o-scl/domain/peer-review/contract';
import {
  ListStudyEndingsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import type { Timestamp } from 'dmg-core';
import type { ScriptApp } from '../_app';

/** Сколько окон отзывов откроет первый прогон новой версии: только читает. */
export class SwitchWindows {
  constructor(
    private readonly dbDir: string,
    private readonly app: ScriptApp,
  ) {}

  async lines(now: Timestamp): Promise<readonly string[]> {
    const endings = await this.app.runAsApp(
      'streams-switch',
      StreamModuleDef,
      ListStudyEndingsUcDef,
      { since: MissedWindowsDqs.since(now) },
    );
    if (!endings.ok) {
      throw new Error(`учёба не прочитана: ${endings.error.code}`);
    }
    const path = join(resolve(this.dbDir), DATA_FILES['review-campaign']);
    const known = await new ReviewCampaignJsonRepo(path).findExpiringAfter(0);
    const missed = new MissedWindowsDqs(known).missed(endings.value);
    return [
      `Окон отзывов откроет первый прогон: ${missed.length}`,
      ...missed.map((it) => `  ${it.streamId} · ${it.userId} · ${it.kind}`),
    ];
  }
}
