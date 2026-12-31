import type { CallPolis } from '../rounds-move/rounds-move.types';
import type { ScriptIo } from '../script-io.types';

/** Разобранный вызов команды. */
export type RehearsalArgs = {
  /** Копия данных школы: с ней бот и работает. */
  readonly copy: string;
  readonly polisUrl: string;
  readonly minutes: number;
  /** На сколько часов вперёд часы бота. */
  readonly shiftHours: number;
  readonly feedPort: number;
  /** Каталог другой версии школы; нет — эта. */
  readonly bot?: string;
};

/** Обязательные задания, без которых прогон ничего не значит. */
export type JobTrouble = {
  readonly missing: readonly string[];
  readonly failing: readonly string[];
};

/** Вызовы Bot API числами. */
export type CallCounts = {
  readonly methods: Readonly<Record<string, number>>;
  readonly toPeople: number;
  /** Скольким разным людям. */
  readonly people: number;
  readonly toGroups: number;
};

/** Чем пользуется снятие отзыва; в тестах подменяется. */
export type TakeOffPorts = {
  readonly io: ScriptIo;
  readonly polis: (url: string) => CallPolis;
  /** Каталоги, которых не касаться. */
  readonly live: readonly string[];
};
