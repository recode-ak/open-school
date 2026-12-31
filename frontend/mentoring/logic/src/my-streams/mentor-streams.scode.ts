import {
  ListStreamsUcDef,
  StreamPolicy,
  type StreamView,
} from '@o-scl/domain/stream/contract';
import {
  PageWindow,
  ReviewCardRounds,
  RowLabel,
  StreamStatusMarks,
} from '@o-scl/fe-app';
import {
  MentorStreamsScreenDef,
  ReviewRoundsScreenDef,
  StreamCardScreenDef,
  StreamModulePickScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import type { MentoringSubject } from '../mentoring-subject';
import type { StreamFilter } from './mentor-streams.types';

type Screen = typeof MentorStreamsScreenDef;

/** Строк на странице списка. */
const PAGE_SIZE = 8;

/**
 * Код списка «Мои потоки»: потоки субъекта чтениями `ListStreamsUcDef`
 * с его `mentorId` — отбор и порядок внутри статуса дело домена, экран их не
 * пересчитывает (DOM-18, D-72). Фильтр `live` — два чтения по статусу: набор,
 * затем идущие; остальные фильтры — по одному. Номер страницы за концом —
 * последняя страница. «➕ Создать поток» — по `StreamPolicy.rules.canCreate`,
 * «✍️ Написать отзывы» — по открытому кругу отзывов, где он ментор. Адрес записывает
 * фильтр и страницу, только когда они не по умолчанию; смена фильтра сбрасывает
 * страницу.
 *
 * @see ./mentor-streams.scode.test.ts
 */
export class MentorStreamsScreenCode extends ScreenCode<
  Screen,
  MentoringSubject
> {
  override readonly actions: Partial<ActionSteps<Screen, MentoringSubject>> = {
    open: {
      done: ({ input }) => StreamCardScreenDef.at({ streamId: input.streamId }),
    },
    create: { done: () => StreamModulePickScreenDef.at({}) },
    writeReviews: { done: () => ReviewRoundsScreenDef.at({ page: 0 }) },
    live: { done: () => this.listAt('live', 0) },
    completed: { done: () => this.listAt('completed', 0) },
    archived: { done: () => this.listAt('archived', 0) },
    all: { done: () => this.listAt('all', 0) },
    prev: {
      done: ({ data }) => this.listAt(data.filter, data.page - 1),
    },
    next: {
      done: ({ data }) => this.listAt(data.filter, data.page + 1),
    },
    mainMenu: { done: () => MentorStreamsScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Screen, MentoringSubject>
  > = {
    // Показ по праву, а не защита: создание режет `createStream` (D-UI-29).
    create: ({ subject }) =>
      Availability.policy(StreamPolicy.rules.canCreate, subject, undefined),
    writeReviews: ({ data }) =>
      data.hasReviews ? Availability.yes() : Availability.hidden(),
    open: ({ data }) =>
      data.streams.length > 0 ? Availability.yes() : Availability.hidden(),
    live: ({ data }) => this.filterChoice(data.filter, 'live'),
    completed: ({ data }) => this.filterChoice(data.filter, 'completed'),
    archived: ({ data }) => this.filterChoice(data.filter, 'archived'),
    all: ({ data }) => this.filterChoice(data.filter, 'all'),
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
    context,
  }: LoadContext<Screen, MentoringSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const filter = params.filter ?? 'live';
    const subject = context.subject;
    if (subject === undefined) throw new Error('mentorStreams без субъекта');
    const mentorId = subject.uuid;
    const listed = await this.list(read, filter, mentorId);
    if (!listed.ok) return listed;

    const { rows, page, pages } = PageWindow.of(
      listed.value,
      params.page,
      PAGE_SIZE,
    );
    const reviews = await new ReviewCardRounds(read).openFor(
      mentorId,
      'mentor',
    );
    return ok({
      ...reviews,
      filter,
      streams: rows.map((stream) => ({
        streamId: stream.uuid,
        label: RowLabel.fit(
          `${StreamStatusMarks.mark(stream.status)} ${stream.title}`,
        ),
      })),
      page,
      pages,
    });
  }

  /** Потоки ментора по фильтру; отказ любого чтения закрывает экран целиком. */
  private async list(
    read: LoadContext<Screen, MentoringSubject>['read'],
    filter: StreamFilter,
    mentorId: string,
  ): Promise<Result<readonly StreamView[], DomainError>> {
    if (filter === 'all') return read(ListStreamsUcDef, { mentorId });
    if (filter !== 'live') {
      return read(ListStreamsUcDef, { mentorId, status: filter });
    }
    const enrollment = await read(ListStreamsUcDef, {
      mentorId,
      status: 'enrollment',
    });
    if (!enrollment.ok) return enrollment;
    const active = await read(ListStreamsUcDef, { mentorId, status: 'active' });
    if (!active.ok) return active;
    return ok([...enrollment.value, ...active.value]);
  }

  /** Выбранный фильтр скрыт: «Показаны:» уже называет его, место в ряду — остальным. */
  private filterChoice(current: StreamFilter, own: StreamFilter) {
    return current === own ? Availability.hidden() : Availability.yes();
  }

  private listAt(filter: StreamFilter, page: number): Transition {
    return MentorStreamsScreenDef.at({
      ...(filter === 'live' ? {} : { filter }),
      ...(page > 0 ? { page } : {}),
    });
  }
}
