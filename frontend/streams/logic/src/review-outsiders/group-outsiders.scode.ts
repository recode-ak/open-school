import {
  GroupParticipantErrors,
  ListGroupOutsidersUcDef,
} from '@o-scl/domain/stream/contract';
import { ClosedChannels, People, RowLabel } from '@o-scl/fe-app';
import { GroupOutsidersScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import { GroupMemberName } from '../shared/group-member-name';

type Outsiders = typeof GroupOutsidersScreenDef;

const ROW_PREFIX = '🚪 Исключить: ';
/** Подпись второй кнопки пары: имя — один раз, на «Исключить». */
const KEEP_LABEL = '✅ Оставить';

type Notes = typeof GroupOutsidersScreenDef.notes;

/** Шаг решения по строке: что знает о нажатом — вход и показанные данные. */
type Pressed = {
  readonly input: { readonly participantId: string };
  readonly data: DataOf<Outsiders>;
};

// Свободные функции шагов — как `whileListed` ниже: поле `actions` кода экрана
// инициализируется до тела класса и получает готовые объекты шагов; состояния
// у них нет, класс-обёртка ничего не добавил бы.

/** Имя человека нажатой строки — из показанного списка, без чтения. */
const nameOf = ({ input, data }: Pressed): string =>
  GroupMemberName.of(
    data.outsiders.find((row) => row.participantId === input.participantId)
      ?.name,
  );

/**
 * Решение по строке: список перечитывается, заметка — что сделано и с кем;
 * отказ «решать уже не нужно» — заметка по коду отказа.
 */
const decide = (note: Notes['excluded'] | Notes['kept']) => ({
  command: ({ input }: Pressed) => ({ participantId: input.participantId }),
  done: (pressed: Pressed) => ({
    to: GroupOutsidersScreenDef.at({}),
    note: note.with({ name: nameOf(pressed) }),
  }),
  caught: (pressed: Pressed, error: DomainError) => ({
    to: GroupOutsidersScreenDef.at({}),
    note: alreadyNote(error).with({ name: nameOf(pressed) }),
  }),
});

/** Заметка «решать уже не нужно» по коду перехваченного отказа. */
const alreadyNote = (error: DomainError) => {
  const { notes } = GroupOutsidersScreenDef;
  if (error.code === GroupParticipantErrors.HAS_BASIS.code) {
    return notes.hasBasis;
  }
  if (error.code === GroupParticipantErrors.NOT_FOUND.code) {
    return notes.notFound;
  }
  return notes.notOutsider;
};

/** Действие строки видно, пока список не пуст. */
const whileListed = ({ data }: { readonly data: DataOf<Outsiders> }) =>
  data.outsiders.length === 0 ? Availability.hidden() : Availability.yes();

/**
 * Код экрана «Участники без основания»: строки — из `ListGroupOutsidersUcDef`
 * в порядке домена, имя и ник — одним чтением `People` (отказ или нет
 * профиля — строка без имени и ника). `directClosed` строки — личный чат с ботом закрыт, `ClosedChannels`
 * (отказ — без пометок); профиля нет — `false`. «Исключить» и «Оставить» —
 * пара у строки, берут участника из строки; после решения список
 * перечитывается с заметкой и именем; `NOT_OUTSIDER`, `HAS_BASIS` и
 * `NOT_FOUND` перехвачены — у каждого своя заметка «решать уже не нужно».
 * Основания и право считает домен.
 *
 * @see ./group-outsiders.scode.test.ts
 */
export class GroupOutsidersScreenCode extends ScreenCode<Outsiders> {
  override readonly actions: Partial<ActionSteps<Outsiders>> = {
    exclude: decide(GroupOutsidersScreenDef.notes.excluded),
    keep: decide(GroupOutsidersScreenDef.notes.kept),
  };

  override readonly availability: Partial<AvailabilityFns<Outsiders>> = {
    exclude: whileListed,
    keep: whileListed,
  };

  override async load({
    read,
  }: LoadContext<Outsiders>): Promise<Result<DataOf<Outsiders>, DomainError>> {
    const list = await read(ListGroupOutsidersUcDef, {});
    if (!list.ok) return list;
    if (list.value.length === 0) return ok({ outsiders: [] });
    const userIds = list.value.map((row) => row.userId);
    const [people, closed] = await Promise.all([
      People.readOrNone(read, userIds),
      ClosedChannels.read(read, userIds),
    ]);
    const rows = list.value.map((row) => ({
      row,
      user: people.contactOf(row.userId),
    }));
    return ok({
      outsiders: rows.map(({ row, user }) => ({
        participantId: row.key,
        label: RowLabel.fit(`${ROW_PREFIX}${GroupMemberName.of(user?.name)}`),
        ...(user === undefined ? {} : { name: user.name }),
        ...(user?.nick === undefined ? {} : { nick: user.nick }),
        since: row.since,
        directClosed: user !== undefined && closed.has(row.userId),
        keepLabel: KEEP_LABEL,
      })),
    });
  }
}
