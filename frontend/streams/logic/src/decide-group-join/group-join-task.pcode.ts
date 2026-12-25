import {
  GetGroupJoinRequestUcDef,
  GroupParticipantErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { People } from '@o-scl/fe-app';
import type { GroupJoinTaskPlugDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { GroupMemberName } from '../shared/group-member-name';

type Plug = typeof GroupJoinTaskPlugDef;

/**
 * Код заявки в группу в «Моих задачах»: `refs` задачи — по схеме вида заявки;
 * заявка ждёт (`getGroupJoinRequest`, статус `pending`) — показ: участник и
 * имя подавшего (одно `getUsersByIds`; нет профиля или отказ — «без имени»),
 * о ком — подавший, с какого момента — подача. Задачи нет — `refs` не по
 * схеме, заявка не ждёт, отказ `NOT_FOUND`, `ACCESS_DENIED` (организатор
 * потерял право — задача не ему) или `UNAUTHORIZED` (исполнитель без аккаунта —
 * гость); прочий отказ — бросок: экран задач отказывает целиком. Решения — участник показа, у «Отклонить» — слово
 * организатора, если введено.
 *
 * @see ./group-join-task.pcode.test.ts
 */
export class GroupJoinTaskPlugCode extends PlugCode<Plug> {
  override readonly commands: PlugCommands<Plug> = {
    approve: ({ data }) => ({ participantId: data.participantId }),
    decline: ({ data, input }) => ({
      participantId: data.participantId,
      ...(input.note === undefined ? {} : { note: input.note }),
    }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.groupJoinRequest, given.refs);
    if (!refs.success) return undefined;
    const { participantId, userId } = refs.output;
    const request = await read(GetGroupJoinRequestUcDef, { participantId });
    if (!request.ok) {
      const { code } = request.error;
      if (
        code === GroupParticipantErrors.NOT_FOUND.code ||
        code === CoreErrors.ACCESS_DENIED.code ||
        code === CoreErrors.UNAUTHORIZED.code
      ) {
        return undefined;
      }
      throw new Error(`groupJoinTask: отказ чтения заявки ${code}`);
    }
    if (request.value.status !== 'pending') return undefined;
    const people = await People.readOrNone(read, [userId]);
    return {
      data: { participantId, name: GroupMemberName.of(people.nameOf(userId)) },
      take: { who: userId, since: request.value.requestedAt },
    };
  }
}
