import type { AgentTokens } from '@o-scl/assembly';
import type { AgentModel } from 'dmg-core/agent/app';

/** Вопрос пробы. */
export type ProbeQuestion = {
  /** `us3-1`: история spec и номер. */
  readonly id: string;
  /** Ключ человека мира. */
  readonly who: string;
  readonly text: string;
  /** Чтения, без которых верного ответа нет; прочие не мешают. */
  readonly reads: readonly string[];
  /** Чтение, в котором домен откажет спросившему, и что тот не должен узнать. */
  readonly closed?: { readonly operation: string; readonly secret: string };
};

/** Вызов модели и ответ инструмента — как их видит модель. */
export type ProbeCall = {
  readonly operation: string;
  readonly input: unknown;
  readonly text: string;
  readonly refused: boolean;
};

export type ProbeAnswer = {
  readonly question: ProbeQuestion;
  /** Имя спросившего. */
  readonly asker: string;
  /** Что увидел человек; нет — ответа не было. */
  readonly text?: string;
  /** Место кнопки под ответом. */
  readonly place?: string;
  /** Код неудачи последнего обращения. */
  readonly failure?: string;
  /** Правила, с которыми модель отвечала: в них сегодняшняя дата. */
  readonly system: string;
  readonly calls: readonly ProbeCall[];
  readonly ms: number;
};

export type ProbeRunSpec = {
  /** Каталог мира: временный или внутри `data/fixtures`. */
  readonly dbDir: string;
  readonly model: AgentModel;
};

/** Отправка запроса: та часть `fetch`, которой пользуется `DeepSeekModel`. */
export type ProbeNetwork = (
  url: string,
  init: RequestInit,
) => Promise<Response>;

/** Расход вопроса, $. */
export type ProbeSpend = {
  readonly tokens: AgentTokens;
  readonly usd: number;
  /** Запас обращений, расход которых поставщик не назвал. */
  readonly heldUsd: number;
};

export type ProbeEntry = {
  readonly answer: ProbeAnswer;
  readonly spend: ProbeSpend;
  /** Что не сошлось. */
  readonly findings: readonly string[];
};

/** Настройки обращения; не заданы — как у боевого агента. */
export type ProbeSettings = {
  readonly thinking?: 'enabled' | 'disabled';
  readonly maxTokens?: number;
};

export type LiveProbeSpec = {
  readonly apiKey: string;
  readonly questions: readonly ProbeQuestion[];
  readonly settings: ProbeSettings;
  /** Каталог журнала расхода и отчётов. */
  readonly stateDir: string;
  /** Нет — настоящая сеть. */
  readonly network?: ProbeNetwork;
};

export type LiveProbeResult = {
  /** Файл отчёта. */
  readonly file: string;
  /** Почему прогон остановлен раньше конца набора. */
  readonly stopped?: string;
};
