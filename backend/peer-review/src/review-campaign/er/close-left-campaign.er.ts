import {
  CloseLeftCampaignErDef,
  type PeerReviewModuleDef,
} from '@o-scl/domain/peer-review';
import {
  AppTaskDiff,
  CloseAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import { ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { WindowTasks } from '../window-tasks';

type Def = typeof CloseLeftCampaignErDef;

/**
 * Закрытие окна «ушёл» вернувшегося студента: кампании нет (новая запись;
 * событие обогнало создание — окно не откроет и `createStudentCampaign`;
 * состав был недоступен) — успех без записи; закрыто ли уже окно,
 * решает `closeWindow` (идемпотентность — в Ar).
 *
 * Возврат уже случился, а повторы реакции кончаются через минуты, поэтому отказ
 * polis окна не держит: дела остались — строка в журнале, закроет их
 * `syncReviewTasks`.
 *
 * @see ./close-left-campaign.er.test.ts
 */
export class CloseLeftCampaignEr extends ReactionFromDef<Def, PeerReviewDeps> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CloseLeftCampaignErDef, deps, module);
  }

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
    const { campaigns } = this.resolve;
    const left = await campaigns.findByFate(
      event.payload.streamId,
      event.payload.userId,
      'left',
    );
    if (!left) return ok();

    const at = this.now();
    const rule = new WindowTasks(this.resolve);
    const before = await rule.waiting(left, at);
    left.closeWindow(at);
    const diff = new AppTaskDiff(before, await rule.waiting(left, at));
    for (const task of diff.closing('cancelled')) {
      const res = await this.call(CloseAppTaskUcDef, task, caller, trace);
      if (res.ok) continue;
      const text =
        'Дела закрытого окна отзывов остались в polis: закроет сверка';
      const { code } = res.error;
      this.resolve.app.logger.warn(this.def.name, text, { ...task, code });
      break;
    }
    uow.register(left, campaigns);
    return ok();
  }
}
