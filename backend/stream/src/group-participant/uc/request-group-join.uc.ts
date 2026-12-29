import {
  AppTaskDiff,
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import {
  GroupAdmissionDcs,
  GroupParticipantAr,
  GroupParticipantTasks,
  type GroupPersonFacts,
  RequestGroupJoinUcDef,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { type Caller, type Identified, ok, type Result } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import { FactTasks } from '../fact-tasks';
import { GroupFactsCollector } from '../group-facts.collector';
import { GroupParticipantId } from '../group-participant-id';

type Input = ParsedInputOf<typeof RequestGroupJoinUcDef>;

/** Подавший заявку: запись участника (если есть), его записи студента и роли. */
type Loaded = {
  readonly userId: string;
  readonly participant: GroupParticipantAr | undefined;
  readonly records: readonly StudentAr[];
  readonly facts: GroupPersonFacts;
};

/**
 * Заявка на вход в группу студентов: читает запись участника по id
 * человека, его записи студента и роли школы; решение — `GroupAdmissionDcs`,
 * запись — UoW. Участника нет — создаётся: заявка пишется новой записью.
 */
export class RequestGroupJoinUc extends UseCaseFromDef<
  typeof RequestGroupJoinUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(RequestGroupJoinUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ userId }: Input) {
    const [participant, records] = await Promise.all([
      this.resolve.participants.findById(
        GroupParticipantId.of(this.resolve.schoolId, userId),
      ),
      this.resolve.students.findByUser(userId),
    ]);
    const facts: GroupPersonFacts = await new GroupFactsCollector(
      this.resolve,
    ).person(userId, records);
    return ok({ userId, participant, records, facts });
  }

  protected async execute(
    _: Input,
    { userId, participant, records, facts }: Loaded,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const at = this.now();
    const record = this.participantOf(userId, participant, at);
    if (!record.ok) return record;
    const { school, polis } = this.resolve;
    const rule = new GroupParticipantTasks(polis.id, school.organizerIds());
    const candidate = { participant: record.value, records, facts };
    const before = rule.waiting(candidate);
    const requested = new GroupAdmissionDcs(
      record.value,
      records,
      facts,
    ).requestJoin(at);
    if (!requested.ok) return requested;
    if (requested.value === 'unchanged') return ok({});
    const diff = new AppTaskDiff(before, rule.waiting(candidate));
    await new FactTasks({
      open: (task) => this.call(OpenAppTaskUcDef, task, caller, trace),
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    }).follow(diff);
    uow.register(record.value, this.resolve.participants);
    return ok({});
  }

  /** Запись подавшего: есть — как есть, нет — новая по id пары человек + школа. */
  private participantOf(
    userId: string,
    participant: GroupParticipantAr | undefined,
    at: number,
  ): Result<GroupParticipantAr, never> {
    return participant === undefined
      ? GroupParticipantAr.create(
          {
            uuid: GroupParticipantId.of(this.resolve.schoolId, userId),
            userId,
          },
          at,
        )
      : ok(participant);
  }
}
