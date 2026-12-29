import { ListReportsUcDef } from '@o-scl/domain/reports/contract';
import {
  type ListStreamRecordsUcDef as Def,
  ListStreamRecordsUcDef,
  RECORDS_DAYS,
  type ReportEntry,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  StreamRecords,
} from '@o-scl/domain/stream';
import { type Caller, err, ok, type Trace } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StreamDayReportId } from '../../study-day/stream-day-report-id';

type Input = ParsedInputOf<typeof Def>;
type Loaded = { readonly stream: StreamAr };
type Fetched = { readonly entries: readonly ReportEntry[] };

/**
 * Записи полиса потока: читаются из «Отчётности» polis после права, отметки
 * о просьбах стереть — из своих учебных дней.
 */
export class ListStreamRecordsUc extends UseCaseFromDef<
  typeof Def,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListStreamRecordsUcDef, deps, module);
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ stream });
  }

  protected override async fetch(
    { streamId }: Input,
    _: Loaded,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const school = new SchoolDay(this.resolve.schoolZone);
    const now = this.now();
    const from = school.dayOf(school.startOfDayAfter(now, -RECORDS_DAYS));
    const read = await this.call(
      ListReportsUcDef,
      {
        polisId,
        from,
        to: school.dayOf(now),
        timeZone: this.resolve.schoolZone.name,
      },
      caller,
      trace,
    );
    if (!read.ok) return read;
    return ok({ entries: read.value.entries });
  }

  protected async execute(
    _: Input,
    { stream, entries }: Loaded & Fetched,
    __: UnitOfWork,
  ) {
    const awaiting = await this.resolve.studyDays.findAwaitingPolis();
    const asked = awaiting
      .filter((it) => it.reportStatus() === 'erasing')
      .map((it) => it.view())
      .filter((it) => it.streamId === stream.uuid);
    return ok({
      title: stream.view().title,
      records: new StreamRecords({
        ownId: (day) => StreamDayReportId.of(stream.uuid, day),
        askedDays: new Set(asked.map((it) => it.day)),
      }).lines(entries),
    });
  }
}
