import {
  EraseStreamRecordUcDef,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  StudyDayAr,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import { StudyDayId } from '../../study-day/study-day-id';

type Input = ParsedInputOf<typeof EraseStreamRecordUcDef>;
type Loaded = { readonly stream: StreamAr };

/**
 * Просьба стереть итог дня: отметка в учебном дне (дня нет — заводится).
 * Стирает задание `syncStreamReports`.
 */
export class EraseStreamRecordUc extends UseCaseFromDef<
  typeof EraseStreamRecordUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(EraseStreamRecordUcDef, deps, module);
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ stream });
  }

  protected async execute(
    { day }: Input,
    { stream }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    const uuid = StudyDayId.of(stream.uuid, day);
    const known = await this.resolve.studyDays.findById(uuid);
    const found = known
      ? ok(known)
      : StudyDayAr.create({ uuid, streamId: stream.uuid, day }, this.now());
    if (!found.ok) return found;
    const asked = found.value.askErase(this.subject(caller).uuid, this.now());
    if (!asked.ok) return asked;
    if (asked.value === 'changed') {
      uow.register(found.value, this.resolve.studyDays);
    }
    return ok({});
  }
}
