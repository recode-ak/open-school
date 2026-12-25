import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { LocalZone } from '@o-scl/kernel';
import type { PersonCaller, Timestamp } from 'dmg-core';
import type { Clock, Trace } from 'dmg-core/app';
import * as v from 'valibot';
import type { Logger } from '../logger';
import type { OpenSchoolCallerResolver } from '../open-school-caller-resolver';
import type { AgentUsageFile } from './agent-usage-file';

/** Кто спрашивал — строка отчёта. */
export const AGENT_GROUPS = [
  'student',
  'guest',
  'mentor',
  'organizer',
  'moderator',
] as const;
export type AgentGroup = (typeof AGENT_GROUPS)[number];

const Count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));

/** День человека: принятые вопросы и отказы по пределу. */
const PersonDay = v.object({
  group: v.picklist(AGENT_GROUPS),
  questions: Count,
  refusals: Count,
});

/** Токены поставщика: вход из кэша, вход мимо кэша, выход. */
const Tokens = v.object({ hit: Count, miss: Count, output: Count });
export type AgentTokens = Readonly<v.InferOutput<typeof Tokens>>;

const UsageDay = v.object({
  /** По uuid человека. */
  people: v.record(v.string(), PersonDay),
  failures: Count,
  tokens: Tokens,
  usd: v.pipe(v.number(), v.minValue(0)),
});
export type AgentUsageDay = v.InferOutput<typeof UsageDay>;

/** Уровни баланса по убыванию: на `empty` агент уже не отвечает. */
export const BALANCE_LEVELS = ['enough', 'low', 'empty'] as const;
export type BalanceLevel = (typeof BALANCE_LEVELS)[number];

/** Содержимое файла счёта. Имён, вопросов и ответов здесь нет. */
export const AgentUsageState = v.object({
  version: v.literal(1),
  /** Первый старт с ключом: от него считается неделя отчёта. */
  launchedAt: v.optional(Count),
  /** По дню школы `ГГГГ-ММ-ДД`. */
  days: v.record(v.string(), UsageDay),
  /** Какой уровень баланса знают администраторы. */
  balance: v.picklist(BALANCE_LEVELS),
  /** Отчёт недели отправлен. */
  reported: v.boolean(),
});
export type AgentUsageState = v.InferOutput<typeof AgentUsageState>;

/** Можно ли спросить модель; `unknown` — спросивший не распознан. */
export type AgentAdmission = 'open' | 'limit' | 'unknown';

/** Чем пользуется `AgentUsage`. */
export type AgentUsageSpec = {
  readonly file: AgentUsageFile;
  readonly clock: Clock;
  readonly zone: LocalZone;
  readonly logger: Logger;
  /** Функция: резолвер создаётся позже модели — над готовым приложением. */
  readonly callers: () => Pick<OpenSchoolCallerResolver, 'resolve'>;
  /** Учится ли человек сейчас: есть живая запись в потоке. */
  readonly studies: AgentStudies;
};

/** Спросивший, которого распознал резолвер. */
export type AgentAsker = PersonCaller<OpenSchoolSubject>;
export type AgentStudies = (
  caller: AgentAsker,
  trace: Trace,
) => Promise<boolean>;

/** Настройка `DeepSeekBalance`. */
export type DeepSeekBalanceSpec = {
  readonly apiKey: string;
  readonly logger: Logger;
};

/** Сумма на счёте поставщика. */
export type MoneyAmount = {
  readonly currency: 'USD' | 'CNY';
  readonly total: number;
};

/** Счёт поставщика. */
export type AgentBalance = {
  /** Пусто — только на уровне `empty`. */
  readonly amounts: readonly MoneyAmount[];
  readonly level: BalanceLevel;
};

/** Чем пользуется `AgentWatch`. */
export type AgentWatchSpec = {
  readonly file: AgentUsageFile;
  readonly clock: Clock;
  readonly zone: LocalZone;
  readonly logger: Logger;
  /** Баланс; `undefined` — прочитать не вышло. */
  readonly balance: { read(): Promise<AgentBalance | undefined> };
  /** Сообщение администраторам; `true` — дошло хотя бы одному. Нет — писать некому. */
  readonly notify: ((text: string) => Promise<boolean>) | undefined;
  /** Как часто проверять, мс; по умолчанию — час. */
  readonly everyMs?: number;
};

/** Дни отчёта и моменты, между которыми они прошли. */
export type AgentReportSpec = {
  readonly days: readonly AgentUsageDay[];
  readonly from: Timestamp;
  readonly to: Timestamp;
};
