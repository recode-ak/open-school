import {
  GroupExclusionsDqs,
  ListTopicChoiceExclusionsUcDef,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import {
  GroupFactsCollector,
  type RecordBasis,
} from '../../group-participant/group-facts.collector';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof ListTopicChoiceExclusionsUcDef>;

/**
 * Кому написать о выводе после смены выбора: query без субъекта читает
 * текущее состояние, как `ListGroupExclusionsUc` (тот же сбор фактов —
 * в них и потоки выпускника с удалённой темой); решает
 * `GroupExclusionsDqs.afterTopicRemoval`. Записи нет — пусто, не ошибка.
 */
export class ListTopicChoiceExclusionsUc extends UseCaseFromDef<
  typeof ListTopicChoiceExclusionsUcDef,
  StreamDeps,
  RecordBasis,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListTopicChoiceExclusionsUcDef, deps, module);
  }

  protected async load({ studentId }: Input) {
    return ok(await new GroupFactsCollector(this.resolve).ofRecord(studentId));
  }

  protected async execute(
    _: Input,
    { left, userRecords, facts }: RecordBasis,
    __: UnitOfWork,
  ) {
    return ok(
      new GroupExclusionsDqs(left, userRecords, facts).afterTopicRemoval(),
    );
  }
}
