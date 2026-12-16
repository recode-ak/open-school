import {
  EditStreamUcDef,
  STREAM_IDLE_TERM,
  type StreamAr,
  type StreamEdit,
  StreamErrors,
  type StreamModuleDef,
  StudyTerm,
} from '@o-scl/domain/stream';
import { CoreErrors, err, ok, type Timestamp } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof EditStreamUcDef>;

/** Контекст правила `startNotInPast`: изменённый старт, «сейчас», поток. */
type Loaded = {
  readonly stream: StreamAr;
  readonly startDate: Timestamp | undefined;
  readonly now: Timestamp;
};

/**
 * Правка потока: старт приходит моментом UTC, правило «не в прошлом» видит
 * его, только когда он изменился — форма шлёт и прежний старт, а у старого
 * потока он уже прошёл. Инвариант по статусу решает `StreamAr.edit`.
 */
export class EditStreamUc extends UseCaseFromDef<
  typeof EditStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(EditStreamUcDef, deps, module);
  }

  /**
   * Поток ищется только в своей школе: чужой для сборки — тот же `NOT_FOUND`,
   * что и несуществующий, даже для администратора.
   */
  protected async load({ streamId, startDate }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream || stream.view().schoolId !== this.resolve.schoolId) {
      return err(StreamErrors.NOT_FOUND.make({ streamId }));
    }
    return ok({
      stream,
      startDate: startDate === stream.view().startDate ? undefined : startDate,
      now: this.now(),
    });
  }

  protected async execute(input: Input, { stream }: Loaded, uow: UnitOfWork) {
    // Устаревшее действие клиента — отказ до правки (D-57).
    const expected = this.expectVersion(stream, input.expectedVersion);
    if (!expected.ok) return expected;
    const { idleTerm } = input;
    const idleTermDays =
      idleTerm === undefined
        ? undefined
        : StudyTerm.days(idleTerm, STREAM_IDLE_TERM);
    // Вход уже разобран схемой `StreamIdleTermVo` тем же правилом: ветка — страховка
    if (idleTerm !== undefined && idleTermDays === undefined) {
      return CoreErrors.INPUT_VALIDATION.err({
        issues: [{ path: 'idleTerm', message: 'Срок вне формата или границ' }],
      });
    }
    const edited = stream.edit(this.change(input, idleTermDays), this.now());
    if (!edited.ok) return edited;
    const changed = edited.value === 'changed';
    if (changed) uow.register(stream, this.resolve.streams);
    return ok({ changed });
  }

  /**
   * Вход UC → правка Ar: поле в поле, без адреса и версии; срок — днями,
   * не строкой входа.
   */
  private change(input: Input, idleTermDays: number | undefined): StreamEdit {
    const { streamId, expectedVersion, idleTerm, ...fields } = input;
    return idleTermDays === undefined ? fields : { ...fields, idleTermDays };
  }
}
