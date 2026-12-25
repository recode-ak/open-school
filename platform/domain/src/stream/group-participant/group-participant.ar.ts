import {
  Aggregate,
  AggregateDef,
  type ErrorOf,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { JOIN_REQUEST_LINGER_MS } from '../student-group.const';
import { GroupParticipantErrors } from './group-participant.errors';
import { GroupParticipantEvents } from './group-participant.events';
import {
  type GroupJoinRequest,
  GroupParticipantState,
} from './group-participant.state';
import type {
  CreateGroupParticipant,
  JoinAdmissionOutcome,
} from './group-participant.types';

const { REQUEST_NOT_PENDING, NOT_OUTSIDER, HAS_BASIS } = GroupParticipantErrors;

/** Отказ заявки и решения об участнике без основания: конфликты состояния записи. */
type RequestReject = ErrorOf<typeof REQUEST_NOT_PENDING>;
type DecisionReject = ErrorOf<typeof NOT_OUTSIDER> | ErrorOf<typeof HAS_BASIS>;

export const GroupParticipantArDef = AggregateDef.define({
  name: 'group-participant',
  label: 'Участник группы студентов школы',
  description:
    'Участие человека в группе студентов школы: заявка на вход и вход без основания.',
  state: GroupParticipantState,
  events: GroupParticipantEvents,
  errors: GroupParticipantErrors,
});

/**
 * Агрегат участника группы студентов школы: запись на человека,
 * в ней заявка на вход и вход в обход. Оснований агрегат не знает — решение
 * «основание есть» приходит флагом `hasBasis` от DCS. Мутации, меняющие
 * состояние, отвечают `changed`, иначе `unchanged`: повтор сигнала не двигает
 * версию. Часы — параметр `at` (DOM-14).
 *
 * @see group-participant.ar.test.ts — переходы заявки, вход и выход из группы
 */
export class GroupParticipantAr extends Aggregate<
  typeof GroupParticipantArDef
> {
  private constructor(state: GroupParticipantState) {
    super(GroupParticipantArDef, state);
  }

  /**
   * Новая запись человека: ни заявки, ни входа нет, `createdAt = updatedAt =
   * at`, версия 0. `uuid` — из входа: id записи выводит прикладной слой
   * (ARC-02, D-69).
   */
  static create(
    { uuid, userId }: CreateGroupParticipant,
    at: Timestamp,
  ): Result<GroupParticipantAr, never> {
    const base = GroupParticipantAr.newState(uuid, at);
    return ok(new GroupParticipantAr({ ...base, userId }));
  }

  /** Восстановление из хранилища — запись разобрана `GroupParticipantArDef.state`. */
  static restore(snapshot: GroupParticipantState): GroupParticipantAr {
    return new GroupParticipantAr(snapshot);
  }

  // ── Вопросы ──

  /** Человек, к которому относится запись. */
  personId(): string {
    return this.state.userId;
  }

  /**
   * Заявка на вход: сам факт и статус. `undefined` — заявки не было. Форма
   * для экрана решения — плоская, без состояния записи (D-72).
   */
  joinRequest(): GroupJoinRequest | undefined {
    const request = this.state.request;
    return request === undefined
      ? undefined
      : {
          status: request.status,
          by: request.by,
          requestedAt: request.requestedAt,
          decidedAt: request.decidedAt,
        };
  }

  /**
   * Решение организатора — самостоятельное основание: он одобрил заявку
   * или оставил вошедшего без основания.
   */
  isAdmittedByOrganizer(): boolean {
    const request = this.state.request;
    const approved =
      request?.status === 'approved' && request.by === 'organizer';
    return approved || this.isKept();
  }

  /** Заявка ждёт решения организатора. */
  isJoinPending(): boolean {
    return this.state.request?.status === 'pending';
  }

  /** Заявка одобрена — повод пустить человека в группу. */
  isJoinApproved(): boolean {
    return this.state.request?.status === 'approved';
  }

  /** Заявка отклонена — повод убрать человека из ожидающих. */
  isJoinDeclined(): boolean {
    return this.state.request?.status === 'declined';
  }

  /** Вошёл в обход, о нём ещё не решали — не исключён и не оставлен. */
  isOutsider(): boolean {
    const outsider = this.state.outsider;
    return (
      outsider !== undefined &&
      outsider.excludedAt === undefined &&
      outsider.keptAt === undefined
    );
  }

  /** Вошедшего в обход организатор оставил — пока не выйдет из группы. */
  isKept(): boolean {
    return this.state.outsider?.keptAt !== undefined;
  }

  /** Постороннего исключили — повод вывести его из группы. */
  isExcluded(): boolean {
    const outsider = this.state.outsider;
    return outsider !== undefined && outsider.excludedAt !== undefined;
  }

  /** Когда человек вошёл в группу без основания; `undefined` — не входил. */
  outsiderSince(): Timestamp | undefined {
    return this.state.outsider?.since;
  }

  // ── Запись ──

  /**
   * Заявка на вход. Основание есть — заявка одобряется сама; у принятого
   * организатором `by` остаётся `organizer`: основание держится на его
   * решении. Ждущая заявка без основания не переписывается (`unchanged`),
   * решённая — перезаписывается новой.
   */
  requestJoin(
    hasBasis: boolean,
    at: Timestamp,
  ): Result<JoinAdmissionOutcome, never> {
    if (!hasBasis && this.isJoinPending()) return ok('unchanged');
    // `organizer` держится на одобренной организатором заявке; «оставлен»
    // (`keptAt`) живёт до выхода из группы и заявке не передаётся.
    const prev = this.state.request;
    const by =
      prev?.status === 'approved' && prev.by === 'organizer'
        ? 'organizer'
        : 'basis';
    return this.change(at, (draft, emit) => {
      draft.request = hasBasis
        ? { status: 'approved', by, requestedAt: at, decidedAt: at }
        : { status: 'pending', requestedAt: at };
      if (hasBasis) {
        emit(
          GroupParticipantEvents.joinApproved.make({
            participantId: this.uuid,
            by,
          }),
        );
      } else {
        emit(
          GroupParticipantEvents.joinRequested.make({
            participantId: this.uuid,
            userId: this.state.userId,
          }),
        );
      }
      return ok('changed');
    });
  }

  /**
   * Вступление в группу. Основания нет — вход в обход (`outsiderJoined`),
   * повтор при уже записанном входе — тишина. Основание появилось — вход
   * снимается без события: человек остаётся в группе по основанию.
   * Оставленный — тишина при любом основании: решение организатора не
   * стирается повтором сигнала входа.
   */
  noteJoined(
    hasBasis: boolean,
    at: Timestamp,
  ): Result<JoinAdmissionOutcome, never> {
    if (this.isKept()) return ok('unchanged');
    if (hasBasis) {
      if (this.state.outsider === undefined) return ok('unchanged');
      return this.change(at, (draft) => {
        delete draft.outsider;
        return ok('changed');
      });
    }
    if (this.isOutsider()) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.outsider = { since: at };
      emit(
        GroupParticipantEvents.outsiderJoined.make({
          participantId: this.uuid,
          userId: this.state.userId,
        }),
      );
      return ok('changed');
    });
  }

  /**
   * Сказать о задержке: ждущая заявка не моложе порога
   * (`JOIN_REQUEST_LINGER_MS`) и без пометки получает `lingerNoticedAt = at` и
   * событие `joinRequestLingered`. Иначе (заявки нет, решена, уже сказано,
   * рано) — `unchanged`. Один раз на заявку; повторная заявка начинает отсчёт
   * заново.
   */
  noticeLinger(at: Timestamp): Result<JoinAdmissionOutcome, never> {
    const request = this.state.request;
    if (request?.status !== 'pending') return ok('unchanged');
    if (request.lingerNoticedAt !== undefined) return ok('unchanged');
    if (at - request.requestedAt < JOIN_REQUEST_LINGER_MS)
      return ok('unchanged');
    return this.change(at, (draft, emit) => {
      if (draft.request !== undefined) draft.request.lingerNoticedAt = at;
      emit(
        GroupParticipantEvents.joinRequestLingered.make({
          participantId: this.uuid,
          userId: this.state.userId,
        }),
      );
      return ok('changed');
    });
  }

  /** Организатор одобрил ждущую заявку; иначе заявка уже решена. */
  approve(at: Timestamp): Result<void, RequestReject> {
    const request = this.state.request;
    if (request?.status !== 'pending') return REQUEST_NOT_PENDING.err();
    return this.change(at, (draft, emit) => {
      draft.request = {
        status: 'approved',
        by: 'organizer',
        requestedAt: request.requestedAt,
        decidedAt: at,
      };
      emit(
        GroupParticipantEvents.joinApproved.make({
          participantId: this.uuid,
          by: 'organizer',
          userId: this.state.userId,
        }),
      );
      return ok();
    });
  }

  /**
   * Организатор отклонил ждущую заявку, возможно со словом для человека;
   * иначе заявка уже решена. Слово пишется, только если оно есть.
   */
  decline(
    note: string | undefined,
    at: Timestamp,
  ): Result<void, RequestReject> {
    const request = this.state.request;
    if (request?.status !== 'pending') return REQUEST_NOT_PENDING.err();
    return this.change(at, (draft, emit) => {
      draft.request = {
        status: 'declined',
        requestedAt: request.requestedAt,
        decidedAt: at,
        ...(note ? { note } : {}),
      };
      emit(
        GroupParticipantEvents.joinDeclined.make({
          participantId: this.uuid,
          userId: this.state.userId,
          ...(note ? { note } : {}),
        }),
      );
      return ok();
    });
  }

  /**
   * Исключение вошедшего в обход, возможно со словом организатора для
   * человека: `excludedAt = at`, прежний `since` сохраняется. Слово пишется,
   * только если оно есть. Основание появилось — исключать нечего
   * (`HAS_BASIS`); исключать можно только того, о ком ещё не решали
   * (`NOT_OUTSIDER` — раньше).
   */
  exclude(
    hasBasis: boolean,
    note: string | undefined,
    at: Timestamp,
  ): Result<void, DecisionReject> {
    const outsider = this.state.outsider;
    if (outsider === undefined || !this.isOutsider()) return NOT_OUTSIDER.err();
    if (hasBasis) return HAS_BASIS.err();
    return this.change(at, (draft, emit) => {
      draft.outsider = {
        since: outsider.since,
        excludedAt: at,
        ...(note ? { note } : {}),
      };
      emit(
        GroupParticipantEvents.outsiderExcluded.make({
          participantId: this.uuid,
          userId: this.state.userId,
          ...(note ? { note } : {}),
        }),
      );
      return ok();
    });
  }

  /**
   * Организатор оставил вошедшего в обход: `keptAt = at`, прежний `since`
   * сохраняется; решение организатора становится основанием. Отказы и их
   * порядок — как у `exclude`.
   */
  keep(hasBasis: boolean, at: Timestamp): Result<void, DecisionReject> {
    const outsider = this.state.outsider;
    if (outsider === undefined || !this.isOutsider()) return NOT_OUTSIDER.err();
    if (hasBasis) return HAS_BASIS.err();
    return this.change(at, (draft, emit) => {
      draft.outsider = { since: outsider.since, keptAt: at };
      emit(
        GroupParticipantEvents.outsiderKept.make({ participantId: this.uuid }),
      );
      return ok();
    });
  }

  /**
   * Выход из группы: вход в обход снимается вместе с решением по нему.
   * Событие `outsiderLeft` — только у участника, о котором не решали:
   * у исключённого и оставленного задача уже закрыта решением. Вошедший снова
   * будет без основания.
   */
  noteLeft(at: Timestamp): Result<JoinAdmissionOutcome, never> {
    if (this.state.outsider === undefined) return ok('unchanged');
    const undecided = this.isOutsider();
    return this.change(at, (draft, emit) => {
      delete draft.outsider;
      if (undecided) {
        emit(
          GroupParticipantEvents.outsiderLeft.make({
            participantId: this.uuid,
            userId: this.state.userId,
          }),
        );
      }
      return ok('changed');
    });
  }
}
