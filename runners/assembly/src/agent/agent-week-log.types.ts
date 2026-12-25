import type { Timestamp } from 'dmg-core';
import type { AgentCall, AgentRequest } from 'dmg-core/agent/app';
import type { Clock } from 'dmg-core/app';
import type { Logger } from '../logger';
import type { AgentTokens } from './agent-usage.types';

/** Чем пользуется `AgentWeekLog`. */
export type AgentWeekLogSpec = {
  readonly path: string;
  readonly clock: Clock;
  readonly logger: Logger;
};

/** Чем кончился вопрос. */
export type AgentOutcome =
  | { readonly answer: string }
  | { readonly failure: string };

/** Вопрос, на который ещё отвечают. */
export type OpenQuestion = {
  readonly startedAt: Timestamp;
  request: AgentRequest;
  requests: number;
  /** Вызовы последнего ответа: их итогов в запросе ещё нет. */
  pending: readonly AgentCall[];
  tokens: AgentTokens;
  usd: number;
};

/** Вызванная операция; не исполнена — без `refused` и `size`. */
export type AgentWeekCall = Pick<AgentCall, 'tool' | 'input'> & {
  readonly refused?: boolean;
  /** Знаков в ответе операции: самого ответа в записи нет. */
  readonly size?: number;
};

/** Строка записи недели. */
export type AgentWeekLine = AgentOutcome & {
  /** ISO, UTC. */
  readonly at: string;
  readonly askedBy: string;
  readonly question: string;
  readonly calls: readonly AgentWeekCall[];
  readonly ms: number;
  readonly tokens: AgentTokens;
  readonly usd: number;
};
