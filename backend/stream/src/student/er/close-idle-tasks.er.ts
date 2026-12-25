import {
  CloseIdleTasksErDef,
  STREAM_TASK_KINDS,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { CloseTasksUcDef } from '@o-scl/domain/task/contract';
import { type InputOf, ok, type SystemCaller } from 'dmg-core';
import {
  type ReactionEnvelopeOf,
  ReactionFromDef,
  type Trace,
  type UnitOfWork,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Def = typeof CloseIdleTasksErDef;
type Closing = Pick<InputOf<typeof CloseTasksUcDef>, 'kind' | 'outcome'>;

const { studyStalled, studentIdle } = STREAM_TASK_KINDS;
/** Обе задачи простоя уходят: «Учёба стоит» — с исходом `stalled`, «не занимается» отменено. */
const both = (stalled: Closing['outcome']): readonly Closing[] => [
  { kind: studyStalled, outcome: stalled },
  { kind: studentIdle, outcome: 'cancelled' },
];

/**
 * Задачи простоя уходят по событиям записи: `closeTasks` по записи студента.
 * «Решено» — решение исполнителя задачи: студент вернулся к учёбе, взял или
 * продлил паузу, сам покинул учёбу («Учёба стоит»), ментор решил
 * «Напомнить позже» («не занимается», задача студента остаётся); остальное —
 * «отменено». Отказ модуля задач — ответ реакции (лог); остаток закроет
 * сверка.
 */
export class CloseIdleTasksEr extends ReactionFromDef<Def, StreamDeps> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(CloseIdleTasksErDef, deps, module);
  }

  protected async react(
    event: ReactionEnvelopeOf<Def>,
    _: UnitOfWork,
    caller: SystemCaller,
    trace: Trace,
  ) {
    for (const closing of this.closings(event)) {
      const res = await this.call(
        CloseTasksUcDef,
        { ...closing, key: event.payload.studentId },
        caller,
        trace,
      );
      if (!res.ok) return res;
    }
    return ok();
  }

  /** Какие задачи простоя закрыть и с каким исходом — таблица брифа Т3 Ф4 § 5.5. */
  private closings(event: ReactionEnvelopeOf<Def>): readonly Closing[] {
    switch (event.name) {
      case 'stream.student.studyResumed':
      case 'stream.student.pauseTaken':
      case 'stream.student.pauseExtended':
        return both('done');
      case 'stream.student.abandoned':
        return both(event.payload.who === 'self' ? 'done' : 'cancelled');
      case 'stream.student.mentorKept':
        return [{ kind: studentIdle, outcome: 'done' }];
      default:
        return both('cancelled');
    }
  }
}
