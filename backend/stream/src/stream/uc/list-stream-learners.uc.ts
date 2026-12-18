import {
  ListStreamLearnersUcDef,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof ListStreamLearnersUcDef>;
type Loaded = { readonly students: readonly StudentAr[] };

/**
 * Учащиеся потока — query получателей сообщения о старте: записи потока,
 * которые учатся (`StudentAr.isLearning`), `userId` без повторов. Зовёт
 * система без субъекта; ничего не пишет.
 */
export class ListStreamLearnersUc extends UseCaseFromDef<
  typeof ListStreamLearnersUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListStreamLearnersUcDef, deps, module);
  }

  protected async load({ streamId }: Input) {
    return ok({ students: await this.resolve.students.findByStream(streamId) });
  }

  protected async execute(_: Input, { students }: Loaded, __: UnitOfWork) {
    const userIds = new Set(
      students
        .filter((student) => student.isLearning())
        .map((student) => student.view().userId),
    );
    return ok([...userIds].map((userId) => ({ userId })));
  }
}
