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
  CloseAppTaskUcDef,
  CompleteProjectUcDef,
  CreateProjectUcDef,
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  StopProjectUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import type { StreamParticipant } from '@o-scl/domain/stream';
import { type DomainError, err, ok } from 'dmg-core';
import { StubFacade, testUuid } from 'dmg-core/testing';

/**
 * polis для тестов операций школы: принимает любое действие, отказ задаёт
 * `refuse`. Настоящий polis в памяти — в тестах сборки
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

  private readonly called: string[] = [];
  private readonly refusals = new Map<string, DomainError>();
  /** Отказы одному, ближайшему вызову. */
  private readonly once = new Map<string, DomainError>();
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
    .answer(CreateProjectUcDef, () => this.reply('createProject'))
    .answer(CompleteProjectUcDef, () => this.reply('completeProject'))
    .answer(StopProjectUcDef, () => this.reply('stopProject'))
    .answer(OpenAppTaskUcDef, () =>
      this.reply('openAppTask', { taskId: testUuid(1), openedFor: [] }),
    )
    .answer(CloseAppTaskUcDef, () =>
      this.reply('closeAppTask', { closed: true }),
    )
    .answer(SyncAppTasksUcDef, () =>
      this.reply('syncAppTasks', { opened: 0, closed: 0, refused: [] }),
    )
    .answer(ListAppTasksUcDef, () => this.reply('listAppTasks', []));

  refuse(name: string, error: DomainError): this {
    this.refusals.set(name, error);
    return this;
  }

  /** Отказать только ближайшему вызову: следующий человек получит ответ. */
  refuseOnce(name: string, error: DomainError): this {
    this.once.set(name, error);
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
    this.called.push(name);
    this.watchers.get(name)?.();
    const refusal = this.once.get(name) ?? this.refusals.get(name);
    this.once.delete(name);
    return (refusal ? err(refusal) : ok(value)) as never;
  }
}
