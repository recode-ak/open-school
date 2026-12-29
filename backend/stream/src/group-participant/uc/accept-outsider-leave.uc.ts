import {
  AppTaskDiff,
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import {
  AcceptOutsiderLeaveUcDef,
  type GroupParticipantAr,
  GroupParticipantTasks,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';
import { FactTasks } from '../fact-tasks';
import { GroupParticipantId } from '../group-participant-id';

type Input = ParsedInputOf<typeof AcceptOutsiderLeaveUcDef>;
type Loaded = { readonly participant: GroupParticipantAr | undefined };

/**
 * Выход из группы студентов: запись ищется по id пары «человек + школа»
 * — id записи в событии нет. Вход в обход снимает `GroupParticipantAr.noteLeft`;
 * о ком не решали — событие `outsiderLeft` (публикует UoW); участника нет или
 * снимать нечего — пустой успех. Основания для дела не читаем: ради них
 * спросили бы polis, а выход записываем и без него; закрыть закрытое можно.
 */
export class AcceptOutsiderLeaveUc extends UseCaseFromDef<
  typeof AcceptOutsiderLeaveUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(AcceptOutsiderLeaveUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<Identified>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ userId }: Input) {
    return ok({
      participant: await this.resolve.participants.findById(
        GroupParticipantId.of(this.resolve.schoolId, userId),
      ),
    });
  }

  protected async execute(
    _: Input,
    { participant }: Loaded,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    if (participant === undefined) return ok({});
    const { school, polis } = this.resolve;
    const rule = new GroupParticipantTasks(polis.id, school.organizerIds());
    const facts = { schoolRoles: [], removedTopicStreamIds: new Set<string>() };
    const candidate = { participant, records: [], facts };
    const before = rule.waiting(candidate);
    const left = participant.noteLeft(this.now());
    if (!left.ok) return left;
    if (left.value === 'unchanged') return ok({});
    const diff = new AppTaskDiff(before, rule.waiting(candidate));
    await new FactTasks({
      open: (task) => this.call(OpenAppTaskUcDef, task, caller, trace),
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    }).follow(diff);
    uow.register(participant, this.resolve.participants);
    return ok({});
  }
}
