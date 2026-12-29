import type { AppTask, AppTaskDiff } from '@o-scl/domain/projects/contract';
import type { DomainError, Result } from 'dmg-core';

type Closing = ReturnType<AppTaskDiff['closing']>[number];
type Log = (name: string, text: string, meta: Record<string, unknown>) => void;

/** Чем пишет операция: её вызовы polis, её журнал и имя в нём. */
export type FactTasksPort = {
  open(task: AppTask): Promise<Result<unknown, DomainError>>;
  close(task: Closing): Promise<Result<unknown, DomainError>>;
  readonly logger: { readonly warn: Log; readonly error: Log };
  readonly name: string;
};
