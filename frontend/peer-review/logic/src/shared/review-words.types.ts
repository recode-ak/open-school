import type { ReviewWordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';

/** Где человек пишет: чей ответ и кто следующий. */
export type WordsAt = {
  readonly params: {
    readonly campaignId: string;
    readonly recipientId: string;
  };
  readonly data: DataOf<typeof ReviewWordsScreenDef>;
};
