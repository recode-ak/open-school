import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StreamTaskRefs,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { PausesInStream } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  IDLE_PAUSE_TEXTS,
  KeepTermScreenDef,
  type StudentIdleTaskPlugDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  DefText,
  PlugCode,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { NO_NAME } from '../decide-enrollment-request/enrollment-requests.scode';
import type { IdleAnswer } from './keep-term.types';

type Plug = typeof StudentIdleTaskPlugDef;

/** Прогноз цепочки срока из чтения простоя. */
type Lapse = NonNullable<IdleAnswer['lapse']>;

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
    const streamTitle = stream.value.title;
    const { days, keep, studentNoticedAt, lapse, pauseInIdleLastDay, pause } =
      idle;
    // Контекст личности есть только у экрана: на уведомлении строк с датами нет.
    const zone =
      context === undefined ? undefined : LocalZone.of(context.timeZone);
    return {
      data: {
        streamId,
        studentId,
        name,
        streamTitle,
        days,
        completed: idle.progress.completed,
        total: idle.progress.total,
        pauseLine:
          pauseInIdleLastDay === undefined
            ? ''
            : DefText.fill(IDLE_PAUSE_TEXTS.wasPause, {
                date: LocalZone.shortDay(pauseInIdleLastDay),
              }),
        leftLine: StudentIdleTaskPlugCode.leftLine(pause),
        pausesLine: pause.count > 0 ? PausesInStream.line(pause) : '',
        stalledLine:
          zone === undefined || studentNoticedAt === undefined
            ? ''
            : pauseInIdleLastDay === undefined
              ? `📨 Дело «Учёба стоит» у студента с ${zone.formatShortDate(studentNoticedAt)}`
              : DefText.fill(IDLE_PAUSE_TEXTS.pauseEnded, {
                  date: zone.formatShortDate(studentNoticedAt),
                }),
        keepLine:
          zone === undefined || keep === undefined
            ? ''
            : `⏰ Напомнить позже: ${zone.formatShortDate(keep.at)}`,
        lapseLine:
          zone === undefined || lapse === undefined
            ? ''
            : StudentIdleTaskPlugCode.lapseLine(zone, lapse),
        noticeLine: StudentIdleTaskPlugCode.noticeLine(
          { name, streamTitle, days, reminded: keep !== undefined },
          pauseInIdleLastDay,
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
   * продлить) — подсказать её студенту; не осталось — сказать это со сроком
   * потока; взять нельзя по другой причине — строки нет.
   */
  private static leftLine(pause: IdleAnswer['pause']): string {
    if (pause.offer !== 'none') return IDLE_PAUSE_TEXTS.advice;
    if (pause.noneReason !== 'no_left') return '';
    return `${DefText.fill(IDLE_PAUSE_TEXTS.noneLeft, { termDays: pause.termDays })}.`;
  }

  /**
   * Строка «Нового дела»: первый раз — «не занимается N дн.», после «Напомнить позже»
   * — «всё ещё не занимается … Напоминаю»; после паузы — её день: в конце
   * строки без точки (её ставит «Новое дело»), перед «Напоминаю» — с ней.
   */
  private static noticeLine(
    notice: {
      readonly name: string;
      readonly streamTitle: string;
      readonly days: number;
      readonly reminded: boolean;
    },
    pauseLastDay: string | undefined,
  ): string {
    const { name, streamTitle, days, reminded } = notice;
    if (!reminded) {
      const after =
        pauseLastDay === undefined
          ? ''
          : DefText.fill(IDLE_PAUSE_TEXTS.noticeAfter, {
              date: LocalZone.shortDay(pauseLastDay),
            });
      return `${name} не занимается ${days} дн. в потоке «${streamTitle}»${after}`;
    }
    const after =
      pauseLastDay === undefined
        ? ''
        : DefText.fill(IDLE_PAUSE_TEXTS.reminderAfter, {
            date: LocalZone.sentenceEnd(LocalZone.shortDay(pauseLastDay)),
          });
    return `${name} всё ещё не занимается в потоке «${streamTitle}» — ${days} дн.${after} Напоминаю в выбранный тобой срок`;
  }

  /**
   * Строка прогноза цепочки срока: до предупреждения — обе даты наперёд,
   * после — когда оно было и когда запись. Дата не стоит перед точкой.
   */
  private static lapseLine(zone: LocalZone, lapse: Lapse): string {
    const warnAt = zone.formatShortDate(lapse.warnAt);
    const recordAt = zone.formatShortDate(lapse.recordAt);
    return lapse.warned
      ? `📅 Предупреждение студенту было ${warnAt}; если учёба так и будет стоять, ${recordAt} — запишем «перестал учиться»`
      : `📅 Если учёба так и будет стоять: ${warnAt} — предупреждение студенту, ${recordAt} — запишем «перестал учиться»`;
  }
}
