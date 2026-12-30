import {
  type AppTaskClosing,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import type { Timestamp } from 'dmg-core';
import type { AwaitedReviews, PolisTask } from './stream-holds.types';
import {
  REVIEW_ROUND_TASKS,
  REVIEW_TASK_PREFIX,
  STREAM_TASK_KINDS,
} from './stream-tasks.const';
import { STUDY_LESSON } from './study-tasks.const';

/** Дело школы: его вид и ключ. */
type SchoolTask = NonNullable<PolisTask['app']>;

/**
 * DQS: что держит полис потока. Открытая задача не даёт его закрыть; школа
 * закрывает сама своё последнее — «Завершить поток» и дела с вышедшим сроком,
 * кроме задач кругов отзывов: их закрывает polis. Уроки не в счёт: их закрывает
 * вместе с целями само завершение.
 *
 * @see ./stream-holds.dqs.test.ts
 */
export class StreamHoldsDqs {
  private readonly open: readonly PolisTask[];

  constructor(
    private readonly tasks: readonly PolisTask[],
    private readonly at: Timestamp,
  ) {
    this.open = tasks.filter(
      (task) =>
        task.closed === undefined &&
        StreamHoldsDqs.own(task)?.kind !== STUDY_LESSON,
    );
  }

  /** Завершить нельзя: ждут того, чего школа не закроет. */
  isHeld(): boolean {
    return this.awaited().length > 0;
  }

  /** Открытого нет, кроме «Завершить поток»: истёкшее ещё закроет его модуль. */
  isEmpty(): boolean {
    return this.open.every(
      (task) =>
        StreamHoldsDqs.own(task)?.kind === STREAM_TASK_KINDS.completable,
    );
  }

  /** Что школа закрывает перед завершением. */
  closing(): AppTaskClosing[] {
    return this.open.flatMap((task) => {
      const app = StreamHoldsDqs.own(task);
      const outcome = app && this.outcomeOf(app);
      return outcome ? [{ kind: app.kind, key: app.key, outcome }] : [];
    });
  }

  /** Держат одни отзывы; держит что-то ещё или ничего — нет. */
  reviews(): AwaitedReviews | undefined {
    const awaited = this.awaited();
    const reviews = awaited.flatMap(({ people = [], ...task }) => {
      const app = StreamHoldsDqs.own(task);
      return app?.kind.startsWith(REVIEW_TASK_PREFIX)
        ? [{ people, expiresAt: app.expiresAt }]
        : [];
    });
    if (reviews.length === 0 || reviews.length < awaited.length) {
      return undefined;
    }
    const personIds = reviews.flatMap(({ people }) =>
      people
        .filter(({ declinedAt }) => declinedAt === undefined)
        .map(({ person }) => person.personId),
    );
    const ends = reviews.flatMap(({ expiresAt }) => expiresAt ?? []);
    const until = Math.max(...ends);
    // Прошедший срок не называем: круг ждёт, пока его закроет polis
    const isKnown = ends.length === reviews.length && until > this.at;
    return {
      personIds: [...new Set(personIds)],
      ...(isKnown && { until }),
    };
  }

  /** Названия всего, что держит, кроме отзывов. */
  others(): string[] {
    return this.awaited()
      .filter(
        (task) =>
          !StreamHoldsDqs.own(task)?.kind.startsWith(REVIEW_TASK_PREFIX),
      )
      .map(({ text }) => text);
  }

  /** Когда закрыли последнее из того, что держало; ничего не держало — нет. */
  lastClosedAt(): Timestamp | undefined {
    const closed = this.tasks.flatMap((task) => {
      const kind = StreamHoldsDqs.own(task)?.kind;
      const isOther =
        kind !== STUDY_LESSON && kind !== STREAM_TASK_KINDS.completable;
      return isOther && task.closed ? [task.closed.at] : [];
    });
    return closed.length > 0 ? Math.max(...closed) : undefined;
  }

  private awaited(): readonly PolisTask[] {
    return this.open.filter((task) => {
      const app = StreamHoldsDqs.own(task);
      return !app || this.outcomeOf(app) === undefined;
    });
  }

  /** Чем кончается дело вместе с потоком; нет — его ещё ждут. */
  private outcomeOf({ kind, expiresAt }: SchoolTask) {
    if (kind === STREAM_TASK_KINDS.completable) return 'done' as const;
    if (REVIEW_ROUND_TASKS.includes(kind)) return undefined;
    return expiresAt !== undefined && expiresAt <= this.at
      ? ('expired' as const)
      : undefined;
  }

  /** Закрыть можно только своё: чужое держит, каким бы видом ни назвалось. */
  private static own({ app }: PolisTask): SchoolTask | undefined {
    return app?.name === SCHOOL_APP ? app : undefined;
  }
}
