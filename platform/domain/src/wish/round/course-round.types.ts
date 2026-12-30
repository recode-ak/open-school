import type {
  GetRoundUcDef,
  ListRoundProgressUcDef,
} from '@o-scl/domain/questionnaires/contract';
import type { OutputOf, Timestamp } from 'dmg-core';

/** Вариант ответа; `withText` — к нему просят уточнение словами. */
export type CourseOption = {
  readonly answer: string;
  readonly answerCode: string;
  readonly withText?: boolean | undefined;
};

type Asks = {
  readonly question: string;
  readonly questionCode: string;
  /** Показан, если на вопрос выше выбран хотя бы один из вариантов. */
  readonly condition?:
    | { readonly questionCode: string; readonly answerCodes: readonly string[] }
    | undefined;
};

/** Вопрос анкеты курса, как он лежит в пуле. */
export type CourseQuestion = Asks &
  (
    | { readonly type: 'text' }
    | {
        readonly type: 'choice';
        readonly multiple: boolean;
        readonly answers: readonly CourseOption[];
      }
  );

/** Из чего строится круг. */
export type CourseRoundAbout = {
  readonly roundId: string;
  /** id строки спрошенного; он же ключ его задачи в polis. */
  readonly askedId: string;
  /** Полис школы. */
  readonly polisId: string;
  readonly personId: string;
  readonly courseId: string;
  /** Вопросы по порядку. */
  readonly questions: readonly CourseQuestion[];
};

/** Круг, каким его отдают `getRound` и `getMyAnswer`: что из него нужно желанию. */
export type CourseRoundView = Pick<
  OutputOf<typeof GetRoundUcDef>,
  'roundId' | 'app' | 'occasion' | 'closed'
> & {
  /** Кого спросили; нет — круг открыт или спросил сам спрошенный. */
  readonly answers?: readonly { readonly personId: string }[] | undefined;
};

/** Чем анкета кончилась: человек нажал «Готово» или её прервали. */
export type CourseRoundEnd = 'finished' | 'abandoned';

/** Чья это анкета и на какой курс — по этому находят желание. */
export type CourseRoundRef = {
  readonly roundId: string;
  readonly personId: string;
  readonly courseId: string;
  /** Когда круг кончился; нет — открыт. */
  readonly closedAt?: Timestamp | undefined;
};

/** Анкета, круг которой в желании не записан: чья она и с какого дня желание её ждёт. */
export type UnrecordedRound = Pick<CourseRoundRef, 'personId' | 'courseId'> & {
  readonly since: Timestamp;
};

export type CourseRoundOutcome = CourseRoundRef & {
  readonly end: CourseRoundEnd;
};

type Progress = OutputOf<typeof ListRoundProgressUcDef>['items'][number];

/** Открытый круг, каким его отдаёт `listRoundProgress`. */
export type RoundInProgress = Pick<
  Progress,
  'roundId' | 'occasion' | 'openedAt'
> & {
  readonly asked: readonly Pick<
    Progress['asked'][number],
    'askedId' | 'personId' | 'lastSavedAt' | 'left'
  >[];
};

/** Открытая анкета желающего. */
export type OpenCourseRound = CourseRoundRef & {
  readonly askedId: string;
  readonly left: Progress['asked'][number]['left'];
  readonly openedAt: Timestamp;
  /** С какого мига молчит: последний ответ, а не отвечал — открытие. */
  readonly idleSince: Timestamp;
};

/**
 * Перенесена ли анкета из прежнего модуля. Знает тот, кто выводит id кругов; дат
 * и отметок о переносе ответ не ждёт.
 */
export type IsMovedRound = (
  round: Pick<OpenCourseRound, 'roundId' | 'askedId'>,
) => boolean;
