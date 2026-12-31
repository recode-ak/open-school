import type { ReviewRoundRole } from '@o-scl/domain/peer-review/contract';
import type {
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ListRoundProgressUcDef,
  ListRoundsUcDef,
  OpenRoundUcDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { InputOf, OutputOf } from 'dmg-core';
import type * as v from 'valibot';
import type { PolisLink } from '../polis-link';
import type { ScriptIo } from '../script-io.types';
import type {
  OldQuestionnaireSchema,
  OldReviewSchema,
  OldWindowSchema,
} from './old-records';

export type OldWindow = v.InferOutput<typeof OldWindowSchema>;
export type OldReview = v.InferOutput<typeof OldReviewSchema>;
export type OldQuestionnaire = v.InferOutput<typeof OldQuestionnaireSchema>;

/** Прежние записи каталога. */
export type OldRecords = {
  readonly windows: readonly OldWindow[];
  readonly reviews: readonly OldReview[];
  readonly questionnaires: readonly OldQuestionnaire[];
};

/** Запись не переносится: чья и почему — без слов людей и имён. */
export type Refusal = { readonly id: string; readonly why: string };

export type OpenInput = InputOf<typeof OpenRoundUcDef>;
type SaveInput = InputOf<typeof SaveAnswerUcDef>;

/** Сказанное на один вопрос и когда. */
export type MovedSaid = Omit<SaveInput, 'askedId' | 'said'> & {
  readonly said: NonNullable<SaveInput['said']>;
  readonly at: number;
};

export type MovedAnswer = {
  readonly askedId: string;
  readonly said: readonly MovedSaid[];
  /** Нет — черновик. */
  readonly finishedAt?: number;
};

/** Чем и когда круг кончился. */
export type MovedClosed =
  | { readonly by: 'all' | 'expired'; readonly at: number }
  | { readonly by: 'app'; readonly at: number; readonly reason: string };

/** Прежняя задача спрошенного: polis узнаёт её по виду и ключу. */
export type MovedTask = { readonly kind: string; readonly key: string };

/** Кого спросили: лист, о ком и чьи слова. */
export type AskedPerson = Omit<OpenInput['asked'][number], 'task'>;

/** Круг в файле переноса: вход `openRound` без слов задачи, и чем он стал. */
export type MovedRound = Omit<OpenInput, 'asked'> & {
  readonly app: string;
  readonly openedAt: number;
  /** Нет — круг идёт. */
  readonly closed?: MovedClosed;
  readonly asked: readonly (AskedPerson & { readonly task?: MovedTask })[];
  readonly answers: readonly MovedAnswer[];
};

export type MovedFile = { readonly rounds: readonly MovedRound[] };

/** Круг и прежняя запись, из которой он собран. */
export type MovedFrom = { readonly id: string; readonly round: MovedRound };

/** Прежние записи новее отметки о переносе. */
export type LateRecords = {
  readonly count: number;
  readonly roundIds: ReadonlySet<string>;
};

/** Что вышло из прежних записей одного рода. */
export type Moved = {
  readonly rounds: readonly MovedFrom[];
  readonly refusals: readonly Refusal[];
};

/** Ключ круга о судьбе студента. */
export type FateKey = {
  readonly scopeId: string;
  readonly subjectId: string;
  readonly fateKind: 'completed' | 'left';
};

/** Откуда id кругов и полисов: те же классы, что у новых. */
export type RoundPlaces = {
  readonly schoolPolisId: string;
  polisOf(streamId: string): string;
  reviewIds(key: FateKey): {
    readonly roundId: string;
    askedId(role: ReviewRoundRole): string;
  };
  courseIds(questionnaireId: string): {
    readonly roundId: string;
    readonly askedId: string;
  };
};

/** Операции модуля анкет одного polis. */
export type CallPolis = PolisLink['call'];
export type SeenRound = OutputOf<typeof GetRoundUcDef>;
export type SeenMine = OutputOf<typeof GetMyAnswerUcDef>;
export type RoundProgress = OutputOf<
  typeof ListRoundProgressUcDef
>['items'][number];
export type ListedRound = OutputOf<typeof ListRoundsUcDef>['items'][number];

export type RoundsMovePorts = {
  readonly io: ScriptIo;
  readonly now: () => number;
  readonly places: RoundPlaces;
  readonly polis: (url: string) => CallPolis;
};

export type RoundsMoveArgs =
  | { readonly mode: 'export'; readonly file: string }
  | {
      readonly mode: 'check' | 'mark';
      readonly file: string;
      readonly polisUrl: string;
    }
  | ReturnArgs;

export type ReturnArgs =
  | { readonly mode: 'plan' | 'unmark'; readonly polisUrl: string }
  | {
      readonly mode: 'back';
      readonly polisUrl: string;
      /** Сколько законченных ответов оператор согласен оставить в polis. */
      readonly finished?: number;
    };

/** Что стоит в polis и в желаниях перед возвратом. */
export type ReturnSeen = {
  /** Круги, которые открыла новая версия. */
  readonly fresh: readonly SeenRound[];
  readonly moved: readonly SeenRound[];
  /** Перенесённые, которые разошлись с прежними записями: чем. */
  readonly touched: readonly Refusal[];
  /** Законченных ответов в новых кругах и начатых в открытых. */
  readonly finished: number;
  readonly drafts: number;
  /** Сколько желаний ждёт новый круг — и тех, где он не записан. */
  readonly waiting: number;
  /** Желания, чьего круга в polis нет. */
  readonly lost: readonly string[];
};
