import {
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  type ReviewCampaignScreenDef,
  ReviewHubScreenDef,
  ReviewInputScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { CampaignWindow } from './campaign-window';

type Screen = typeof ReviewCampaignScreenDef;

/** Подпись строки, пока имени адресата нет в профилях. */
const UNNAMED = 'Адресат';

/**
 * Код кампании отзывов: адрес недоверенный, поэтому адресаты читаются первыми,
 * и отказ «нет кампании» или «чужая» даёт один и тот же `missing` без чтения
 * названия и имён. Прочие отказы чтения — отказ экрана.
 */
export class ReviewCampaignScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    open: {
      done: ({ params, input }) =>
        ReviewInputScreenDef.at({
          campaignId: params.campaignId,
          recipientId: input.userId,
        }),
    },
    hub: { done: () => ReviewHubScreenDef.at({ page: 0 }) },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    open: ({ data }) =>
      data.status === 'open' ? Availability.yes() : Availability.hidden(),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const recipients = await read(GetCampaignRecipientsUcDef, {
      campaignId: params.campaignId,
    });
    if (!recipients.ok) {
      return CampaignWindow.isAbsent(recipients.error)
        ? ok({ status: 'missing' })
        : recipients;
    }
    if (CampaignWindow.isClosed(recipients.value)) {
      return ok({ status: 'closed' });
    }
    const cards = await read(GetMyCampaignsUcDef, {});
    if (!cards.ok) return cards;
    const card = cards.value.find(
      (item) => item.campaignId === params.campaignId,
    );
    if (card === undefined) return ok({ status: 'missing' });
    const window = new CampaignWindow(recipients.value, card);

    const stream = await read(GetStreamUcDef, { streamId: card.scopeId });
    if (!stream.ok) return stream;
    const shown = window.view.recipients;
    const subjectId = window.subjectToShow;
    const userIds = [
      ...new Set([
        ...shown.map((item) => item.userId),
        ...(subjectId === undefined ? [] : [subjectId]),
      ]),
    ];
    const names = new Map<string, string>();
    // Адресатов нет, а автор — студент: читать нечего.
    if (userIds.length > 0) {
      const users = await read(GetUsersByIdsUcDef, { userIds });
      if (!users.ok) return users;
      for (const user of users.value) names.set(user.uuid, user.name);
    }
    const subjectName =
      subjectId === undefined ? undefined : names.get(subjectId);
    return ok({
      status: 'open',
      campaign: {
        title: stream.value.title,
        context: window.view.context,
        myRole: window.view.myRole,
        subjectOutcome: window.view.subjectOutcome,
        ...(card.leftBy === undefined ? {} : { leftBy: card.leftBy }),
        ...(subjectName === undefined ? {} : { subjectName }),
        done: card.progress.done,
        total: card.progress.total,
        daysLeft: window.view.daysLeft,
        recipients: shown.map((item) => {
          const name = names.get(item.userId);
          return {
            userId: item.userId,
            label: name ?? UNNAMED,
            ...(name === undefined ? {} : { name }),
            role: window.roleOf(item.userId),
            hasMyReview: item.hasMyReview,
          };
        }),
      },
    });
  }
}
