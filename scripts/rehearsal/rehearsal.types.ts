import type { SaveAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import type { InputOf } from 'dmg-core';
import type { CallPolis, SeenMine } from '../rounds-move/rounds-move.types';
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

/** Запись журнала операций бота: что сделано и о чём объявлено. */
export type Operation = {
  readonly kind: string;
  readonly op: string;
  readonly result: {
    readonly ok: boolean;
    readonly output?: {
      readonly processed?: number;
      readonly failed?: number;
    };
  };
  readonly events?: readonly {
    readonly name: string;
    readonly eventId: string;
  }[];
};

/** Одно уведомление человеку. */
export type SentKind = {
  /** «задание → модуль/уведомление». */
  readonly kind: string;
  readonly person: string;
  /** Об отзывах или анкетах. */
  readonly isAsked: boolean;
};

/** Вызовы Bot API числами. */
export type CallCounts = {
  readonly methods: Readonly<Record<string, number>>;
  readonly toPeople: number;
  /** Скольким разным людям. */
  readonly people: number;
  readonly toGroups: number;
};

/** Чем пользуется шаг, пишущий в пробный polis; в тестах подменяется. */
export type TrialPorts = {
  readonly io: ScriptIo;
  readonly polis: (url: string) => CallPolis;
  /** Каталоги, которых не касаться. */
  readonly live: readonly string[];
};

/** Проверенное место шага: копия школы и пробный polis, куда её перенесли. */
export type TrialPlace = {
  readonly path: string;
  readonly polisUrl: string;
  readonly call: CallPolis;
};

/** Вопрос круга, каким его видит спрошенный. */
export type TrialQuestion =
  SeenMine['sheet']['parts'][number]['questions'][number];

/** Ответ на вопрос целиком — то, что записывают. */
export type TrialSaid = NonNullable<InputOf<typeof SaveAnswerUcDef>['said']>;
