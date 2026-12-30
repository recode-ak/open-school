import {
  GetStreamUcDef,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  StreamMembersDqs,
  type StreamModuleDef,
  StreamPolicy,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Loaded = { readonly stream: StreamAr };
type Input = ParsedInputOf<typeof GetStreamUcDef>;

export class GetStreamUc extends UseCaseFromDef<
  typeof GetStreamUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  private readonly day: SchoolDay;

  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStreamUcDef, deps, module);
    this.day = new SchoolDay(deps.schoolZone);
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    return stream
      ? ok({ stream })
      : err(StreamErrors.NOT_FOUND.make({ streamId }));
  }

  /**
   * Право считает Policy, UI его не вычисляет: гость и система без человека —
   * `false`. `canX` = право И переход допустим; флаги правки — право И
   * допустимость по статусу. `topicRemovalDay` — день удаления темы
   * в зоне школы для уведомлений о завершении; `startDue` — «пора запустить»
   * по правилу потока на момент чтения; `completionBlockers` — кто мешает
   * завершить, только при `canComplete`: записи потока читаются только тогда.
   */
  protected async execute(
    _: Input,
    { stream }: Loaded,
    __: UnitOfWork,
    caller: Caller<StreamUser>,
  ) {
    const subject = caller.subject();
    const context = { stream };
    const { allowed: canManage } = StreamPolicy.rules.canManage.evaluate(
      subject,
      context,
    );
    const { allowed: canEdit } = StreamPolicy.rules.canEdit.evaluate(
      subject,
      context,
    );
    const isMentor = subject !== undefined && stream.isMentoredBy(subject.uuid);
    const view = stream.view();
    const topicRemovalDay = stream.topicRemovalDay(this.day);
    const startDue = stream.startDue(this.day, this.now());
    const canComplete = canManage && stream.canComplete();
    const completionBlockers = canComplete
      ? new StreamMembersDqs(
          stream,
          await this.resolve.students.findByStream(stream.uuid),
        ).blockers()
      : undefined;
    return ok({
      ...view,
      polisId: new DerivedPolisIds(this.resolve.polis.id, stream.uuid).polisId,
      ...(topicRemovalDay === undefined ? {} : { topicRemovalDay }),
      canManage,
      canActivate: canManage && stream.canActivate(),
      canComplete,
      canDecideRequests: isMentor,
      canReinstate: isMentor && stream.isRunning(),
      canArchive: canManage && stream.canArchive(),
      canEditDescription: canEdit && stream.isDescriptionEditable(),
      canEditEnrollment: canEdit && stream.isEnrollmentKeyEditable(),
      isEnrolling: stream.isEnrolling(),
      ...(startDue === undefined ? {} : { startDue }),
      acceptsEntry: stream.entry() !== 'closed',
      ...(completionBlockers === undefined
        ? {}
        : {
            completionBlockers: {
              withoutOutcome: [...completionBlockers.withoutOutcome],
              requests: completionBlockers.requests,
            },
          }),
    });
  }
}
