import type {
  StudyPastCall,
  StudyPastLinked,
  StudyPastLinks,
  StudyPastPlan,
  StudyPastSource,
  StudyPastVersion,
} from '@o-scl/be-stream';
import type { ProjectsModuleDef } from '@o-scl/domain/projects/contract';
import type { ReportsModuleDef } from '@o-scl/domain/reports/contract';
import type { DomainError, InputOf, OutputOf, Result } from 'dmg-core';
import type { ScriptIo } from '../script-io.types';

export type StudyPastMode = 'mark' | 'plan' | 'write' | 'check' | 'sync';

export type StudyPastArgs = {
  readonly mode: StudyPastMode;
  readonly polisUrl: string;
  readonly schoolPolisId: string;
  /** Файл вызовов: пишет его только `plan`, `mark` в него не смотрит. */
  readonly file: string;
  readonly write: boolean;
};

/** Операция «Проектов» polis от имени приложения. */
export type CallGoals = <
  D extends (typeof ProjectsModuleDef)['useCases'][number],
>(
  uc: D,
  input: InputOf<D>,
) => Promise<Result<OutputOf<D>, DomainError>>;

/** Операция «Отчётности» polis от имени приложения. */
export type CallReports = <
  D extends (typeof ReportsModuleDef)['useCases'][number],
>(
  uc: D,
  input: InputOf<D>,
) => Promise<Result<OutputOf<D>, DomainError>>;

/** Школьная сторона переноса. */
export interface StudySchool {
  /** План по записям школы; `taken` — имена, занятые в polis. */
  plan(today: string, taken: StudyPastSource['taken']): Promise<StudyPastPlan>;
  /** Полисы всех потоков школы. */
  polisIds(): Promise<readonly string[]>;
  versions(): Promise<readonly StudyPastVersion[]>;
  link(item: StudyPastLinks): Promise<StudyPastLinked>;
  /** Лежат ли у записи эти ссылки. */
  hasLinks(item: StudyPastLinks): Promise<boolean>;
  /** Прогон сверки уроков; `changed` — сколько открыто и закрыто. */
  syncLessons(): Promise<{ readonly changed: number; readonly failed: number }>;
}

/**
 * Метки отчётности polis: помеченное он за итогом дня не читает и модели не
 * отдаёт.
 */
export interface ReportingMarks {
  /** Действующая метка полиса, и поставленная снаружи; нет — не помечен. */
  active(polisId: string): Promise<string | undefined>;
  /** Поставить `auto` от имени приложения: действует на всё внутри. */
  setAuto(polisId: string): Promise<void>;
}

export type StudyPastPorts = {
  readonly io: ScriptIo;
  /** Полис школы, как его знает сама школа: названный в вызове обязан совпасть. */
  readonly schoolPolisId: string;
  readonly school: (dbDir: string, args: StudyPastArgs) => Promise<StudySchool>;
  readonly goals: (polisUrl: string) => CallGoals;
  readonly marks: (polisUrl: string) => ReportingMarks;
  readonly wait: (ms: number) => Promise<void>;
  readonly now: () => number;
};

/** Файл переноса: `write` и `check` берут всё только отсюда. */
export type StudyPastFile = {
  readonly polisUrl: string;
  readonly schoolPolisId: string;
  /** Все записи школы, по которым считали. */
  readonly versions: readonly StudyPastVersion[];
  readonly calls: readonly StudyPastCall[];
  readonly links: readonly StudyPastLinks[];
  readonly numbers: StudyPastPlan['numbers'];
};

/** Цель глазами сверки: и та, что в файле, и та, что в polis. */
export type SeenGoal = {
  readonly projectId: string;
  /** Внешняя; нет — цель верхняя. */
  readonly goalId?: string;
  readonly name: string;
  readonly result: string;
  readonly managerId: string;
  readonly day?: string;
  /** Ход вложенной; у верхней его нет. */
  readonly step?: string;
  readonly closed?: {
    readonly outcome: string;
    readonly day?: string;
    readonly words?: string;
  };
};

/** Урок глазами сверки; `to` нет — идёт. */
export type SeenLesson = {
  readonly goalId: string;
  readonly key: string;
  readonly text: string;
  readonly personId: string;
  readonly from?: string;
  readonly to?: string;
  readonly outcome?: string;
};

export type SeenStudy = {
  readonly goals: readonly SeenGoal[];
  readonly lessons: readonly SeenLesson[];
};

/** Чем кончилась запись в polis. */
export type WriteOutcome =
  | {
      readonly kind: 'done';
      readonly written: number;
      readonly already: number;
    }
  | {
      /**
       * `silent` — исход последнего вызова неизвестен; `broken` — polis
       * сломался внутри вызова: цель или уроки могли лечь без истории.
       */
      readonly kind: 'refused' | 'silent' | 'broken';
      readonly written: number;
      readonly already: number;
      /** Номер вызова в файле, с единицы. */
      readonly at: number;
      readonly call: StudyPastCall;
      readonly code: string;
    };
