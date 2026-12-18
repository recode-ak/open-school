import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StreamTaskRefs,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { PausesInStream } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { KeepTermScreenDef, type StudentIdleTaskPlugDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { NO_NAME } from '../decide-enrollment-request/enrollment-requests.scode';
import type { IdleAnswer } from './keep-term.types';

type Plug = typeof StudentIdleTaskPlugDef;

/**
 * Код дела ментора «не занимается» в «Моих задачах»: `refs` задачи — по
 * схеме вида; простой записи — одно чтение с политикой (`getStudentIdle`):
 * ждёт ментора (`idle`) — показ; не ждёт, отказ `ACCESS_DENIED` (дело не
 * этому исполнителю), `UNAUTHORIZED` (гость) или записи нет
 * (`StudentErrors.NOT_FOUND`) — дела нет; прочий отказ и отказ `getStream` —
 * бросок: экран задач отказывает целиком. Имя
 * студента — одно `getUsersByIds` (нет или отказ — «Студент»). О ком —
 * студент, с какого момента — отметка обхода ментору. Строки с датами
 * (отметка студента, решение «Напомнить позже», прогноз цепочки срока — даты
 * предупреждения студенту и записи «перестал учиться») — только на экране, по
 * зоне человека; строка «Нового дела» после истёкшего «Напомнить позже» —
 * «всё ещё не занимается». Совет о паузе — по `pause` чтения: можно взять —
 * подсказать её студенту, не осталось — это со сроком потока, иначе нет. Была
 * пауза в нынешнем простое — строка «была пауза» с её днём, дело студента —
 * «Пауза закончилась», «Новое дело» — «была пауза по …»; паузы в потоке были
 * — строка пауз. «⏰ Напомнить позже» — экран срока этой записи.
 *
 * @see ./student-idle-task.pcode.test.ts
 */
export class StudentIdleTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения простоя, при которых дела нет — не дефект. */
  private static readonly NO_CASE: readonly string[] = [
    CoreErrors.ACCESS_DENIED.code,
    CoreErrors.UNAUTHORIZED.code,
    StudentErrors.NOT_FOUND.code,
  ];

  override readonly go: PlugGoes<Plug> = {
    keep: ({ data }) =>
      KeepTermScreenDef.at({
        streamId: data.streamId,
        studentId: data.studentId,
      }),
  };

  override async load({
    given,
    read,
    context,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.studentIdle, given.refs);
    if (!refs.success) return undefined;
    const { streamId, studentId, userId } = refs.output;
    const answer = await read(GetStudentIdleUcDef, { streamId, studentId });
    if (!answer.ok) {
      const { code } = answer.error;
      if (StudentIdleTaskPlugCode.NO_CASE.includes(code)) return undefined;
      throw new Error(`studentIdleTask: отказ чтения простоя ${code}`);
    }
    const idle = answer.value;
    if (!idle.idle) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `studentIdleTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === userId) : undefined)
        ?.name ?? NO_NAME;
    const { days, keep, studentNoticedAt, lapse, pauseInIdleLastDay, pause } =
      idle;
    // Контекст личности есть только у экрана: на уведомлении строк с датами нет.
    const zone =
      context === undefined ? undefined : LocalZone.of(context.timeZone);
    const pauseAdvice = StudentIdleTaskPlugCode.pauseAdvice(pause);
    const afterPause =
      pauseInIdleLastDay === undefined
        ? undefined
        : StudentIdleTaskPlugCode.afterPause(pauseInIdleLastDay);
    return {
      data: {
        streamId,
        studentId,
        name,
        streamTitle: stream.value.title,
        days,
        completed: idle.progress.completed,
        total: idle.progress.total,
        pausesLine: pause.count > 0 ? PausesInStream.line(pause) : '',
        ...(afterPause === undefined ? {} : { afterPause }),
        ...(pauseAdvice === undefined ? {} : { pauseAdvice }),
        ...(zone === undefined || studentNoticedAt === undefined
          ? {}
          : {
              studentCase: {
                kind:
                  afterPause === undefined
                    ? ('stalled' as const)
                    : ('pauseEnded' as const),
                since: zone.formatShortDate(studentNoticedAt),
              },
            }),
        ...(zone === undefined || keep === undefined
          ? {}
          : { keepOn: zone.formatShortDate(keep.at) }),
        ...(zone === undefined || lapse === undefined
          ? {}
          : {
              lapse: {
                warned: lapse.warned,
                warnOn: zone.formatShortDate(lapse.warnAt),
                recordOn: zone.formatShortDate(lapse.recordAt),
              },
            }),
        noticeKind: StudentIdleTaskPlugCode.noticeKind(
          keep !== undefined,
          afterPause !== undefined,
        ),
      },
      take: {
        who: userId,
        ...(idle.mentorNoticedAt === undefined
          ? {}
          : { since: idle.mentorNoticedAt }),
      },
    };
  }

  /**
   * Совет о паузе под советом связаться: паузу можно взять (новую или
   * продлить) — подсказать её студенту; не осталось — сказать это (срок
   * потока — в строке пауз дела); взять нельзя по другой причине — совета нет.
   */
  private static pauseAdvice(
    pause: IdleAnswer['pause'],
  ): 'take' | 'noneLeft' | undefined {
    if (pause.offer !== 'none') return 'take';
    return pause.noneReason === 'no_left' ? 'noneLeft' : undefined;
  }

  /** День паузы, кончившейся в этом простое: внутри фразы и в её конце. */
  private static afterPause(lastDay: string) {
    const day = LocalZone.shortDay(lastDay);
    return { day, dayEnd: LocalZone.sentenceEnd(day) };
  }

  /**
   * Вид строки «Нового дела»: первый раз — «не занимается N дн.», после
   * «Напомнить позже» — напоминание; после паузы — с её днём.
   */
  private static noticeKind(reminded: boolean, afterPause: boolean) {
    if (reminded) return afterPause ? 'reminderAfterPause' : 'reminder';
    return afterPause ? 'firstAfterPause' : 'first';
  }
}
