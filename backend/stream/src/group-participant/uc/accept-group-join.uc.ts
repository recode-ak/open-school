import {
  AppTaskDiff,
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import {
  AcceptGroupJoinUcDef,
  GroupAdmissionDcs,
  GroupParticipantAr,
  GroupParticipantTasks,
  type GroupPersonFacts,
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

type Input = ParsedInputOf<typeof AcceptGroupJoinUcDef>;

/** Вступивший и всё, по чему домен решает, есть ли у него основание. */
type Person = {
  readonly userId: string;
  readonly participant: GroupParticipantAr | undefined;
  readonly records: readonly StudentAr[];
  readonly facts: GroupPersonFacts;
};

type Loaded = { readonly person: Person };

/**
 * Вступление в группу студентов: читает запись участника по id пары
 * «человек + школа», его записи студента и роли школы; решение —
 * `GroupAdmissionDcs`, запись — UoW. Участника нет — создаётся.
 */
export class AcceptGroupJoinUc extends UseCaseFromDef<
  typeof AcceptGroupJoinUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(AcceptGroupJoinUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ userId }: Input) {
    const collector = new GroupFactsCollector(this.resolve);
    const [participant, records] = await Promise.all([
      this.resolve.participants.findById(
        GroupParticipantId.of(this.resolve.schoolId, userId),
      ),
      this.resolve.students.findByUser(userId),
    ]);
    return ok({
      person: {
        userId,
        participant,
        records,
        facts: await collector.person(userId, records),
      },
    });
  }

  protected async execute(
    _: Input,
    { person }: Loaded,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const at = this.now();
    const participant = this.participantOf(person, at);
    if (!participant.ok) return participant;
    const { school, polis } = this.resolve;
    const rule = new GroupParticipantTasks(polis.id, school.organizerIds());
    const candidate = { ...person, participant: participant.value };
    const before = rule.waiting(candidate);
    const joined = new GroupAdmissionDcs(
      participant.value,
      person.records,
      person.facts,
    ).noteJoined(at);
    if (!joined.ok) return joined;
    if (joined.value === 'unchanged') return ok({});
    const diff = new AppTaskDiff(before, rule.waiting(candidate));
    await new FactTasks({
      open: (task) => this.call(OpenAppTaskUcDef, task, caller, trace),
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    }).follow(diff);
    uow.register(participant.value, this.resolve.participants);
    return ok({});
  }

  /** Запись вступившего: есть — как есть, нет — новая по id пары человек + школа. */
  private participantOf(
    { userId, participant }: Person,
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
