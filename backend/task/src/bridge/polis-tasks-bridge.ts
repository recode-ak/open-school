import { AppTaskList, type AppTaskSync } from '@o-scl/domain/projects/contract';
import {
  type CloseTasksUcDef,
  type OpenTasksUcDef,
  type PolisTask,
  type SyncTasksUcDef,
  WaitingTask,
} from '@o-scl/domain/task';
import type { Timestamp } from 'dmg-core';
import type { ParsedInputOf } from 'dmg-core/app';
import type { TaskDeps } from '../task.module';

type Open = ParsedInputOf<typeof OpenTasksUcDef>;
type Sync = ParsedInputOf<typeof SyncTasksUcDef>;

/** Что сделать — словами вида, без имён: в polis текст видят все и навсегда. */
const TEXTS: Readonly<Record<string, string>> = {
  'stream.groupJoinRequest': 'Разобрать заявку в группу студентов',
  'stream.groupOutsider': 'Решить, оставить ли участника в группе студентов',
  'stream.enrollmentRequest': 'Разобрать заявку в поток',
  'stream.returnRequest': 'Решить, вернуть ли студента в поток',
  'stream.studyStalled': 'Вернуться к учёбе',
  'stream.studentIdle': 'Узнать, почему студент не занимается',
  'stream.outcomeDue': 'Подвести итог студента',
  'stream.startDue': 'Запустить поток',
  'stream.completable': 'Завершить поток',
  'questionnaire.complete': 'Закончить анкету',
  'peer-review.mentorReview': 'Написать отзыв о студенте',
  'peer-review.subjectReviews': 'Написать отзывы о потоке',
};

/**
 * МОСТ ДО ФАЗЫ 3 работы 2026-12-27-tasks-on-polis. Команды `openTasks`,
 * `closeTasks`, `syncTasks` остались у видов «Потоков», а дела уже в polis:
 * здесь прежний вход становится входом операций polis. Новых видов сюда не
 * добавлять. В фазе 3 удалить вместе с тремя командами и `TaskDeps.polisOf`.
 *
 * Другой `since` у открытого дела мост не правит: владельцы называют миг
 * события, а сверка — миг своей записи, и дело закрывалось бы и открывалось
 * заново с каждой сверкой.
 *
 * @see ./polis-tasks-bridge.test.ts
 */
export class PolisTasksBridge {
  constructor(private readonly polisOf: TaskDeps['polisOf']) {}

  /** Вход `openAppTask`; ждать некого — `undefined`. */
  opening({ executorIds, quiet, kind, ...said }: Open, at: Timestamp) {
    return executorIds.length === 0
      ? undefined
      : {
          kind,
          ...this.row({ ...said, executorIds, since: at }, kind, at),
          ...(quiet && { quiet: true as const }),
        };
  }

  /** Дела вида, которым вышел срок: сверка закрыла бы их «отменено». */
  expired(
    rows: readonly PolisTask[],
    kind: string,
    at: Timestamp,
  ): (ParsedInputOf<typeof CloseTasksUcDef> & { outcome: 'expired' })[] {
    return WaitingTask.own(rows, [kind])
      .filter((task) => task.isExpired(at))
      .map(({ key }) => ({ kind, key, outcome: 'expired' }));
  }

  /** Полный список вида для `syncAppTasks`, без истёкших. */
  list({ kind, items }: Sync, at: Timestamp): AppTaskList {
    return AppTaskList.of(
      kind,
      items
        .filter(({ expiresAt }) => expiresAt === undefined || expiresAt > at)
        .map((item) => this.row(item, kind, at)),
    );
  }

  private row(
    { key, refs, executorIds, since, expiresAt }: Sync['items'][number],
    kind: string,
    at: Timestamp,
  ): AppTaskSync['items'][number] {
    const text = TEXTS[kind];
    if (text === undefined) throw new Error(`Мост не знает вида ${kind}`);
    return {
      ...{ key, text, refs },
      personIds: [...new Set(executorIds)],
      polisId: this.polisOf(refs),
      since: since ?? at,
      ...(expiresAt !== undefined && { expiresAt }),
    };
  }
}
