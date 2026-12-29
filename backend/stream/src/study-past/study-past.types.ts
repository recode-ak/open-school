import type {
  AddGoalUcDef,
  ImportGoalUcDef,
  OpenAppTaskUcDef,
  StartGoalUcDef,
} from '@o-scl/domain/projects/contract';
import type {
  StreamAr,
  StreamParticipant,
  StreamPolisStep,
  StudentAr,
} from '@o-scl/domain/stream';
import type { AbandonCause } from '@o-scl/domain/stream/contract';
import type { InputOf } from 'dmg-core';

/** Вызов polis из файла переноса: повтор файла повторяет его дословно. */
export type StudyPastCall =
  | {
      readonly uc: 'importGoal';
      readonly input: InputOf<typeof ImportGoalUcDef>;
    }
  | { readonly uc: 'addGoal'; readonly input: InputOf<typeof AddGoalUcDef> }
  | { readonly uc: 'startGoal'; readonly input: InputOf<typeof StartGoalUcDef> }
  | {
      readonly uc: 'openAppTask';
      readonly input: InputOf<typeof OpenAppTaskUcDef>;
    };

/** Ссылки записи на учёбу в polis: их пишут, когда polis сверен. */
export type StudyPastLinks = NonNullable<StreamPolisStep['study']> & {
  /** Версия записи, по которой считали: другая — учёба ушла вперёд. */
  readonly version: number;
};

/** Запись школы и её версия: другая версия — школа ушла вперёд. */
export type StudyPastVersion = Pick<StudyPastLinks, 'studentId' | 'version'>;

/** Чем кончилась запись ссылок: `changed` — запись не та, по которой считали. */
export type StudyPastLinked = 'written' | 'already' | 'changed';

/** Учёба потоков школы и всё, что нужно для её переноса. */
export type StudyPastSource = {
  readonly schoolPolisId: string;
  readonly streams: readonly StreamAr[];
  readonly students: readonly StudentAr[];
  /** По id потока: дни ухода и исхода в polis вернее школьных. */
  readonly participants: ReadonlyMap<string, readonly StreamParticipant[]>;
  /** Имена людей по id. */
  readonly names: ReadonlyMap<string, string>;
  /** По id полиса: имена верхних целей, которые там уже есть. */
  readonly taken: ReadonlyMap<string, readonly string[]>;
  /** Сегодня по UTC: дней позже polis не примет. */
  readonly today: string;
};

/** Счёт одной группы потоков; `left`, `ended` — остановленные проекты ушедших и тех, чей исход раньше конца программы. */
export type StudyPastCount = {
  readonly records: number;
  readonly studentGoals: number;
  readonly projects: number;
  readonly completed: number;
  readonly left: number;
  readonly ended: number;
  readonly open: number;
  /** Уроков начато и из них закончено. */
  readonly begun: number;
  readonly done: number;
};

export type StudyPastNumbers = {
  readonly finished: StudyPastCount;
  readonly running: StudyPastCount;
};

/** Сколько целей студентов остановил уход, по причинам. */
export type StudyPastCauses = Readonly<Record<AbandonCause, number>>;

export type StudyPastPlan = {
  /** По порядку записи: цель студента, её проекты; в конце — текущие уроки. */
  readonly calls: readonly StudyPastCall[];
  readonly links: readonly StudyPastLinks[];
  readonly numbers: StudyPastNumbers;
  readonly causes: StudyPastCauses;
  /** Почему писать нельзя: записанное в polis не исправить. */
  readonly problems: readonly string[];
  /** Записи, где день конца сдвинут на последний день учёбы. */
  readonly shifted: readonly string[];
  /** Записи без единого шага: учёбы не было, целей не будет. */
  readonly idle: readonly string[];
  /** Записи, чьего имени школа не знает. */
  readonly nameless: readonly string[];
};

/** Урок прошлого; `to` нет — идёт. */
export type PastLesson = {
  readonly lessonId: string;
  readonly row: InputOf<typeof OpenAppTaskUcDef>;
  readonly from: string;
  readonly to?: string;
  readonly outcome?: 'done' | 'cancelled';
};

/** Чем цель закрыта: день и слова. */
export type PastClosed = NonNullable<InputOf<typeof ImportGoalUcDef>['closed']>;

/** Цель, какой её заводят правила учёбы: id и руководитель у неё есть всегда. */
export type PastGoal = {
  readonly projectId: string;
  readonly managerId: string;
  readonly name: string;
  readonly result: string;
};

export type PastProject = {
  readonly goal: PastGoal;
  readonly lessons: readonly PastLesson[];
  readonly closed?: PastClosed;
};

export type PastStudentGoal = {
  readonly goal: PastGoal;
  readonly polisId: string;
  readonly personId: string;
  readonly projects: readonly PastProject[];
  readonly closed?: PastClosed;
};

/** Учёба одной записи, разложенная по целям. */
export type PastStudyTree = {
  readonly goals: readonly PastStudentGoal[];
  readonly links?: StudyPastLinks;
  /** Причины уходов, остановивших цели студента. */
  readonly causes: readonly AbandonCause[];
  readonly problems: readonly string[];
  readonly isShifted: boolean;
};
