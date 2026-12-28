import {
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
  type MyCampaignCard,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { PageWindow, People } from '@o-scl/fe-app';
import {
  ReviewCampaignScreenDef,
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

type Screen = typeof ReviewHubScreenDef;
type Card = DataOf<Screen>['cards'][number];

/**
 * Код хаба отзывов: окна автора страницами по `PAGE_SIZE` карточек, чтения —
 * только для карточек показанной страницы. Единственный адресат кладётся в
 * карточку, из неё `open` ведёт сразу на ввод; листание — свой адрес.
 * Возврат на страницу хаба даёт путь беседы, в адрес он не входит.
 */
export class ReviewHubScreenCode extends ScreenCode<Screen> {
  /** Карточек на странице: ~400 знаков на карточку — сообщение в лимите. */
  static readonly PAGE_SIZE = 5;

  override readonly actions: Partial<ActionSteps<Screen>> = {
    open: {
      done: ({ data, input }) => {
        const card = data.cards.find(
          (item) => item.campaignId === input.campaignId,
        );
        return card?.recipientId === undefined
          ? ReviewCampaignScreenDef.at({ campaignId: input.campaignId })
          : ReviewInputScreenDef.at({
              campaignId: input.campaignId,
              recipientId: card.recipientId,
            });
      },
    },
    prev: {
      done: ({ data }) => ReviewHubScreenDef.at({ page: data.page - 1 }),
    },
    next: {
      done: ({ data }) => ReviewHubScreenDef.at({ page: data.page + 1 }),
    },
    mainMenu: { done: () => ReviewHubScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    open: ({ data }) =>
      data.cards.length > 0 ? Availability.yes() : Availability.hidden(),
    prev: ({ data }) =>
      PageWindow.hasPrev(data.page)
        ? Availability.yes()
        : Availability.hidden(),
    next: ({ data }) =>
      PageWindow.hasNext(data.page, data.pages)
        ? Availability.yes()
        : Availability.hidden(),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<DataOf<Screen>, DomainError>> {
    const listed = await read(GetMyCampaignsUcDef, {});
    if (!listed.ok) return listed;
    const size = ReviewHubScreenCode.PAGE_SIZE;
    const {
      rows: shown,
      page,
      pages,
      offset,
    } = PageWindow.of(listed.value, params.page, size);

    const [subjects, rows] = await Promise.all([
      this.subjects(read, shown),
      this.rows(read, shown),
    ]);
    if (!subjects.ok) return subjects;

    const cards: Card[] = [];
    for (const [index, { card, stream, view }] of rows.entries()) {
      if (!stream.ok) return stream;
      if (view !== undefined && !view.ok) return view;
      const { title } = stream.value;
      const recipientId = view?.value.recipients[0]?.userId;
      const subjectName =
        card.myRole === 'mentor'
          ? subjects.value.nameOf(card.subjectId)
          : undefined;
      const no = offset + index + 1;
      cards.push({
        campaignId: card.campaignId,
        no,
        label: `${no}. ${title}`,
        title,
        context: card.context,
        myRole: card.myRole,
        subjectOutcome: card.subjectOutcome,
        ...(card.leftBy === undefined ? {} : { leftBy: card.leftBy }),
        ...(subjectName === undefined ? {} : { subjectName }),
        done: card.progress.done,
        total: card.progress.total,
        daysLeft: card.daysLeft,
        reviewed:
          card.progress.total > 0 && card.progress.done === card.progress.total,
        ...(recipientId === undefined ? {} : { recipientId }),
      });
    }
    return ok({ page, pages, cards });
  }

  /**
   * Чтения карточек страницы — разом: поток, каждый один раз, и адресаты
   * карточки с единственным адресатом. Порядок — как у карточек.
   */
  private rows(
    read: LoadContext<Screen>['read'],
    shown: readonly MyCampaignCard[],
  ) {
    const streamOf = (streamId: string) => read(GetStreamUcDef, { streamId });
    const asked = new Map<string, ReturnType<typeof streamOf>>();
    return Promise.all(
      shown.map(async (card) => {
        const asking = asked.get(card.scopeId) ?? streamOf(card.scopeId);
        asked.set(card.scopeId, asking);
        const [stream, view] = await Promise.all([
          asking,
          card.progress.total === 1
            ? read(GetCampaignRecipientsUcDef, { campaignId: card.campaignId })
            : undefined,
        ]);
        return { card, stream, view };
      }),
    );
  }

  /** Субъекты менторских карточек страницы — одним запросом. */
  private async subjects(
    read: LoadContext<Screen>['read'],
    shown: readonly MyCampaignCard[],
  ) {
    const userIds = [
      ...new Set(
        shown
          .filter((card) => card.myRole === 'mentor')
          .map((card) => card.subjectId),
      ),
    ];
    return People.read(read, userIds);
  }
}
