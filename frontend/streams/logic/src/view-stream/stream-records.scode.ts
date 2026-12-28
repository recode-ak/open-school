import {
  GetStreamUcDef,
  ListStreamRecordsUcDef,
  type ReportLine,
} from '@o-scl/domain/stream/contract';
import { PageWindow, Silence, Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { StreamCardScreenDef, StreamRecordsScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Screen = typeof StreamRecordsScreenDef;
type Data = DataOf<Screen>;
type Params = LoadContext<Screen>['params'];

/** Записей на странице: отчёты людей бывают длинными. */
const PAGE_SIZE = 5;
/** Слов записи на экране — не длиннее. */
const TEXT_LENGTH = 300;

/**
 * Код «Записей в polis»: записи и право стереть — из `ListStreamRecordsUcDef`,
 * здесь только страницы, обрезка слов и подписи кнопок. polis молчит — экран
 * открыт, вместо записей признак `unknown`.
 *
 * @see ./stream-records.scode.test.ts
 */
export class StreamRecordsScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    erase: {
      command: ({ params, input }) => ({
        streamId: params.streamId,
        day: input.day,
      }),
      done: ({ params, data }) => ({
        to: this.pageAt(params, data.page),
        note: StreamRecordsScreenDef.notes.asked.with({}),
      }),
    },
    prev: { done: ({ params, data }) => this.pageAt(params, data.page - 1) },
    next: { done: ({ params, data }) => this.pageAt(params, data.page + 1) },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    erase: ({ data }) => Visible.when(data.erasable.length > 0),
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.page)),
    next: ({ data }) => Visible.when(PageWindow.hasNext(data.page, data.pages)),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const list = await read(ListStreamRecordsUcDef, {
      streamId: params.streamId,
    });
    if (!list.ok && !Silence.is(list.error)) return list;
    const { rows, page, pages } = PageWindow.of(
      list.ok ? list.value.records : [],
      params.page,
      PAGE_SIZE,
    );
    return ok({
      streamTitle: stream.value.title,
      records: rows.map((row) => this.shortened(row)),
      erasable: rows
        .filter((row) => row.canErase)
        .map(({ day }) => ({
          day,
          label: `🗑 Стереть: ${LocalZone.shortDay(day)}`,
        })),
      page,
      pages,
      ...(list.ok ? {} : { unknown: true as const }),
    });
  }

  private shortened(row: ReportLine): ReportLine {
    const { text } = row;
    return text === undefined || text.length <= TEXT_LENGTH
      ? row
      : { ...row, text: `${text.slice(0, TEXT_LENGTH - 1)}…` };
  }

  private pageAt({ streamId }: Params, page: number) {
    return StreamRecordsScreenDef.at({
      streamId,
      ...(page > 0 ? { page } : {}),
    });
  }
}
