import {
  ListEnrollmentRequestsUcDef,
  type StreamAr,
  StreamErrors,
  StreamMembersDqs,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = { readonly stream: StreamAr };
type Input = ParsedInputOf<typeof ListEnrollmentRequestsUcDef>;

/**
 * Заявки и просьбы вернуться — `StreamMembersDqs.requests`: `requestedAt` —
 * момент подачи, `return` — только у просьбы.
 */
export class ListEnrollmentRequestsUc extends UseCaseFromDef<
  typeof ListEnrollmentRequestsUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListEnrollmentRequestsUcDef, deps, module);
  }

  /** Загруженное — контекст Policy `canManage`: поток. */
  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ stream });
  }

  protected async execute(
    { streamId }: Input,
    { stream }: Loaded,
    __: UnitOfWork,
  ) {
    const students = await this.resolve.students.findByStream(streamId);
    const requests = new StreamMembersDqs(stream, students)
      .requests()
      .map(({ student, requestedAt, isReturn }) => {
        const { uuid, userId } = student.view();
        const request = { studentId: uuid, userId, requestedAt };
        if (!isReturn) return request;
        const leftAt = student.endedAt() ?? requestedAt;
        const lastDecline = student.lastReturnDecline();
        return {
          ...request,
          return: {
            leftAt,
            ...(lastDecline === undefined ? {} : { lastDecline }),
          },
        };
      });
    return ok({ requests });
  }
}
