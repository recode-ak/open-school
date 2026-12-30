import type { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import {
  CloseRoundUcDef,
  FinishAnswerUcDef,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  RoundNoticeEvents,
} from '@o-scl/domain/questionnaires/contract';
import {
  type Caller,
  type Command,
  GuestCaller,
  type Identified,
  type InputOf,
} from 'dmg-core';
import {
  InProcReplayStore,
  type ModuleClient,
  type ModuleFactory,
  remoteModule,
  Trace,
} from 'dmg-core/app';
import { ExampleNoticeBus } from './example-notice-bus';
import { ExampleTaskDiff } from './example-task-diff';

type Rounds = ModuleClient<typeof QuestionnairesModuleDef, Identified>;
type Tasks = ModuleClient<typeof ProjectsModuleDef, Identified>;
type Finish = InputOf<typeof FinishAnswerUcDef>;
type Close = InputOf<typeof CloseRoundUcDef>;
/** Чем ответила запись, которая вправе закрыть круг. */
type Closing = { readonly roundClosed?: boolean; readonly closed?: boolean };

/**
 * Вести о кругах для мира без сервиса polis: polis в памяти их не шлёт. Задачи
 * круга он открывает и закрывает сам, поэтому вести о них тоже отсюда; «круг
 * закрыт» — после «Готово», которое его закрыло, или после `closeRound`.
 *
 * @see ../../tests/open-school-app.rounds.test.ts
 */
export class ExampleRoundNotices {
  constructor(
    private readonly app: string,
    private readonly questionnaires: ModuleFactory<Identified>,
    /** Проекты того же источника: дела круга видны только там. */
    private readonly projects: ModuleFactory<Identified>,
  ) {}

  /** Тот же модуль анкет, но с вестями. */
  factory(): ModuleFactory<Identified> {
    return {
      def: QuestionnairesModuleDef,
      create: (deps) => {
        const { app } = deps;
        const inner = this.questionnaires.create(deps) as unknown as Rounds;
        const rounds: Rounds = {
          dispatch: (command, caller, trace) =>
            inner.dispatch(
              command,
              caller,
              ExampleRoundNotices.unnumbered(trace),
            ),
        };
        const bus = new ExampleNoticeBus(app);
        const tasks = new ExampleTaskDiff(
          this.app,
          this.projects.create(deps) as unknown as Tasks,
          bus,
        );
        const client: Rounds = {
          dispatch: async (command, caller, trace) => {
            const run = () => rounds.dispatch(command, caller, trace);
            if (command.uc === OpenRoundUcDef.name) {
              return tasks.around(run, trace);
            }
            if (!ExampleRoundNotices.canClose(command)) return run();
            const round = await this.openRoundOf(
              rounds,
              command,
              caller,
              trace,
            );
            const res = await tasks.around(run, trace);
            const { roundClosed, closed } = (
              res.ok ? res.value : {}
            ) as Closing;
            if (round && (roundClosed || closed)) {
              const { roundId } = round;
              const notice = RoundNoticeEvents.closed.make(round);
              bus.publish(notice, roundId, trace);
            }
            return res;
          },
        };
        const replay = new InProcReplayStore({ clock: app.clock });
        return remoteModule(QuestionnairesModuleDef, client, {
          ...deps,
          app: { ...app, replay },
        });
      },
    };
  }

  private static canClose({ uc }: Command): boolean {
    return uc === FinishAnswerUcDef.name || uc === CloseRoundUcDef.name;
  }

  /**
   * Круг, который запись может закрыть. Уже закрыт — повтор: о круге весть
   * одна. Чужая строка или нет такого круга — отказ скажет сама операция.
   */
  private async openRoundOf(
    rounds: Rounds,
    { uc, input }: Command,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const round =
      uc === CloseRoundUcDef.name
        ? await this.byId(rounds, (input as Close).roundId, trace)
        : await this.byAnswer(rounds, (input as Finish).askedId, caller, trace);
    if (!round || round.closed) return undefined;
    const { app, roundId, polisId } = round;
    return { app, roundId, polisId };
  }

  private async byId(rounds: Rounds, roundId: string, trace: Trace) {
    const command = GetRoundUcDef.command({ roundId });
    const res = await rounds.dispatch(command, new GuestCaller(), trace);
    return res.ok ? res.value : undefined;
  }

  private async byAnswer(
    rounds: Rounds,
    askedId: string,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const command = GetMyAnswerUcDef.command({ askedId });
    const res = await rounds.dispatch(command, caller, trace);
    return res.ok ? res.value.round : undefined;
  }

  /**
   * Номер запроса дальше не идёт: повторы отсеивает обёртка, а внутренний модуль
   * записал бы ответ — со словами человека — в общее хранилище на диске.
   */
  private static unnumbered(trace: Trace): Trace {
    const { cause, ...rest } = trace.toJSON();
    if (cause.kind !== 'request') return trace;
    return Trace.fromJSON({ ...rest, cause: { ...cause, generated: true } });
  }
}
