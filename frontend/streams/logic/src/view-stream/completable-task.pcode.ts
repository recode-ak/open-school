import {
  GetStreamMembersUcDef,
  GetStreamUcDef,
  StreamErrors,
  StreamTaskRefs,
} from '@o-scl/domain/stream/contract';
import { ServiceSilent, Silence } from '@o-scl/fe-app';
import { type CompletableTaskPlugDef, StreamCardScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import type { CompletionBlockers } from './complete-blocked-text.types';

type Plug = typeof CompletableTaskPlugDef;

/**
 * Код задачи ментора «поток можно завершить» в «Моих задачах»: `refs` задачи —
 * по схеме вида; поток — одно чтение `getStream`: вправе завершить
 * (`canComplete` — право и поток идёт) и никто не мешает (`completionBlockers`
 * пуст) — показ, иначе задачи нет (ветвления по статусу нет, D-72); отказ
 * «потока нет», «не этому» или «гость» — задачи нет, прочий отказ — бросок:
 * экран задач отказывает целиком. Число студентов — записи
 * `getStreamMembers` (без заявок, ушедшие — тоже), как «👥 Студентов» на
 * карточке потока; их отказ — карточка без числа (сведения рядом с задачей,
 * D-OS-19 п. 3), молчит сервис — бросок. Строки «⏳ Ждёт» нет — решение A (spec
 * SC-5 шаг 2): момента «с какого дня можно» нет ни у места, ни в записях; «о
 * ком» нет. «✅ Завершить» — `completeStream` по потоку, «📋 К потоку» — карточка
 * потока.
 *
 * @see ./completable-task.pcode.test.ts
 */
export class CompletableTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения потока, при которых задачи нет — не дефект. */
  private static readonly NO_CASE: readonly string[] = [
    StreamErrors.NOT_FOUND.code,
    CoreErrors.ACCESS_DENIED.code,
    CoreErrors.UNAUTHORIZED.code,
  ];

  override readonly commands: PlugCommands<Plug> = {
    complete: ({ data }) => ({ streamId: data.streamId }),
  };

  override readonly go: PlugGoes<Plug> = {
    toStream: ({ data }) => StreamCardScreenDef.at({ streamId: data.streamId }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.completable, given.refs);
    if (!refs.success) return undefined;
    const { streamId } = refs.output;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      const { code } = stream.error;
      if (CompletableTaskPlugCode.NO_CASE.includes(code)) return undefined;
      throw ServiceSilent.faultOf(
        stream.error,
        'completableTask: отказ чтения потока',
      );
    }
    const { title, canComplete, completionBlockers } = stream.value;
    if (!canComplete || !CompletableTaskPlugCode.clear(completionBlockers)) {
      return undefined;
    }
    const members = await read(GetStreamMembersUcDef, { streamId });
    if (!members.ok && Silence.is(members.error)) {
      throw ServiceSilent.faultOf(
        members.error,
        'completableTask: отказ чтения состава',
      );
    }
    const students = members.ok
      ? (members.value?.students ?? []).length
      : undefined;
    return {
      data: {
        streamId,
        streamTitle: title,
        ...(students === undefined ? {} : { students }),
      },
      take: {},
    };
  }

  /** Никто не мешает: «кто мешает» прочитан и пуст. */
  private static clear(blockers: CompletionBlockers | undefined): boolean {
    return (
      blockers !== undefined &&
      blockers.withoutOutcome.length === 0 &&
      blockers.requests === 0
    );
  }
}
