import {
  ReviewCampaignAr,
  ReviewCampaignRules,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import type {
  StreamMembersView,
  StudyEnding,
} from '@o-scl/domain/stream/contract';
import { type DomainError, ok, type Result, type Timestamp } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { ReviewCampaignRepo } from './review-campaign.repo';

/**
 * Что вышло с окном: открыто; такое уже есть; ушедший уже вернулся или записан
 * снова; потока больше нет — адресатов взять не из чего.
 */
export type FateWindowResult = 'opened' | 'exists' | 'returned' | 'no_stream';

/** Чем открывает операция: её хранилище, её вызов потока, её часы. */
type Port = {
  readonly campaigns: ReviewCampaignRepo;
  members(streamId: string): Promise<Result<StreamMembersView, DomainError>>;
  now(): Timestamp;
};

/**
 * Окно отзывов о судьбе студента — одно правило на реакцию, которая открывает
 * его сразу, и на задание, которое открывает пропущенное. Ключ окна — поток,
 * студент и вид судьбы; занят — окна нет, и поток не спрашивают. Исход,
 * адресатов и снимок «как кончилась учёба» считает `StudentFateDqs`. Реакция и
 * задание встретились — запись одна: вторую отвергает хранилище.
 */
export class FateWindow {
  /** Строка журнала о `no_stream`: пишет операция, задание — один раз. */
  static readonly NO_STREAM = 'Состав потока недоступен — кампания не создана';

  constructor(private readonly port: Port) {}

  async open(
    ending: StudyEnding,
    uow: UnitOfWork,
  ): Promise<Result<FateWindowResult, DomainError>> {
    const { campaigns } = this.port;
    const key = StudentFateDqs.keyOf(ending);
    const { scopeId, subjectId, fateKind } = key;
    const existing = await campaigns.findByFate(scopeId, subjectId, fateKind);
    const unique = ReviewCampaignRules.rules.unique.check({
      ...key,
      campaigns: existing ? [existing] : [],
    });
    if (!unique.ok) return ok('exists');

    const members = await this.port.members(scopeId);
    if (!members.ok) return members;
    if (!members.value) return ok('no_stream');

    const fates = new StudentFateDqs(members.value);
    if (ending.kind === 'abandoned' && !fates.stillLeft(ending)) {
      return ok('returned');
    }
    const { outcome, participantIds, moduleOutcome, leftBy } = fates.of(ending);
    const created = ReviewCampaignAr.create(
      {
        uuid: crypto.randomUUID(),
        scopeId,
        subjectId,
        mentorId: members.value.mentorId,
        subjectOutcome: outcome,
        participantIds,
        moduleOutcome,
        leftBy,
      },
      this.port.now(),
    );
    if (!created.ok) return created;
    uow.register(created.value, campaigns);
    return ok('opened');
  }
}
