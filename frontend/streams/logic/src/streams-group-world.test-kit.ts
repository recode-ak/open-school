import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import {
  ApproveJoinRequestUcDef,
  DeclineJoinRequestUcDef,
  ExcludeOutsiderUcDef,
  GetGroupJoinRequestUcDef,
  GroupParticipantErrors,
  KeepOutsiderUcDef,
  ListGroupOutsidersUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import { userOf } from '@o-scl/fe-app/testing';
import { ok } from 'dmg-core';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { refuse, StreamsWorld } from './streams-world.test-kit';

// Мир потоков для экранов организатора группы студентов: к миру
// добавлены ответы заявки и «Участников без основания». Мир ведёт состояние
// по минимуму домена — решённая заявка не решается второй раз
// (`REQUEST_NOT_PENDING`), строка списка исчезает после исключения и после
// «Оставить», исчезнувшая
// строка отвечает `NOT_OUTSIDER`, а участник, у которого появилось основание,
// — `HAS_BASIS` (и строка тоже исчезает: список пересчитан). Правила самого
// домена тест не пересчитывает. Профили людей — `withPerson`; кого нет —
// тот без профиля. Закрытая личка — отдельно от профиля, `withClosedChannel`.
// Имена вымышленные. Отдельно от `StreamsWorld`, чтобы
// остальные экраны потоков не зависели от этих чтений.

/** Организатор школы — зритель экранов группы студентов. */
export const ORGANIZER = '00000000-0000-4000-8000-0000000a0006';

/** Заявка мира: участник `PARTICIPANT`, подавший `APPLICANT`. */
export const PARTICIPANT = '00000000-0000-4000-8000-0000000f0001';
export const APPLICANT = '00000000-0000-4000-8000-0000000a0007';
export const APPLICANT_NAME = 'Иван Петров';
export const APPLICANT_NICK = 'ivan';

/** Подана 02.12.2026 в 09:35 UTC — в зоне школы (Asia/Oral, UTC+5) 14:35. */
export const REQUESTED_AT = Date.UTC(2026, 11, 2, 9, 35);

/** Посторонние в группе: участник, человек и время входа. */
export const OUTSIDER_ONE = {
  participantId: '00000000-0000-4000-8000-0000000f0002',
  userId: '00000000-0000-4000-8000-0000000a0008',
  since: Date.UTC(2026, 11, 2, 9, 35),
} as const;
export const OUTSIDER_TWO = {
  participantId: '00000000-0000-4000-8000-0000000f0003',
  userId: '00000000-0000-4000-8000-0000000a0009',
  since: Date.UTC(2026, 11, 3, 4, 10),
} as const;
export const OUTSIDER_ONE_NAME = 'Аскар Жумабаев';
export const OUTSIDER_ONE_NICK = 'askar_zh';
export const OUTSIDER_TWO_NAME = 'Айгерим Нурлан';

/** Статус заявки в ответе `getGroupJoinRequest`. */
export type RequestStatus = 'pending' | 'approved' | 'declined';

/** Заявка мира: адрес, человек, статус и момент подачи. */
export type RequestSeed = {
  participantId: string;
  userId: string;
  status: RequestStatus;
  requestedAt: number;
};

/** Строка «Участников без основания» в ответе `listGroupOutsiders`. */
export type OutsiderSeed = {
  readonly participantId: string;
  readonly userId: string;
  readonly since: number;
};

/** Профиль человека мира; ник и закрытая личка — отдельно: `withNick`, `withClosedChannel`. */
export type PersonSeed = {
  readonly name: string;
};

const T0 = Date.UTC(2026, 7, 26, 10);

/** Запись профиля человека мира: так её отдаёт `getUsersByIds`. */
export const profileOf = (userId: string, person: PersonSeed): UserView =>
  userOf({ uuid: userId, name: person.name, createdAt: T0 });

export class GroupWorld extends StreamsWorld {
  /** Заявка мира; нет — `getGroupJoinRequest` отказывает `NOT_FOUND`. */
  request: RequestSeed | undefined;
  /** Строки списка «Участники без основания» в порядке ответа. */
  outsiders: readonly OutsiderSeed[] = [];
  /** Участники, у которых появилось основание: решение по ним отказывает `HAS_BASIS`. */
  readonly basisHolders = new Set<string>();
  /** Люди с профилем; прочие — без профиля. */
  private readonly people = new Map<string, PersonSeed>();
  /** Люди, у которых личка бота закрыта. */
  private readonly closedChannels = new Set<string>();

  /** Заявка `PARTICIPANT` от `APPLICANT`: по умолчанию ждёт решения, подана в `REQUESTED_AT`. */
  withRequest(extra: Partial<RequestSeed> = {}): this {
    this.request = {
      participantId: PARTICIPANT,
      userId: APPLICANT,
      status: 'pending',
      requestedAt: REQUESTED_AT,
      ...extra,
    };
    return this;
  }

  /** Заявку уже решил другой организатор: статус сменился, пока экран был открыт. */
  settle(status: 'approved' | 'declined'): this {
    if (this.request !== undefined) this.request.status = status;
    return this;
  }

  /** Заявки больше нет: запись участника исчезла, пока экран был открыт. */
  vanish(): this {
    this.request = undefined;
    return this;
  }

  /** Посторонние списка: строки в том порядке, в каком их отдаёт домен. */
  withOutsiders(...rows: readonly OutsiderSeed[]): this {
    this.outsiders = rows;
    return this;
  }

  /** Профиль человека и его ник; без профиля `getUsersByIds` его не находит. */
  withPerson(userId: string, name: string, nick?: string): this {
    this.people.set(userId, { name });
    return nick === undefined ? this : this.withNick(userId, nick);
  }

  /** Личка бота у человека закрыта: он есть в ответе `listClosedChannels`. */
  withClosedChannel(userId: string): this {
    this.closedChannels.add(userId);
    return this;
  }

  /** Участник получил основание: решение по нему отказывает `HAS_BASIS`. */
  withBasis(participantId: string): this {
    this.basisHolders.add(participantId);
    return this;
  }

  override kit(): RuntimeKit {
    const kit = super.kit();
    this.answerProfiles(kit);
    this.answerRequest(kit);
    this.answerOutsiders(kit);
    return kit;
  }

  private answerProfiles(kit: RuntimeKit): void {
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return this.found(
        ids.flatMap((id) => {
          const person = this.people.get(id);
          return person === undefined ? [] : [profileOf(id, person)];
        }),
      );
    });
    kit.ucs.answer(ListClosedChannelsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return ok({ userIds: ids.filter((id) => this.closedChannels.has(id)) });
    });
  }

  /** Заявка: чтение и два решения; решённую второй раз решить нельзя. */
  private answerRequest(kit: RuntimeKit): void {
    kit.ucs.answer(GetGroupJoinRequestUcDef, (call) => {
      const missing = this.missing(call);
      if (missing !== undefined) return missing;
      const { userId, status, requestedAt } = this.request as RequestSeed;
      return ok({ userId, status, requestedAt });
    });
    const decide = (status: 'approved' | 'declined') => (call: Call) => {
      const missing = this.missing(call);
      if (missing !== undefined) return missing;
      const request = this.request as RequestSeed;
      if (request.status !== 'pending') {
        return refuse(GroupParticipantErrors.REQUEST_NOT_PENDING.make());
      }
      request.status = status;
      return ok({});
    };
    kit.ucs.answer(ApproveJoinRequestUcDef, decide('approved'));
    kit.ucs.answer(DeclineJoinRequestUcDef, decide('declined'));
  }

  /** Отказ `NOT_FOUND`, если заявки нет или адрес чужой; иначе `undefined`. */
  private missing(call: Call) {
    const id = (call.input as { participantId: string }).participantId;
    if (this.request === undefined || this.request.participantId !== id) {
      return refuse(
        GroupParticipantErrors.NOT_FOUND.make({ participantId: id }),
      );
    }
    return undefined;
  }

  /** Список и два решения: исключённый, оставленный и получивший основание уходят из списка. */
  private answerOutsiders(kit: RuntimeKit): void {
    kit.ucs.answer(ListGroupOutsidersUcDef, () =>
      ok(
        this.outsiders.map((row) => ({
          key: row.participantId,
          userId: row.userId,
          since: row.since,
        })),
      ),
    );
    const decide = (call: Call) => {
      const id = (call.input as { participantId: string }).participantId;
      if (!this.outsiders.some((row) => row.participantId === id)) {
        return refuse(GroupParticipantErrors.NOT_OUTSIDER.make());
      }
      this.outsiders = this.outsiders.filter((row) => row.participantId !== id);
      if (this.basisHolders.has(id)) {
        return refuse(GroupParticipantErrors.HAS_BASIS.make());
      }
      return ok({});
    };
    kit.ucs.answer(ExcludeOutsiderUcDef, decide);
    kit.ucs.answer(KeepOutsiderUcDef, decide);
  }
}

type Call = { readonly input: unknown };
