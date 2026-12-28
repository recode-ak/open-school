import {
  MissedWindowsDqs,
  OpenMissedWindowsJobDef,
  type PeerReviewModuleDef,
  type ReviewCampaignAr,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import {
  GetStreamMembersUcDef,
  ListStudyEndingsUcDef,
  type StudyEnding,
} from '@o-scl/domain/stream/contract';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { FateWindow } from '../fate-window';

/**
 * Открывает окна отзывов, которые не открыла реакция: polis молчал, когда
 * пришло событие, или процесс упал, не доставив его. Отбор — `MissedWindowsDqs`,
 * открытие — `FateWindow`, как у реакции; срок окна идёт от открытия.
 *
 * Молчит polis и сейчас — прогон кончается, следующий продолжит; в журнал — один
 * раз за молчание. Молчит дольше `REVIEW_WINDOW_DAYS.streamFate` дней после
 * исхода или ухода, или поток уже завершён — окна не будет: эта потеря принята.
 *
 * @see ./open-missed-windows.job.test.ts
 */
export class OpenMissedWindowsJob extends JobFromDef<
  typeof OpenMissedWindowsJobDef,
  PeerReviewDeps
> {
  private isSilenceTold = false;
  /** Окна, о чьём пропавшем потоке журнал уже знает. */
  private readonly told = new Set<string>();

  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(OpenMissedWindowsJobDef, deps, module);
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const endings = await this.call(
      ListStudyEndingsUcDef,
      { since: MissedWindowsDqs.since(this.now()) },
      this.caller,
      job.trace,
    );
    if (!endings.ok) {
      const isSilent = this.isSilence(endings.error);
      this.note(isSilent);
      return { processed: 0, failed: isSilent ? 0 : 1 };
    }
    const known = await this.windowsOf(endings.value);
    const missed = new MissedWindowsDqs(known).missed(endings.value);
    return this.open(missed, job);
  }

  /** Очередь — на одно окно: команды людей не ждут весь прогон. */
  private async open(
    missed: readonly StudyEnding[],
    job: JobRun,
  ): Promise<JobReport> {
    const window = this.window(job.trace);
    const { taskTurns } = this.resolve;
    const total = { processed: 0, failed: 0 };
    let isSilent = false;
    for (const ending of missed) {
      let isOpened = false;
      const { processed, failed } = await taskTurns.run('tasks', () =>
        job.forEach([ending], async (it, uow) => {
          const res = await window.open(it, uow);
          if (!res.ok) {
            isSilent = this.isSilence(res.error);
            return isSilent ? ok() : res;
          }
          isOpened = res.value === 'opened';
          if (res.value === 'no_stream') this.noteNoStream(it);
          return ok();
        }),
      );
      total.processed += isOpened ? processed : 0;
      total.failed += failed;
      // Одному polis не ответил — не ответит и остальным
      if (isSilent) break;
    }
    this.note(isSilent);
    return total;
  }

  /** Окна этих людей, и закрытые. */
  private async windowsOf(
    endings: readonly StudyEnding[],
  ): Promise<readonly ReviewCampaignAr[]> {
    const { campaigns } = this.resolve;
    const found = await Promise.all(
      endings.map((ending) => {
        const { scopeId, subjectId, fateKind } = StudentFateDqs.keyOf(ending);
        return campaigns.findByFate(scopeId, subjectId, fateKind);
      }),
    );
    return found.filter((campaign) => campaign !== undefined);
  }

  private window(trace: Trace): FateWindow {
    const { campaigns, polisOf, windowId } = this.resolve;
    return new FateWindow({
      ...{ campaigns, polisOf, windowId },
      members: (streamId) =>
        this.call(GetStreamMembersUcDef, { streamId }, this.caller, trace),
      openTask: (task) => this.call(OpenAppTaskUcDef, task, this.caller, trace),
      now: () => this.now(),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    });
  }

  private isSilence({ code }: DomainError): boolean {
    return code === CoreErrors.SERVICE_UNAVAILABLE.code;
  }

  /** Молчание polis: прогон раз в час, а строка — одна, пока он не ответит. */
  private note(isSilent: boolean): void {
    if (isSilent && !this.isSilenceTold) {
      this.resolve.app.logger.warn(
        this.def.name,
        'polis не отвечает: пропущенные окна отзывов откроет один из следующих прогонов',
      );
    }
    this.isSilenceTold = isSilent;
  }

  private noteNoStream({ streamId: scopeId, userId: subjectId }: StudyEnding) {
    const key = `${scopeId}:${subjectId}`;
    if (this.told.has(key)) return;
    this.told.add(key);
    this.resolve.app.logger.warn(this.def.name, FateWindow.NO_STREAM, {
      scopeId,
      subjectId,
    });
  }
}
