import {
  AddParticipantUcDef,
  EndParticipationUcDef,
  EnterPolisUcDef,
  GetPolisUcDef,
  JoinPolisUcDef,
  LeaveParticipationUcDef,
  PolisModuleDef,
  SetOutcomeUcDef,
} from '@o-scl/domain/polis/contract';
import { type DomainError, err, ok } from 'dmg-core';
import { StubFacade } from 'dmg-core/testing';

/**
 * polis для тестов операций студента: принимает любое действие, отказ задаёт
 * `refuse`. Настоящий polis в памяти — в тестах сборки
 * (`open-school-app.stream-polis.test.ts`).
 */
export class PolisStub {
  /** Организаторы полиса потока. */
  organizers: string[] = [];
  enrollmentOpen = true;

  private readonly refusals = new Map<string, DomainError>();
  /** Проверка в момент вызова операции — что к нему уже записано. */
  private readonly watchers = new Map<string, () => void>();

  readonly facade = new StubFacade(PolisModuleDef)
    .answer(GetPolisUcDef, () =>
      this.reply('getPolis', {
        enrollmentOpen: this.enrollmentOpen,
        members: this.organizers.map((personId) => ({
          person: { personId },
          organizerSince: 1,
        })),
      }),
    )
    .answer(EnterPolisUcDef, () => this.reply('enterPolis'))
    .answer(JoinPolisUcDef, () => this.reply('joinPolis'))
    .answer(AddParticipantUcDef, () => this.reply('addParticipant'))
    .answer(LeaveParticipationUcDef, () => this.reply('leaveParticipation'))
    .answer(EndParticipationUcDef, () => this.reply('endParticipation'))
    .answer(SetOutcomeUcDef, () => this.reply('setOutcome'));

  refuse(name: string, error: DomainError): this {
    this.refusals.set(name, error);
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
    return this.facade.received
      .map(({ def }) => def.name)
      .filter((name) => !name.startsWith('get'));
  }

  // Ответ заглушки: операциям студента важен исход, а не весь вид polis
  private reply(name: string, value: object = {}): never {
    this.watchers.get(name)?.();
    const refusal = this.refusals.get(name);
    return (refusal ? err(refusal) : ok(value)) as never;
  }
}
