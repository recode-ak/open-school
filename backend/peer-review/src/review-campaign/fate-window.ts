import {
  type FateKey,
  ReviewCampaignAr,
  ReviewCampaignRules,
  ReviewCampaignTasks,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import type { AppTask } from '@o-scl/domain/projects/contract';
import type {
  StreamMembersView,
  StudyEnding,
} from '@o-scl/domain/stream/contract';
import { type DomainError, ok, type Result, type Timestamp } from 'dmg-core';
import type { UnitOfWork } from 'dmg-core/app';
import type { ReviewCampaignRepo } from './review-campaign.repo';

/**
 * Что вышло с окном: открыто; такое уже есть; ушедший уже вернулся или записан
 * снова; потока больше нет — адресатов взять не из чего; поток уже завершён —
 * полис закрыт, дел в нём не открыть, и окна не будет.
 */
export type FateWindowResult =
  | 'opened'
  | 'exists'
  | 'returned'
  | 'no_stream'
  | 'closed';

/** Чем открывает операция: её хранилище, её вызовы потока и polis, её часы. */
type Port = {
  readonly campaigns: ReviewCampaignRepo;
  members(streamId: string): Promise<Result<StreamMembersView, DomainError>>;
  openTask(task: AppTask): Promise<Result<unknown, DomainError>>;
  polisOf(streamId: string): string;
  windowId(key: FateKey): string;
  now(): Timestamp;
};

/**
 * Окно отзывов о судьбе студента — одно правило на реакцию, которая открывает
 * его сразу, и на задание, которое открывает пропущенное. Ключ окна — поток,
 * студент и вид судьбы; занят — окна нет, и поток не спрашивают. Исход,
 * адресатов и снимок «как кончилась учёба» считает `StudentFateDqs`. Сначала
 * два дела в polis, потом окно: он молчит — окна нет. Id окна выведен из ключа,
 * поэтому повтор находит те же дела, а не заводит вторые.
 */
export class FateWindow {
  /** Строка журнала о `no_stream`: пишет операция, задание — один раз. */
  static readonly NO_STREAM = 'Состав потока недоступен — кампания не создана';
  /** Строка журнала о `closed`: пишет реакция. */
  static readonly CLOSED = 'Поток уже завершён — окно отзывов не открыть';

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
    const now = this.port.now();
    const created = ReviewCampaignAr.create(
      {
        uuid: this.port.windowId(key),
        scopeId,
        subjectId,
        mentorId: members.value.mentorId,
        subjectOutcome: outcome,
        participantIds,
        moduleOutcome,
        leftBy,
      },
      now,
    );
    if (!created.ok) return created;
    const polisId = this.port.polisOf(scopeId);
    const rule = new ReviewCampaignTasks(created.value, polisId);
    for (const task of rule.waiting([], now)) {
      const res = await this.port.openTask(task);
      if (res.ok) continue;
      return res.error.code === PolisErrors.CLOSED.code ? ok('closed') : res;
    }
    uow.register(created.value, campaigns);
    return ok('opened');
  }
}
