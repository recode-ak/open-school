import {
  type AnyModuleDef,
  type AnyUseCaseDef,
  type Caller,
  type DomainError,
  type InputOf,
  type OutputOf,
  type Result,
  SystemCaller,
  UseCaseDef,
} from 'dmg-core';
import { HttpCommandTransport, ModuleApi, Trace } from 'dmg-core/app';
import { warnOnlyLogger } from './_course-client';

/** Больше очереди polis: оборвать ожидание раньше — не узнать исхода. */
const TIMEOUT_MS = 30_000;

/**
 * Операции одного модуля polis по адресу. Мимо сборки приложения: её срок
 * ответа рассчитан на экран, а запись цели с уроками под нагрузкой дольше.
 */
export class PolisLink {
  private readonly api: ModuleApi<AnyModuleDef>;

  private readonly caller: SystemCaller;

  /** `script` — какой скрипт это делает. */
  constructor(url: string, module: AnyModuleDef, script: string) {
    const name = script;
    this.caller = new SystemCaller({ kind: 'app', module: 'scripts', name });
    const logger = warnOnlyLogger;
    const spec = { url, app: 'open-school', logger, timeoutMs: TIMEOUT_MS };
    this.api = new ModuleApi(module, new HttpCommandTransport(spec), logger);
  }

  /** `caller` — чьим именем; нет — сам скрипт. */
  call = async <D extends AnyUseCaseDef>(
    uc: D,
    input: InputOf<D>,
    caller: Caller = this.caller,
  ): Promise<Result<OutputOf<D>, DomainError>> => {
    const res = await this.api.dispatch(
      UseCaseDef.commandOf(uc as AnyUseCaseDef, input as never) as never,
      caller,
      Trace.fromRequest({
        requestId: crypto.randomUUID(),
        channel: { name: 'cli' },
      }),
    );
    return res as Result<OutputOf<D>, DomainError>;
  };
}
