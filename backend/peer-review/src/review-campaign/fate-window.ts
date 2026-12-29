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
import {
  CoreErrors,
  type DomainError,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { Logger, UnitOfWork } from 'dmg-core/app';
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
  /** Журнал и имя операции в нём. */
  readonly logger: Logger;
  readonly name: string;
};

/**
 * Окно отзывов о судьбе студента — одно правило на реакцию, которая открывает
 * его сразу, и на задание, которое открывает пропущенное. Ключ окна — поток,
 * студент и вид судьбы; занят — окна нет, и поток не спрашивают. Исход,
 * адресатов и снимок «как кончилась учёба» считает `StudentFateDqs`. Сначала
 * дела в polis, потом окно: первое дело он не взял — окна нет. Взял — окно есть,
 * что бы ни стало со вторым: без окна сверка закрыла бы первое, а повтор завёл бы
 * его снова, и так каждый час. Недостающее добавит сверка `syncReviewTasks`. Id
 * окна выведен из ключа, поэтому повтор находит те же дела, а не заводит вторые.
 */
export class FateWindow {
  /** Строка журнала о `no_stream`: пишет операция, задание — один раз. */
  static readonly NO_STREAM = 'Состав потока недоступен — кампания не создана';
  /** Строка журнала о `closed`: пишет реакция. */
  static readonly CLOSED = 'Поток уже завершён — окно отзывов не открыть';

  private static readonly MISSING =
    'Окно открыто, а одно дело polis не взял — добавит сверка';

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
    let isTaken = false;
    for (const task of rule.waiting([], now)) {
      const res = await this.port.openTask(task);
      if (res.ok) {
        isTaken = true;
        continue;
      }
      if (!isTaken) {
        return res.error.code === PolisErrors.CLOSED.code ? ok('closed') : res;
      }
      this.noteMissing(task, res.error);
    }
    uow.register(created.value, campaigns);
    return ok('opened');
  }

  /** Молчание пройдёт само — предупреждение; прочий отказ — ошибка. */
  private noteMissing({ kind, key }: AppTask, { code }: DomainError): void {
    const { logger, name } = this.port;
    const level =
      code === CoreErrors.SERVICE_UNAVAILABLE.code ? 'warn' : 'error';
    logger[level](name, FateWindow.MISSING, { kind, key, code });
  }
}
