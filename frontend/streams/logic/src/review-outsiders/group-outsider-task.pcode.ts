import {
  GetGroupOutsiderUcDef,
  GroupParticipantErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { People, ServiceSilent } from '@o-scl/fe-app';
import {
  GroupOutsidersScreenDef,
  type GroupOutsiderTaskPlugDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { GroupMemberName } from '../shared/group-member-name';

type Plug = typeof GroupOutsiderTaskPlugDef;

/**
 * Код участника без основания в «Моих задачах»: `refs` задачи — по схеме
 * вида участника; участник в списке (`getGroupOutsider`, статус `listed`) —
 * показ: участник и имя (одно `getUsersByIds`; нет профиля или отказ — «без
 * имени»), о ком — участник, с какого момента — вход в группу. Задачи нет —
 * `refs` не по схеме, участник не в списке, отказ `NOT_FOUND`,
 * `ACCESS_DENIED` или `UNAUTHORIZED` (исполнитель без аккаунта — гость);
 * прочий отказ — бросок: экран задач отказывает целиком.
 * Решения — участник показа, у «Исключить» — слово организатора, если
 * введено; «📋 Весь список» — экран «Участники без основания».
 *
 * @see ./group-outsider-task.pcode.test.ts
 */
export class GroupOutsiderTaskPlugCode extends PlugCode<Plug> {
  override readonly commands: PlugCommands<Plug> = {
    exclude: ({ data, input }) => ({
      participantId: data.participantId,
      ...(input.note === undefined ? {} : { note: input.note }),
    }),
    keep: ({ data }) => ({ participantId: data.participantId }),
  };

  override readonly go: Partial<PlugGoes<Plug>> = {
    list: () => GroupOutsidersScreenDef.at({}),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.groupOutsider, given.refs);
    if (!refs.success) return undefined;
    const { participantId, userId } = refs.output;
    const outsider = await read(GetGroupOutsiderUcDef, { participantId });
    if (!outsider.ok) {
      const { code } = outsider.error;
      if (
        code === GroupParticipantErrors.NOT_FOUND.code ||
        code === CoreErrors.ACCESS_DENIED.code ||
        code === CoreErrors.UNAUTHORIZED.code
      ) {
        return undefined;
      }
      throw ServiceSilent.faultOf(
        outsider.error,
        'groupOutsiderTask: отказ чтения участника',
      );
    }
    const { status, since } = outsider.value;
    if (status !== 'listed') return undefined;
    const people = await People.readOrNone(read, [userId]);
    return {
      data: { participantId, name: GroupMemberName.of(people.nameOf(userId)) },
      take: { who: userId, ...(since === undefined ? {} : { since }) },
    };
  }
}
