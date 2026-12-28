import {
  DismissAlumniUcDef,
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

type Input = ParsedInputOf<typeof DismissAlumniUcDef>;

/** Все записи названных людей: у человека их несколько — по одной на поток. */
type Loaded = {
  readonly records: readonly StudentAr[];
  /** Что операция меняет — контекст правила `noBegun`. */
  readonly touched: readonly StudentAr[];
};

/**
 * «Убрать выбранных» при пересмотре выпускников: у каждой
 * записи-выпускника человека — `removeFromGroup`, изменённые пишутся через UoW
 * (событие `alumniRemoved` — на запись). Записи без основания менять нечего:
 * повтор нажатия и второй организатор ошибки не получают. «Пора ли» —
 * не проверяем: решает организатор. Записи грузятся до Policy, чтобы отказ
 * права не подсказывал чужому, есть ли у человека выпуск (как у посторонних).
 */
export class DismissAlumniUc extends UseCaseFromDef<
  typeof DismissAlumniUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(DismissAlumniUcDef, deps, module);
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
      const removed = record.removeFromGroup(at);
      if (!removed.ok) return removed;
      if (removed.value === 'removed') {
        uow.register(record, this.resolve.students);
      }
    }
    return ok({});
  }
}
