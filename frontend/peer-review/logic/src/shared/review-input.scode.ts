import {
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
  GetMyReviewUcDef,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Silence } from '@o-scl/fe-app';
import {
  ReviewGuideScreenDef,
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

type Screen = typeof ReviewInputScreenDef;

/** Заметка отключённого `write`: окно уже закрылось. */
const CLOSED_NOTE = '⌛ Возможность написать отзыв уже закрыта.';

/**
 * Код ввода отзыва: адрес недоверенный — адресаты читаются первыми, отказ
 * «нет кампании» или «чужая» даёт `missing` без остальных чтений. Прежний
 * текст читается только при отметке «отзыв уже есть» и только пока окно
 * открыто. Отказы окна и адресата при записи перехвачены: экран
 * перечитывается и показывает актуальное состояние. Сервис потоков молчит —
 * текст ждём и без названия потока.
 */
export class ReviewInputScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    write: {
      command: ({ params, input }) => ({
        campaignId: params.campaignId,
        recipientId: params.recipientId,
        text: input.text,
      }),
      // Тот же текст домен не меняет и события не даёт — заметка без замены
      // и без уведомления адресату.
      done: ({ data, input }) => {
        const current = data.review?.currentText;
        if (current === undefined) {
          return ReviewInputScreenDef.exits.sent.with();
        }
        return current === input.text
          ? ReviewInputScreenDef.exits.unchanged.with()
          : ReviewInputScreenDef.exits.updated.with();
      },
      caught: ({ params }, error) => {
        const to = ReviewInputScreenDef.at(params);
        return Silence.is(error)
          ? { to, note: ReviewInputScreenDef.notes.notSent.with() }
          : to;
      },
    },
    guide: { done: () => ReviewGuideScreenDef.at({}) },
    hub: { done: () => ReviewHubScreenDef.at({ page: 0 }) },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    write: ({ data }) => {
      if (data.status === 'open') return Availability.yes();
      return data.status === 'closed'
        ? Availability.disabled(CLOSED_NOTE)
        : Availability.hidden();
    },
    guide: ({ data }) =>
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
    const recipient = window.recipient(params.recipientId);
    if (recipient === undefined) return ok({ status: 'noRecipient' });

    const stream = await read(GetStreamUcDef, { streamId: card.scopeId });
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    const people = await People.read(read, [params.recipientId]);
    if (!people.ok) return people;
    const name = people.value.nameOf(params.recipientId);

    let currentText: string | undefined;
    if (recipient.hasMyReview) {
      const mine = await read(GetMyReviewUcDef, {
        campaignId: params.campaignId,
        recipientId: params.recipientId,
      });
      if (!mine.ok) return mine;
      if (mine.value.found) currentText = mine.value.text;
    }
    return ok({
      status: 'open',
      review: {
        ...(stream.ok ? { title: stream.value.title } : {}),
        context: window.view.context,
        myRole: window.view.myRole,
        recipientRole: window.roleOf(params.recipientId),
        ...(name === undefined ? {} : { name }),
        subjectOutcome: window.view.subjectOutcome,
        ...(currentText === undefined ? {} : { currentText }),
      },
    });
  }
}
