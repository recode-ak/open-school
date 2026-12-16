import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StreamTaskRefs,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { type OutcomeDueTaskPlugDef, StudentOutcomeScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';

type Plug = typeof OutcomeDueTaskPlugDef;

/** Имя студента, когда профиля нет. */
const NO_NAME = 'Студент';

/**
 * Код дела ментора «Пора поставить итог» в «Моих задачах»: `refs` задачи — по
 * схеме вида; запись — одно чтение прогресса (`getStudentProgress`): ждёт
 * итога в потоке задачи — показ; не ждёт, запись другого потока, отказ «нет
 * записи», «не этому» или «гость» — дела нет; прочий отказ и отказ
 * `getStream` — бросок: экран задач отказывает целиком. Имя студента — одно
 * `getUsersByIds` (нет или отказ — «Студент»). О ком — студент, с какого
 * момента — поздняя отметка шага (`awaitsOutcomeSince`; нет — без «Ждёт»).
 * «🏁 Поставить итог» — экран итога этой записи.
 *
 * @see ./outcome-due-task.pcode.test.ts
 */
export class OutcomeDueTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения записи, при которых дела нет — не дефект. */
  private static readonly NO_CASE: readonly string[] = [
    StudentErrors.NOT_FOUND.code,
    CoreErrors.ACCESS_DENIED.code,
    CoreErrors.UNAUTHORIZED.code,
  ];

  override readonly go: PlugGoes<Plug> = {
    outcome: ({ data }) =>
      StudentOutcomeScreenDef.at({
        streamId: data.streamId,
        studentId: data.studentId,
      }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.outcomeDue, given.refs);
    if (!refs.success) return undefined;
    const { streamId, studentId, userId } = refs.output;
    const answer = await read(GetStudentProgressUcDef, { studentId });
    if (!answer.ok) {
      const { code } = answer.error;
      if (OutcomeDueTaskPlugCode.NO_CASE.includes(code)) return undefined;
      throw new Error(`outcomeDueTask: отказ чтения записи ${code}`);
    }
    const { student, progress } = answer.value;
    if (progress?.awaitsOutcome !== true || student.streamId !== streamId) {
      return undefined;
    }
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `outcomeDueTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === userId) : undefined)
        ?.name ?? NO_NAME;
    const since = progress.awaitsOutcomeSince;
    return {
      data: { streamId, studentId, name, streamTitle: stream.value.title },
      take: { who: userId, ...(since === undefined ? {} : { since }) },
    };
  }
}
