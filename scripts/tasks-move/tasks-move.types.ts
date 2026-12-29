import type {
  AppTask,
  AppTaskSync,
  ListAppTasksUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import type { DomainError, InputOf, OutputOf, Result } from 'dmg-core';
import type { PlanAddress } from '../plan-file';
import type { ScriptIo } from '../script-io.types';

export type TasksMoveMode = 'plan' | 'write' | 'check' | 'back';

export type TasksMoveArgs = PlanAddress & {
  readonly mode: TasksMoveMode;
  /** Файл сверок: пишет его только `plan`; `back` он не нужен. */
  readonly file: string;
  readonly write: boolean;
};

/** Файл переноса: `write` и `check` берут всё только отсюда. */
export type TasksMoveFile = PlanAddress & {
  /** Контрольная сумма прежнего файла задач, по которому считали. */
  readonly oldSum: string;
  /** Полный список каждого вида. */
  readonly lists: readonly AppTaskSync[];
};

/** Прежняя запись задачи: одна на человека. Незнакомые поля в ней живут. */
export type OldTask = {
  readonly uuid: string;
  /** С какого мига ждёт. */
  readonly createdAt: number;
  readonly updatedAt?: number | undefined;
  readonly version?: number | undefined;
  readonly kind: string;
  readonly key: string;
  readonly refs: Readonly<Record<string, string>>;
  readonly executorId: string;
  readonly status: 'open' | 'closed';
  readonly expiresAt?: number | undefined;
  readonly remindedAt?: number | undefined;
};

/** Открытое дело школы, каким его отдаёт polis. */
export type SeenTask = OutputOf<typeof ListAppTasksUcDef>[number];

/** Дело и человек, которому о нём напоминали. */
export type Reminded = {
  readonly task: Pick<AppTask, 'kind' | 'key' | 'refs'> & {
    readonly taskId: string;
    readonly since: number;
  };
  readonly personId: string;
  readonly at: number;
};

/** Операция «Проектов» polis от имени приложения. */
export type CallTasks = <
  D extends (typeof ProjectsModuleDef)['useCases'][number],
>(
  uc: D,
  input: InputOf<D>,
) => Promise<Result<OutputOf<D>, DomainError>>;

/** Чего школа ждёт сейчас, по её собственным сверкам. */
export type WaitingTasks = {
  readonly lists: readonly AppTaskSync[];
  /** Почему списку нельзя верить; пусто — можно. */
  readonly problems: readonly string[];
};

export type TasksMovePorts = {
  readonly io: ScriptIo;
  /** Полис школы, как его знает сама школа: названный в вызове обязан совпасть. */
  readonly schoolPolisId: string;
  /** Собрать списки сверками школы; в polis они не пишут. */
  readonly waiting: (
    dbDir: string,
    address: PlanAddress,
  ) => Promise<WaitingTasks>;
  readonly tasks: (polisUrl: string) => CallTasks;
  readonly now: () => number;
};
