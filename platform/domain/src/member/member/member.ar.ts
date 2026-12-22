import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import * as v from 'valibot';
import { DirectChannel } from './direct-channel';
import { MemberErrors } from './member.errors';
import {
  type MemberDirectChannel,
  type MemberRole,
  MemberState,
} from './member.state';

/**
 * Def агрегата участника: жизненного цикла нет, событий нет (потребителей
 * нет, MAN-06).
 */
export const MemberArDef = AggregateDef.define({
  name: 'member',
  label: 'Участник',
  description:
    'Что Open School знает о человеке сверх общего: роли платформы и личка бота. Одна запись на человека, заводит её первая команда.',
  state: MemberState,
  events: {},
  errors: MemberErrors,
});

/** Участник наружу — системе и администратору: без дат и версии записи. */
export const MemberView = v.pick(MemberState, [
  'uuid',
  'roles',
  'directChannel',
]);

export type MemberView = v.InferOutput<typeof MemberView>;

/** Вход создания: uuid записи — uuid человека. */
export type CreateMember = {
  readonly uuid: string;
};

/**
 * Агрегат участника Open School. Записи нет — то же, что новая: ролей нет,
 * личка неизвестна.
 */
export class MemberAr extends Aggregate<typeof MemberArDef, MemberView> {
  private constructor(state: MemberState) {
    super(MemberArDef, state);
  }

  /** Новый участник: ролей нет, личка неизвестна. */
  static create(
    { uuid }: CreateMember,
    at: Timestamp,
  ): Result<MemberAr, never> {
    return ok(new MemberAr({ ...MemberAr.newState(uuid, at), roles: [] }));
  }

  /** Восстановление из хранилища — запись разобрана `MemberArDef.state`. */
  static restore(snapshot: MemberState): MemberAr {
    return new MemberAr(snapshot);
  }

  // ── Вопросы ──

  /** Можно ли писать человеку в личку бота. */
  isDirectChannelReachable(): boolean {
    return !new DirectChannel(this.state.directChannel).isClosed();
  }

  /** Собирается явно, `directChannel` — только если известен. */
  override view(): MemberView {
    const { uuid, roles, directChannel } = this.state;
    return {
      uuid,
      roles: [...roles],
      ...(directChannel === undefined ? {} : { directChannel }),
    };
  }

  // ── Мутации ──

  /** Признак лички от самого человека; тот же — без изменений. */
  setDirectChannel(
    channel: MemberDirectChannel,
    at: Timestamp,
  ): Result<void, never> {
    if (this.state.directChannel === channel) return ok();
    return this.change(at, (draft) => {
      draft.directChannel = channel;
      return ok();
    });
  }

  /** Выдача роли; роль уже есть — без изменений. */
  grantRole(role: MemberRole, at: Timestamp): Result<void, never> {
    if (this.hasRole(role)) return ok();
    return this.change(at, (draft) => {
      draft.roles.push(role);
      return ok();
    });
  }

  /** Снятие роли; роли нет — без изменений. Список может остаться пустым. */
  revokeRole(role: MemberRole, at: Timestamp): Result<void, never> {
    if (!this.hasRole(role)) return ok();
    return this.change(at, (draft) => {
      draft.roles = draft.roles.filter((mine) => mine !== role);
      return ok();
    });
  }

  private hasRole(role: MemberRole): boolean {
    return this.state.roles.includes(role);
  }
}
