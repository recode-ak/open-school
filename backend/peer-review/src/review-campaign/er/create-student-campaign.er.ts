import {
  CreateStudentCampaignErDef,
  type FateKind,
  type PeerReviewModuleDef,
  ReviewCampaignAr,
  ReviewCampaignRules,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import {
  GetStreamMembersUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Def = typeof CreateStudentCampaignErDef;

/**
 * Создание кампании по судьбе студента: кампания ключа (поток, студент, вид
 * судьбы) уже есть — успех без записи (идемпотентность); состав потока
 * недоступен — предупреждение и выход без кампании; запись ухода в составе
 * уже не «ушёл» (записался снова в наборе, возвращён) — успех без записи. Исход, адресатов и снимок
 * «как кончилась учёба» считает `StudentFateDqs`, кампанию создаёт
 * `ReviewCampaignAr.create`.
 */
export class CreateStudentCampaignEr extends ReactionFromDef<
  Def,
  PeerReviewDeps
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CreateStudentCampaignErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const scopeId = event.payload.streamId;
    const subjectId = event.payload.userId;
    const isCompleted = event.name === StudentEvents.completed.name;
    const fateKind: FateKind = isCompleted ? 'completed' : 'left';
    const { campaigns } = this.resolve;

    // Идемпотентность до чтения состава потока: повтор события не зовёт
    // `stream`. Правило `unique` отказывает — это успех, не ошибка.
    const existing = await campaigns.findByFate(scopeId, subjectId, fateKind);
    const unique = ReviewCampaignRules.rules.unique.check({
      scopeId,
      subjectId,
      fateKind,
      campaigns: existing ? [existing] : [],
    });
    if (!unique.ok) return ok();

    const members = await this.call(
      GetStreamMembersUcDef,
      { streamId: scopeId },
      caller,
      trace,
    );
    if (!members.ok) return members;
    if (!members.value) {
      this.resolve.app.logger.warn(
        this.def.name,
        'Состав потока недоступен — кампания не создана',
        { scopeId, subjectId },
      );
      return ok();
    }

    const fates = new StudentFateDqs(members.value);
    // Ушедший уже записался снова или возвращён — окна «ушёл» нет (гонка
    // реакций: событие возврата обогнало это).
    if (!isCompleted && !fates.stillLeft(event.payload)) return ok();
    const fate = isCompleted
      ? fates.forCompleted(event.payload)
      : fates.forAbandoned(event.payload);

    const created = ReviewCampaignAr.create(
      {
        uuid: crypto.randomUUID(),
        scopeId,
        subjectId,
        mentorId: members.value.mentorId,
        subjectOutcome: fate.outcome,
        participantIds: fate.participantIds,
        moduleOutcome: fate.moduleOutcome,
        leftBy: fate.leftBy,
      },
      this.now(),
    );
    if (!created.ok) return created;
    uow.register(created.value, campaigns);
    return ok();
  }
}
