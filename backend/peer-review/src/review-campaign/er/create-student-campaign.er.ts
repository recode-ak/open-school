import {
  CreateStudentCampaignErDef,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import {
  GetStreamMembersUcDef,
  type StudyEnding,
} from '@o-scl/domain/stream/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { FateWindow } from '../fate-window';

type Def = typeof CreateStudentCampaignErDef;

/**
 * Создание кампании по судьбе студента — сразу, по событию; правило открытия —
 * `FateWindow`, общее с заданием `openMissedWindows`, которое откроет окно, если
 * реакция не смогла. Кампания ключа уже есть или ушедший вернулся — успех без
 * записи; состава потока нет или поток уже завершён — предупреждение и выход без
 * кампании.
 */
export class CreateStudentCampaignEr extends ReactionFromDef<
  Def,
  PeerReviewDeps
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CreateStudentCampaignErDef, deps, module);
  }

  /** Очередь — до фиксации: сверка не должна застать дело без окна. */
  override handleUnclaimed(event: ReactionEnvelopeOf<Def>) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handleUnclaimed(event),
    );
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    uow: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    const { campaigns, polisOf, windowId } = this.resolve;
    const window = new FateWindow({
      ...{ campaigns, polisOf, windowId },
      members: (streamId) =>
        this.call(GetStreamMembersUcDef, { streamId }, caller, trace),
      openTask: (task) => this.call(OpenAppTaskUcDef, task, caller, trace),
      now: () => this.now(),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    });
    const ending = this.endingOf(event);
    const res = await window.open(ending, uow);
    if (!res.ok) return res;
    if (res.value === 'no_stream' || res.value === 'closed') {
      const { NO_STREAM, CLOSED } = FateWindow;
      const { streamId: scopeId, userId: subjectId } = ending;
      const text = res.value === 'closed' ? CLOSED : NO_STREAM;
      const about = { scopeId, subjectId };
      this.resolve.app.logger.warn(this.def.name, text, about);
    }
    return ok();
  }

  /** Событие тем же видом, что у чтения `listStudyEndings`. */
  private endingOf({ payload }: ReactionEnvelopeOf<Def>): StudyEnding {
    return 'outcome' in payload
      ? { kind: 'completed', ...payload }
      : { kind: 'abandoned', ...payload };
  }
}
