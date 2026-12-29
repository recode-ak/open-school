import { type StudyPastCall, UnknownRefusal } from '@o-scl/be-stream';
import {
  AddGoalUcDef,
  ImportGoalUcDef,
  ListNestedGoalsUcDef,
  OpenAppTaskUcDef,
  ProjectErrors,
  StartGoalUcDef,
} from '@o-scl/domain/projects/contract';
import {
  CoreErrors,
  type DomainError,
  type InputOf,
  ok,
  type Result,
} from 'dmg-core';
import type { CallGoals, WriteOutcome } from './study-past.types';

const TRIES = 3;
const PAUSE_MS = 10_000;

type Performed = Result<{ readonly isNew: boolean }, DomainError>;

/**
 * Записывает вызовы в polis строго по порядку. Повтор безопасен: id и ключи —
 * из файла, а «уже есть» polis подтверждает сам.
 *
 * @see ./writer.test.ts
 */
export class StudyPastWriter {
  constructor(
    private readonly call: CallGoals,
    private readonly wait: (ms: number) => Promise<void>,
    private readonly onDone: (count: number) => void = () => {},
  ) {}

  async write(calls: readonly StudyPastCall[]): Promise<WriteOutcome> {
    let written = 0;
    let already = 0;
    for (const [i, call] of calls.entries()) {
      const res = await this.insist(call);
      if (!res.ok) {
        const kind = StudyPastWriter.isUnclear(res.error)
          ? 'silent'
          : 'refused';
        const code = UnknownRefusal.codeOf(res.error);
        return { kind, written, already, at: i + 1, call, code };
      }
      if (res.value.isNew) written += 1;
      else already += 1;
      this.onDone(i + 1);
    }
    return { kind: 'done', written, already };
  }

  /** Ответа нет — исход неизвестен: тот же вызов ещё раз. */
  private async insist(call: StudyPastCall): Promise<Performed> {
    for (let left = TRIES - 1; ; left -= 1) {
      const res = await this.perform(call);
      if (res.ok || left === 0 || !StudyPastWriter.isSilence(res.error)) {
        return res;
      }
      await this.wait(PAUSE_MS);
    }
  }

  private async perform({ uc, input }: StudyPastCall): Promise<Performed> {
    if (uc === 'importGoal') {
      const res = await this.call(ImportGoalUcDef, input);
      return res.ok ? ok({ isNew: res.value.imported }) : res;
    }
    if (uc === 'openAppTask') {
      const res = await this.call(OpenAppTaskUcDef, input);
      return res.ok ? ok({ isNew: res.value.openedFor.length > 0 }) : res;
    }
    if (uc === 'startGoal') return this.start(input);
    const res = await this.call(AddGoalUcDef, input);
    if (res.ok) return ok({ isNew: true });
    if (res.error.code !== ProjectErrors.ID_TAKEN.code) return res;
    // «Id занят» говорит и повтор, и чужая цель: различает только чтение
    const here = await this.call(ListNestedGoalsUcDef, {
      goalId: input.goalId,
    });
    if (!here.ok) return here;
    const isHere = here.value.some((it) => it.projectId === input.projectId);
    return isHere ? ok({ isNew: false }) : res;
  }

  /** Повтор polis встречает отказом: цель уже в работе — значит, начата. */
  private async start(
    input: InputOf<typeof StartGoalUcDef>,
  ): Promise<Performed> {
    const res = await this.call(StartGoalUcDef, input);
    if (res.ok) return ok({ isNew: true });
    const { code, payload } = res.error;
    if (code !== ProjectErrors.GOAL_WRONG_STATE.code) return res;
    const { step } = payload as { readonly step: string };
    return step === 'started' ? ok({ isNew: false }) : res;
  }

  /**
   * `SERVER_INTERNAL` самого polis транспорт отдаёт как `SERVICE_UNAVAILABLE`;
   * своим кодом он приходит, когда ответ polis не прочитан.
   */
  private static isUnclear(error: DomainError): boolean {
    const { code } = CoreErrors.SERVER_INTERNAL;
    return StudyPastWriter.isSilence(error) || error.code === code;
  }

  private static isSilence({ code }: DomainError): boolean {
    return code === CoreErrors.SERVICE_UNAVAILABLE.code;
  }
}
