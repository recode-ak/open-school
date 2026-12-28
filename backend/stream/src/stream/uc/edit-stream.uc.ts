import {
  EditStreamUcDef,
  STREAM_IDLE_TERM,
  type StreamAr,
  type StreamEdit,
  StreamErrors,
  type StreamMark,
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
import { StreamGate } from '../stream-gate';

type Input = ParsedInputOf<typeof EditStreamUcDef>;

/** Контекст правил: поток, изменённые старт и название, «сейчас». */
type Loaded = {
  readonly stream: StreamAr;
  readonly startDate: Timestamp | undefined;
  readonly title: string | undefined;
  readonly now: Timestamp;
};

/** Другие потоки школы — контекст правила `titleFree`. */
type Fetched = { readonly others: readonly StreamMark[] };

/**
 * Правка потока: старт приходит моментом UTC, правило «не в прошлом» видит
 * его, только когда он изменился — форма шлёт и прежний старт, а у старого
 * потока он уже прошёл. Название — так же: прежнее правило не проверяет. Инвариант по статусу решает `StreamAr.edit`.
 */
export class EditStreamUc extends UseCaseFromDef<
  typeof EditStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(EditStreamUcDef, deps, module);
  }

  /**
   * Поток ищется только в своей школе: чужой для сборки — тот же `NOT_FOUND`,
   * что и несуществующий, даже для модератора.
   */
  protected async load({ streamId, startDate, title }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream || stream.view().schoolId !== this.resolve.schoolId) {
      return err(StreamErrors.NOT_FOUND.make({ streamId }));
    }
    return ok({
      stream,
      startDate: startDate === stream.view().startDate ? undefined : startDate,
      title: title === stream.view().title ? undefined : title,
      now: this.now(),
    });
  }

  /** Название не меняют — чужие потоки не читаем. */
  protected override async fetch(_: Input, { stream, title }: Loaded) {
    if (title === undefined) return ok({ others: [] });
    const { schoolId } = this.resolve;
    const gate = new StreamGate(this.resolve);
    return ok({ others: await gate.others(schoolId, stream.uuid) });
  }

  protected async execute(
    input: Input,
    { stream, title }: Loaded,
    uow: UnitOfWork,
  ) {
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
    const save = () => {
      if (changed) uow.register(stream, this.resolve.streams);
      return ok({ changed });
    };
    return title === undefined
      ? save()
      : new StreamGate(this.resolve).claimTitle(stream, uow, save);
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
