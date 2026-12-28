import {
  MissedWindowsDqs,
  OpenMissedWindowsJobDef,
  type PeerReviewModuleDef,
  type ReviewCampaignAr,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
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
 * исхода или ухода — окна не будет: старое не открываем, эта потеря принята.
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

  private async open(
    missed: readonly StudyEnding[],
    job: JobRun,
  ): Promise<JobReport> {
    const window = this.window(job.trace);
    let skipped = 0;
    let isSilent = false;
    const { processed, failed } = await job.forEach(
      missed,
      async (ending, uow) => {
        // Одному polis не ответил — не ответит и остальным
        const res = isSilent ? ok('waits') : await window.open(ending, uow);
        if (!res.ok) {
          isSilent = this.isSilence(res.error);
          if (!isSilent) return res;
        }
        if (res.ok && res.value === 'no_stream') this.noteNoStream(ending);
        if (!res.ok || res.value !== 'opened') skipped++;
        return ok();
      },
    );
    this.note(isSilent);
    return { processed: processed - skipped, failed };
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
    return new FateWindow({
      campaigns: this.resolve.campaigns,
      members: (streamId) =>
        this.call(GetStreamMembersUcDef, { streamId }, this.caller, trace),
      now: () => this.now(),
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
