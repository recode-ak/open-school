import {
  ListOwnStudentsUcDef,
  OwnStudentDqs,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Caller, ok } from 'dmg-core';
import { type UnitOfWork, UseCaseFromDef } from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

/**
 * Все записи вызывающего с потоками: порядок — `OwnStudentDqs.ordered()`
 * (живая первой, затем свежие сверху). Субъект — из вызова, `userId` во входе
 * нет. Запись без найденного потока остаётся, отдаётся без `stream`; ждущая
 * просьба вернуться — `returnAskedAt` (`StudentAr.pendingReturnAt`).
 */
export class ListOwnStudentsUc extends UseCaseFromDef<
  typeof ListOwnStudentsUcDef,
  StreamDeps,
  undefined,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListOwnStudentsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  /** Выход — `viewAt(now)` записи и потока (D-44); ничего не пишет. */
  protected async execute(
    _: unknown,
    __: undefined,
    ___: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    const students = await this.resolve.students.findByUser(
      this.subject(caller).uuid,
    );
    const own = new OwnStudentDqs(students).ordered();
    const items = await Promise.all(
      own.map(async (student) => {
        const view = student.viewAt(this.now());
        const stream = await this.resolve.streams.findById(view.streamId);
        const returnAskedAt = student.pendingReturnAt();
        return {
          student: view,
          stream: stream?.view(),
          ...(returnAskedAt === undefined ? {} : { returnAskedAt }),
        };
      }),
    );
    return ok(items);
  }
}
