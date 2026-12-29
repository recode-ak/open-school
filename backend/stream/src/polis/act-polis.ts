import { GetPolisUcDef, PolisErrors } from '@o-scl/domain/polis/contract';
import type { StreamPolisPlan, StreamPolisStep } from '@o-scl/domain/stream';
import {
  type AnyErrorDef,
  type CoreError,
  CoreErrors,
  type DomainError,
  type ErrorOf,
  ok,
  type Result,
  SystemCaller,
  type Timestamp,
} from 'dmg-core';
import { ServiceUnavailable } from 'dmg-core/app';
import type { ActPolisPort, BegunRepo, RefusedStep } from './act-polis.types';
import { RefusalWords } from './refusal-words';
import { StreamPolisSteps } from './stream-polis-steps';
import type {
  CallPolis,
  SkippedSteps,
  StepsOutcome,
} from './stream-polis-steps.types';
import { UnknownRefusal } from './unknown-refusal';

/** Отказы ядра, которые уходят человеку как есть. */
const CORE = [
  CoreErrors.ACCESS_DENIED,
  CoreErrors.SERVICE_REFUSED,
  CoreErrors.SERVICE_UNAVAILABLE,
  CoreErrors.VERSION_CONFLICT,
];

/**
 * Сколько ждать учёбу, на которой polis ломается каждый раз. Действие уже
 * состоялось, а пока оно «начато», студент ни продолжить, ни уйти не может.
 */
const STUDY_FAULT_MS = 60 * 60_000;

/**
 * polis глазами действия школы: вызов от имени операции, шаги и слова об
 * отказе. Что записать до и после, знает само действие (`StudentPolisAct`,
 * `StreamPolisAct`).
 */
export class ActPolis<R extends AnyErrorDef> {
  private readonly shownCodes: ReadonlySet<string>;

  /** `refusals` — отказы polis, причину которых видит человек. */
  constructor(
    private readonly port: ActPolisPort,
    refusals: readonly R[],
  ) {
    const shown = [...refusals, ...CORE];
    this.shownCodes = new Set(shown.map(({ code }) => code));
  }

  /** Как `this.call` операции: от её имени, с её следом и человеком. */
  readonly call: CallPolis = (def, input, by = this.port.caller) => {
    const { op, deps, trace } = this.port;
    const caller = new SystemCaller(op.ref, by.person());
    return deps.facades.call(def, input, caller, trace);
  };

  /**
   * Шаг без `by` идёт от приложения: при человеке polis проверил бы его право
   * организатора, а студенту и ментору оно для таких шагов не положено.
   * `begunAt` — когда действие начато.
   */
  async perform(
    { steps, decisive }: StreamPolisPlan,
    begunAt: Timestamp | undefined,
  ): Promise<StepsOutcome> {
    const app = new SystemCaller(this.port.op.ref);
    const sender = new StreamPolisSteps(this.call);
    const now = this.now();
    const outcome = await sender.perform(steps, app, {
      decisive,
      skipsFaults: now - (begunAt ?? now) > STUDY_FAULT_MS,
    });
    if (outcome.kind === 'done') this.tellSkipped(outcome.skipped ?? []);
    return outcome;
  }

  /** Действие кончено, и повторять пропущенное некому: скажет только журнал. */
  private tellSkipped(skipped: readonly SkippedSteps[]): void {
    for (const { steps, error } of skipped) {
      const [first] = steps;
      const code = UnknownRefusal.codeOf(error);
      this.port.deps.app.logger.error(
        this.port.op.ref.name,
        first?.task
          ? `polis не принял дело, исправит сверка: ${first.name} — ${code}`
          : `polis не принял учёбу: ${first?.name} — ${code}`,
        first?.task
          ? { ...ActPolis.about(first), error }
          : { studentId: first?.study?.studentId, error },
      );
    }
  }

  /** Какое дело не принято: без этого строка журнала ни о чём. */
  private static about(step: StreamPolisStep) {
    if (step.name !== 'openAppTask' && step.name !== 'closeAppTask') return {};
    const { kind, key } = step.input;
    return { kind, key };
  }

  /** Решающий шаг уже записан: шлём только то, что после него. */
  resume(
    { steps, decisive }: StreamPolisPlan,
    begunAt: Timestamp | undefined,
  ): Promise<StepsOutcome> {
    const after = steps.findIndex(StreamPolisSteps.decisive(decisive)) + 1;
    return this.perform({ steps: steps.slice(after), decisive }, begunAt);
  }

  /** Кто ведёт полис; отказ — как его дал polis. */
  async organizers(
    polisId: string,
  ): Promise<Result<ReadonlySet<string>, DomainError>> {
    const res = await this.call(GetPolisUcDef, { polisId });
    if (!res.ok) return res;
    const leading = res.value.members.filter(
      (it) => it.organizerSince !== undefined,
    );
    return ok(new Set(leading.map((it) => it.person.personId)));
  }

  now(): Timestamp {
    return this.port.deps.app.clock();
  }

  /** Полис не прочитан до «начато»: действия не было, пусть нажмут позже. */
  unopened(error: DomainError, meta: Record<string, unknown>): CoreError {
    if (error.code !== CoreErrors.SERVICE_UNAVAILABLE.code) {
      const code = UnknownRefusal.codeOf(error);
      this.port.deps.app.logger.warn(
        this.port.op.ref.name,
        code === PolisErrors.NOT_FOUND.code
          ? 'Полиса нет в polis: действие отложено'
          : `polis не отдал полис: ${code}`,
        meta,
      );
    }
    return CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
  }

  /**
   * Отказ нажавшему — словами школы; что сказал polis, остаётся в журнале.
   * Отказ, которого школа не ждала, — её ошибка: человеку она не объяснит.
   * `action` — что начинали: от него зависят слова.
   */
  shown(refused: RefusedStep, meta: Record<string, unknown>, action?: string) {
    const { step, error } = refused;
    if (!this.shownCodes.has(error.code)) return this.failed(refused, meta);
    const told = RefusalWords.of(error, action);
    if (told !== error) {
      this.port.deps.app.logger.warn(
        this.port.op.ref.name,
        `polis отказал действию: ${step} — ${error.code}`,
        { ...meta, error },
      );
    }
    // Код — из объявленных отказов или базовых: ровно этот тип
    return told as ErrorOf<R> | CoreError;
  }

  /**
   * Довёл ли разбор то самое действие, пока операция ждала polis. Ещё пробует,
   * снял по отказу polis или запись не прочитать — нет: о том, чем кончится,
   * скажет он.
   */
  async isDone<B>(
    repo: BegunRepo<B>,
    uuid: string,
    begun: B | undefined,
  ): Promise<boolean> {
    const mark = (await repo.marks()).find((it) => it.uuid === uuid);
    if (!begun || !mark || mark.begun !== undefined) return false;
    try {
      const stored = await repo.findById(uuid);
      return stored?.hasDone(begun) === true;
    } catch (error) {
      if (error instanceof ServiceUnavailable) return false;
      throw error;
    }
  }

  /** Причина отказа словами — тому, кто нажал давно и ответа не видел. */
  reason(error: DomainError, action?: string): string {
    return this.shownCodes.has(error.code)
      ? RefusalWords.of(error, action).label
      : 'Сбой на нашей стороне';
  }

  /** Шаг не прошёл по вине школы: в журнал — всё, человеку — «сбой». */
  failed({ step, error }: RefusedStep, meta: Record<string, unknown>) {
    this.port.deps.app.logger.error(
      this.port.op.ref.name,
      `polis отказал действию: ${step} — ${error.code}`,
      { ...meta, error },
    );
    return CoreErrors.SERVER_INTERNAL.make();
  }
}
