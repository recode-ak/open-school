import {
  KeepAlumniUcDef,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof KeepAlumniUcDef>;

/** Все записи названных людей: у человека их несколько — по одной на поток. */
type Loaded = {
  readonly records: readonly StudentAr[];
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};

/**
 * «Оставить выбранных» при пересмотре выпускников: у каждой
 * записи-выпускника человека — `keepInGroup`, изменённые пишутся через UoW,
 * события нет. Срок следующего вопроса считается от этого решения.
 * Записи без основания не меняются: повтор нажатия и второй организатор
 * ошибки не получают.
 */
export class KeepAlumniUc extends UseCaseFromDef<
  typeof KeepAlumniUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(KeepAlumniUcDef, deps, module);
  }

  /** Повтор id во входе — одна запись: два экземпляра одной записи дали бы конфликт версий. */
  protected async load({ userIds }: Input) {
    const records: StudentAr[] = [];
    for (const userId of new Set(userIds)) {
      records.push(...(await this.resolve.students.findByUser(userId)));
    }
    return ok({ records, touched: records.filter((it) => it.isGraduate()) });
  }

  protected async execute(_: Input, { records }: Loaded, uow: UnitOfWork) {
    const at = this.now();
    for (const record of records) {
      const kept = record.keepInGroup(at);
      if (!kept.ok) return kept;
      if (kept.value === 'kept') {
        uow.register(record, this.resolve.students);
      }
    }
    return ok({});
  }
}
