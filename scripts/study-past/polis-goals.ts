import { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import {
  type AnyUseCaseDef,
  type DomainError,
  type OutputOf,
  type Result,
  SystemCaller,
  UseCaseDef,
} from 'dmg-core';
import { HttpCommandTransport, ModuleApi, Trace } from 'dmg-core/app';
import { warnOnlyLogger } from '../_course-client';
import type { CallGoals } from './study-past.types';

const APP = new SystemCaller({
  kind: 'app',
  module: 'scripts',
  name: 'study-past',
});
/** Больше очереди polis: оборвать ожидание раньше — не узнать исхода. */
const TIMEOUT_MS = 30_000;

/**
 * «Проекты» polis по адресу. Мимо сборки приложения: у неё между школой и polis
 * стоит временный мост (`NestedGoalsBridge`), и вложенных целей он не пишет.
 */
export class PolisGoalsLink {
  private readonly api: ModuleApi<typeof ProjectsModuleDef>;

  constructor(url: string) {
    const logger = warnOnlyLogger;
    const spec = { url, app: 'open-school', logger, timeoutMs: TIMEOUT_MS };
    this.api = new ModuleApi(
      ProjectsModuleDef,
      new HttpCommandTransport(spec),
      logger,
    );
  }

  call: CallGoals = async (uc, input) => {
    const res = await this.api.dispatch(
      UseCaseDef.commandOf(uc as AnyUseCaseDef, input as never) as never,
      APP,
      Trace.fromRequest({
        requestId: crypto.randomUUID(),
        channel: { name: 'cli' },
      }),
    );
    return res as Result<OutputOf<typeof uc>, DomainError>;
  };
}
