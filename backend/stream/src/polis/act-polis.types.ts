import type { Caller, OperationRef } from 'dmg-core';
import type { Trace } from 'dmg-core/app';
import type { StreamDeps } from '../stream.module';
import type { StepsOutcome } from './stream-polis-steps.types';

/** Чем операция или задание делится со своим действием в polis. */
export type ActPolisPort = {
  /** Сама операция: её имя — в журнале и в вызове polis. */
  readonly op: { readonly ref: OperationRef };
  readonly deps: Pick<StreamDeps, 'app' | 'facades'>;
  /** Кто вызвал операцию: от него — чтения polis; шаги идут от приложения. */
  readonly caller: Caller;
  readonly trace: Trace;
};

/** Шаг, который не прошёл. */
export type RefusedStep = Pick<
  Exclude<StepsOutcome, { kind: 'done' }>,
  'step' | 'error'
>;

/** Хранилище того, что начинают: отметки — без polis, сама запись — с ним. */
export type BegunRepo<B> = {
  marks(): Promise<
    readonly { readonly uuid: string; readonly begun?: unknown }[]
  >;
  findById(uuid: string): Promise<{ hasDone(begun: B): boolean } | undefined>;
};
