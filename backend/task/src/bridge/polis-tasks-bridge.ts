import { AppTaskList, type AppTaskSync } from '@o-scl/domain/projects/contract';
import type { OpenTasksUcDef, SyncTasksUcDef } from '@o-scl/domain/task';
import type { Timestamp } from 'dmg-core';
import type { AppMode, ParsedInputOf } from 'dmg-core/app';
import type { TaskDeps } from '../task.module';

type Open = ParsedInputOf<typeof OpenTasksUcDef>;
type Sync = ParsedInputOf<typeof SyncTasksUcDef>;

/** Что сделать — словами вида, без имён: в polis текст видят все и навсегда. */
const TEXTS: Readonly<Record<string, string>> = {
  'stream.groupJoinRequest': 'Разобрать заявку в группу студентов',
  'stream.groupOutsider': 'Решить, оставить ли участника в группе студентов',
  'stream.enrollmentRequest': 'Разобрать заявку в поток',
  'stream.returnRequest': 'Решить, вернуть ли студента в поток',
  'stream.studyStalled': 'Решить, как быть с учёбой',
  'stream.studentIdle': 'Спросить студента, нужна ли помощь',
  'stream.outcomeDue': 'Поставить итог студенту',
  'stream.startDue': 'Запустить поток',
  'stream.completable': 'Завершить поток',
};

/**
 * МОСТ ДО ФАЗЫ 3 работы 2026-12-27-tasks-on-polis. Команды `openTasks`,
 * `closeTasks`, `syncTasks` остались у видов «Потоков», а дела уже в polis:
 * здесь прежний вход становится входом операций polis. Срока ни у
 * одного из них нет. Новых видов сюда не добавлять. В фазе 3 удалить вместе с
 * тремя командами и `TaskDeps.polisOf` (D-DEBT-69).
 *
 * Другой `since` у открытого дела мост не правит: владельцы называют миг
 * события, а сверка — миг своей записи, и дело закрывалось бы и открывалось
 * заново с каждой сверкой.
 *
 * @see ./polis-tasks-bridge.test.ts
 */
export class PolisTasksBridge {
  constructor(private readonly polisOf: TaskDeps['polisOf']) {}

  /** С мостом школу не выпускают: дела «Потоков» пишутся не вместе с командой. */
  static guard(mode: AppMode): void {
    if (mode !== 'production') return;
    throw new Error(
      'Дела «Потоков» идут в polis через мост: до его снятия в production нельзя (D-DEBT-69)',
    );
  }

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

  /** Полный список вида для `syncAppTasks`. */
  list({ kind, items }: Sync, at: Timestamp): AppTaskList {
    return AppTaskList.of(
      kind,
      items.map((item) => this.row(item, kind, at)),
    );
  }

  private row(
    { key, refs, executorIds, since }: Sync['items'][number],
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
    };
  }
}
