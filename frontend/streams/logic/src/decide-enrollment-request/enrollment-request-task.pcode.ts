import {
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import type { EnrollmentRequestTaskPlugDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { NO_NAME } from './enrollment-requests.scode';

type Plug = typeof EnrollmentRequestTaskPlugDef;

/**
 * Код заявки в идущий поток в «Моих задачах»: `refs` задачи — по схеме вида
 * заявки; заявка в списке ждущих потока (`listEnrollmentRequests` — чтение
 * ментора, то же, что у экрана заявки) — показ: поток и заявка, название
 * потока (`getStream`), имя подавшего (одно `getUsersByIds`; нет профиля или
 * отказ — «Студент», как у списка заявок); о ком — подавший, с какого
 * момента — подача. Дела нет — `refs` не по схеме, заявки нет в списке
 * (решена), отказ списка `ACCESS_DENIED` (не ментор — дело не ему),
 * `UNAUTHORIZED` (исполнитель без аккаунта — гость) или
 * `StreamErrors.NOT_FOUND`; прочий отказ списка и отказ `getStream` (поток
 * уже прочитан списком) — бросок: экран задач отказывает целиком. Решения —
 * поток и заявка показа, у «Отклонить» — причина из поля. Показ не зависит
 * от хозяина места: на уведомлении — тот же.
 *
 * @see ./enrollment-request-task.pcode.test.ts
 */
export class EnrollmentRequestTaskPlugCode extends PlugCode<Plug> {
  override readonly commands: PlugCommands<Plug> = {
    approve: ({ data }) => ({
      streamId: data.streamId,
      studentId: data.studentId,
    }),
    decline: ({ data, input }) => ({
      streamId: data.streamId,
      studentId: data.studentId,
      reason: input.reason,
    }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.enrollmentRequest, given.refs);
    if (!refs.success) return undefined;
    const { streamId, studentId, userId } = refs.output;
    const requests = await read(ListEnrollmentRequestsUcDef, { streamId });
    if (!requests.ok) {
      const { code } = requests.error;
      if (
        code === CoreErrors.ACCESS_DENIED.code ||
        code === CoreErrors.UNAUTHORIZED.code ||
        code === StreamErrors.NOT_FOUND.code
      ) {
        return undefined;
      }
      throw new Error(`enrollmentRequestTask: отказ чтения заявок ${code}`);
    }
    const request = requests.value.requests.find(
      (one) => one.studentId === studentId,
    );
    if (request === undefined) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `enrollmentRequestTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const user = users.ok
      ? users.value.find((one) => one.uuid === userId)
      : undefined;
    return {
      data: {
        streamId,
        studentId,
        name: user?.name ?? NO_NAME,
        streamTitle: stream.value.title,
      },
      take: { who: userId, since: request.requestedAt },
    };
  }
}
