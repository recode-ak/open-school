import { describe, expect, test } from 'bun:test';
import { ReviewGuideScreenDef } from '@o-scl/ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { SCREEN } from '../peer-review-campaigns.test-kit';
import { PeerReviewTestSet } from '../peer-review-test-set.test-kit';

// Код справки: чтений нет, данных нет; возврат — «Назад» беседы, а без пути
// (вход по ссылке) — действие hub на хаб.

describe('справка по отзыву', () => {
  test('hub — хаб с первой страницы', async () => {
    const kit = new RuntimeKit(PeerReviewTestSet.codes());
    const guide = await kit.runtime.open(
      ReviewGuideScreenDef.at({}),
      RuntimeKit.options(),
    );

    const outcome = await guide.act({
      action: 'hub',
      revision: 1,
      trace: requestTrace('r-act'),
    });

    expect(outcome).toEqual({
      kind: 'moved',
      address: { screen: SCREEN.hub, params: { page: 0 } },
    });
  });
});
