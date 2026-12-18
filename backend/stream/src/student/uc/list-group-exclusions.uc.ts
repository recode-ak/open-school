import {
  GroupExclusionsDqs,
  ListGroupExclusionsUcDef,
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

type Input = ParsedInputOf<typeof ListGroupExclusionsUcDef>;

/**
 * Кого исключить из группы студентов (D-UI-59): query без субъекта сам читает
 * текущее состояние — запись из события и все записи её пользователя, роли
 * школы — портом `school` по пользователю записи (роль школы — основание
 * остаться), запись участника группы — по id человека (решение
 * организатора о принятой заявке — тоже основание). Решает
 * `GroupExclusionsDqs`. Записи нет — пустой ответ, не ошибка.
 */
export class ListGroupExclusionsUc extends UseCaseFromDef<
  typeof ListGroupExclusionsUcDef,
  StreamDeps,
  RecordBasis,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListGroupExclusionsUcDef, deps, module);
  }

  protected async load({ studentId }: Input) {
    return ok(await new GroupFactsCollector(this.resolve).ofRecord(studentId));
  }

  protected async execute(
    _: Input,
    { left, userRecords, facts }: RecordBasis,
    __: UnitOfWork,
  ) {
    return ok(new GroupExclusionsDqs(left, userRecords, facts).exclusions());
  }
}
