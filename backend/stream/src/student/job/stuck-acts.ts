import type { StreamMark, StudentMark } from '@o-scl/domain/stream';
import type { StuckAct } from './stuck-acts.types';

const HOUR_MS = 60 * 60_000;

type BegunAction = NonNullable<(StreamMark | StudentMark)['begun']>['action'];

/** Действие словами администратора — вплотную перед названием потока. */
const ACTS: Readonly<Record<BegunAction, string>> = {
  create: 'создание потока',
  activate: 'запуск потока',
  complete: 'завершение потока',
  enroll: 'запись в поток',
  reenroll: 'запись в поток',
  approve: 'приём по заявке в поток',
  reinstate: 'возврат в поток',
  drop: 'выход студента из потока',
  completeStep: 'завершение шага в потоке',
  abandon: 'запись «перестал учиться» в потоке',
  advance: 'исход студента в потоке',
  notAdvance: 'исход студента в потоке',
  markUnfinished: 'исход студента в потоке',
};

/**
 * Начатые действия, которые не доводятся дольше часа. Берутся из отметок школы:
 * они читаются и тогда, когда polis лежит или запись по нему не собрать.
 * Людей в тексте нет — журнал уходит в Telegram.
 *
 * @see ./finish-polis-steps.job.test.ts
 */
export class StuckActs {
  constructor(
    private readonly streams: readonly StreamMark[],
    private readonly students: readonly StudentMark[],
    private readonly now: number,
  ) {}

  all(): readonly StuckAct[] {
    const titles = new Map(this.streams.map((it) => [it.uuid, it.title]));
    return [
      ...this.streams.flatMap(({ uuid, title, begun }) =>
        this.stuck({ streamId: uuid }, begun, title),
      ),
      ...this.students.flatMap(({ uuid, streamId, begun }) =>
        this.stuck({ streamId, studentId: uuid }, begun, titles.get(streamId)),
      ),
    ];
  }

  private stuck(
    meta: Record<string, string>,
    begun: (StreamMark | StudentMark)['begun'],
    title: string | undefined,
  ): readonly StuckAct[] {
    if (begun === undefined) return [];
    const { action, at } = begun;
    const waits = this.now - at;
    if (waits <= HOUR_MS) return [];
    const act =
      title === undefined ? ACTS[action] : `${ACTS[action]} «${title}»`;
    const hours = Math.floor(waits / HOUR_MS);
    const text = `Начатое действие не доводится: ${act} висит ${hours} ч`;
    return [{ meta, at, text }];
  }
}
