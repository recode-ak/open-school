import {
  AddParticipantUcDef,
  CloseEnrollmentUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  FoundPolisUcDef,
  GetParticipantsUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  OpenEnrollmentUcDef,
  PolisModuleDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import {
  AddGoalUcDef,
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  ListAppTasksUcDef,
  ListTasksUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  StartGoalUcDef,
  StopProjectUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import type { StreamParticipant } from '@o-scl/domain/stream';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import { StubFacade } from 'dmg-core/testing';
import { PolisGoals } from './polis-goals.fixture';

/**
 * polis для тестов операций школы: принимает любое действие, отказ задаёт
 * `refuse`. Цели и задачи помнит (`study`), остальное — нет. Настоящий polis в памяти — в тестах сборки
 * (`open-school-app.stream-polis.test.ts`).
 */
export class PolisStub {
  /** Организаторы полиса: какой спросили, тот и их. */
  organizers: string[] = [];
  /** Набор и закрытие полиса, как их прочтёт разбор. */
  state: { enrollmentOpen: boolean; closed?: { at: number } } = {
    enrollmentOpen: true,
  };
  /** Участники полиса потока, как их прочтёт разбор. */
  participants: StreamParticipant[] = [];

  /** Цели и уроки: здесь polis помнит записанное. */
  readonly study = new PolisGoals();

  private readonly called: string[] = [];
  private readonly refusals = new Map<string, DomainError>();
  /** Отказы ближайшим вызовам, каждому — свой. */
  private readonly once = new Map<string, DomainError[]>();
  /** Проверка в момент вызова операции — что к нему уже записано. */
  private readonly watchers = new Map<string, () => void>();

  readonly facade = new StubFacade(PolisModuleDef)
    .answer(GetPolisUcDef, () =>
      this.reply('getPolis', {
        ...this.state,
        members: this.organizers.map((personId) => ({
          person: { personId },
          organizerSince: 1,
        })),
      }),
    )
    .answer(GetParticipantsUcDef, () =>
      this.reply('getParticipants', { participants: this.participants }),
    )
    .answer(EnterPolisUcDef, () => this.reply('enterPolis'))
    .answer(JoinPolisUcDef, () => this.reply('joinPolis'))
    .answer(AddParticipantUcDef, () => this.reply('addParticipant'))
    .answer(LeaveParticipationUcDef, () => this.reply('leaveParticipation'))
    .answer(EndParticipationUcDef, () => this.reply('endParticipation'))
    .answer(SetOutcomeUcDef, () => this.reply('setOutcome'))
    .answer(FoundPolisUcDef, () => this.reply('foundPolis'))
    .answer(OpenEnrollmentUcDef, () => this.reply('openEnrollment'))
    .answer(CloseEnrollmentUcDef, () => this.reply('closeEnrollment'));

  /** Проекты и задачи polis — отдельный модуль той же службы. */
  readonly projects = new StubFacade(ProjectsModuleDef)
    .answer(CreateProjectUcDef, (it) =>
      this.answer('createProject', () => this.study.create(it)),
    )
    .answer(AddGoalUcDef, (it) =>
      this.answer('addGoal', () => this.study.add(it)),
    )
    .answer(StartGoalUcDef, (it) =>
      this.answer('startGoal', () => this.study.start(it)),
    )
    .answer(CompleteProjectUcDef, (it) =>
      this.answer('completeProject', () => this.study.complete(it)),
    )
    .answer(StopProjectUcDef, (it) =>
      this.answer('stopProject', () => this.study.stop(it)),
    )
    .answer(OpenAppTaskUcDef, (it) =>
      this.answer('openAppTask', () => this.study.open(it)),
    )
    .answer(CloseAppTaskUcDef, (it) =>
      this.answer('closeAppTask', () => this.study.close(it)),
    )
    .answer(SyncAppTasksUcDef, (it) =>
      this.answer('syncAppTasks', () => this.study.sync(it)),
    )
    .answer(ListAppTasksUcDef, ({ kind }) =>
      this.answer('listAppTasks', () =>
        ok(
          this.study.tasks(kind).map((it) => ({
            polis: { polisId: it.polisId },
            text: it.text,
            app: { name: 'open-school', ...it },
            people: it.personIds.map((personId) => ({ person: { personId } })),
            ...(it.goalId && { goal: { projectId: it.goalId } }),
          })),
        ),
      ),
    )
    .answer(ListTasksUcDef, ({ polisId }) =>
      this.answer('listTasks', () =>
        ok(
          this.study
            .tasks()
            .filter((it) => it.polisId === polisId)
            .map((it) => ({ app: { name: 'open-school', ...it } })),
        ),
      ),
    );

  refuse(name: string, error: DomainError): this {
    this.refusals.set(name, error);
    return this;
  }

  /** Отказать только ближайшему вызову; позвали дважды — двум ближайшим. */
  refuseOnce(name: string, error: DomainError): this {
    this.once.set(name, [...(this.once.get(name) ?? []), error]);
    return this;
  }

  /** Операция снова отвечает. */
  recover(name: string): this {
    this.refusals.delete(name);
    return this;
  }

  on(name: string, watch: () => void): this {
    this.watchers.set(name, watch);
    return this;
  }

  /** Записи в polis по порядку: чтения не в счёт. */
  written(): string[] {
    return this.called.filter((name) => !/^(get|list)/.test(name));
  }

  // Ответ заглушки: операциям школы важен исход, а не весь вид polis
  private reply(name: string, value: object = {}): never {
    return this.answer(name, () => ok(value));
  }

  /** Отказ, заданный тестом, — вместо самого действия: оно не записано. */
  private answer(name: string, act: () => Result<unknown, DomainError>): never {
    this.called.push(name);
    this.watchers.get(name)?.();
    const refusal = this.once.get(name)?.shift() ?? this.refusals.get(name);
    return (refusal ? err(refusal) : act()) as never;
  }
}
