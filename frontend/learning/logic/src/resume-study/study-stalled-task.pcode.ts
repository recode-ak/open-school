import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StreamTaskRefs,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  PAUSE_TERM_TEXTS,
  PAUSE_TEXTS,
  PauseTermScreenDef,
  STALLED_TEXTS,
  type StudyStalledTaskPlugDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { CoreErrors, type OutputOf } from 'dmg-core';
import {
  DefText,
  type PlugAvailabilityFns,
  PlugCode,
  type PlugCommands,
  type PlugDataOf,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';

type Plug = typeof StudyStalledTaskPlugDef;
type Data = PlugDataOf<Plug>;
type Idle = OutputOf<typeof GetStudentIdleUcDef>;
/** Строки вида дела: «что случилось», «Новое дело», пояснение и факты. */
type Lines = Pick<
  Data,
  'title' | 'notice' | 'calmLine' | 'mentorLine' | 'leftLine' | 'lapseLine'
>;

/**
 * Код дела студента «Учёба стоит» в «Моих задачах»: `refs` задачи — по
 * схеме вида; простой своей записи — одно чтение с политикой
 * (`getStudentIdle`): ждёт студента (`stalled`) — показ; не ждёт, отказ
 * `ACCESS_DENIED` (дело не этому исполнителю), `UNAUTHORIZED` (гость) или
 * записи нет (`StudentErrors.NOT_FOUND`) — дела нет; прочий отказ и отказ
 * `getStream` — бросок: экран задач отказывает целиком. Дело о себе — без «о
 * ком» и «Ждёт». Строка о менторе — по отметке обхода ментору; следующий шаг
 * — урок текущего шага; шага нет — «▶️ К учёбе» скрыт. «🚪 Покинуть учёбу» —
 * `dropStudent` своей записи.
 *
 * @see ./study-stalled-task.pcode.test.ts
 */
export class StudyStalledTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения простоя, при которых дела нет — не дефект. */
  private static readonly NO_CASE: readonly string[] = [
    CoreErrors.ACCESS_DENIED.code,
    CoreErrors.UNAUTHORIZED.code,
    StudentErrors.NOT_FOUND.code,
  ];

  override readonly commands: PlugCommands<Plug> = {
    drop: ({ data }) => ({
      streamId: data.streamId,
      studentId: data.studentId,
    }),
  };

  override readonly go: PlugGoes<Plug> = {
    study: ({ data }) => {
      if (data.next === undefined) {
        throw new Error('studyStalledTask: «К учёбе» без текущего шага');
      }
      return StudyStepScreenDef.at({ streamId: data.streamId, ...data.next });
    },
    extend: ({ data }) => StudyStalledTaskPlugCode.pauseTerm(data),
    pause: ({ data }) => StudyStalledTaskPlugCode.pauseTerm(data),
  };

  // Варианты паузы — только у вида конца паузы (у обычного — Ф4), по `offer`.
  override readonly availability: Partial<PlugAvailabilityFns<Plug>> = {
    study: ({ data }) => Visible.when(data.next !== undefined),
    extend: ({ data }) =>
      Visible.when(data.pauseLastDay !== undefined && data.offer === 'extend'),
    pause: ({ data }) =>
      Visible.when(data.pauseLastDay !== undefined && data.offer === 'new'),
  };

  override async load({
    given,
    read,
    context,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(StreamTaskRefs.studyStalled, given.refs);
    if (!refs.success) return undefined;
    const { streamId, studentId } = refs.output;
    const answer = await read(GetStudentIdleUcDef, { streamId, studentId });
    if (!answer.ok) {
      const { code } = answer.error;
      if (StudyStalledTaskPlugCode.NO_CASE.includes(code)) return undefined;
      throw new Error(`studyStalledTask: отказ чтения простоя ${code}`);
    }
    const idle = answer.value;
    if (!idle.stalled) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `studyStalledTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const { next } = idle;
    const streamTitle = stream.value.title;
    const zone =
      context === undefined ? undefined : LocalZone.of(context.timeZone);
    const lines =
      idle.pauseInIdleLastDay === undefined
        ? StudyStalledTaskPlugCode.stalledLines(idle, streamTitle)
        : StudyStalledTaskPlugCode.pauseEndLines(
            idle,
            streamTitle,
            idle.pauseInIdleLastDay,
            zone,
          );
    return {
      data: {
        streamId,
        studentId,
        streamTitle,
        days: idle.days,
        ...lines,
        nextLine:
          next === undefined
            ? ''
            : `📍 Следующий шаг: «${next.lessonTitle}» (урок ${next.lessonIndex})`,
        ...(next === undefined
          ? {}
          : {
              next: {
                projectId: next.projectId,
                lessonId: next.lessonId,
                stepId: next.stepId,
              },
            }),
        offer: idle.pause.offer,
        ...(idle.pauseInIdleLastDay === undefined
          ? {}
          : { pauseLastDay: idle.pauseInIdleLastDay }),
      },
      take: {},
    };
  }

  /** Экран срока паузы своей записи — продлить или взять новую. */
  private static pauseTerm(data: Data) {
    return PauseTermScreenDef.at({
      streamId: data.streamId,
      studentId: data.studentId,
    });
  }

  /** Строки обычного вида: учёба стоит N дн.; остатка и «📅» нет (Ф4). */
  private static stalledLines(idle: Idle, streamTitle: string): Lines {
    const filled = { streamTitle, days: idle.days };
    return {
      title: DefText.fill(STALLED_TEXTS.title, filled),
      notice: DefText.fill(STALLED_TEXTS.notice, filled),
      calmLine: STALLED_TEXTS.calm,
      mentorLine:
        idle.mentorNoticedAt === undefined
          ? STALLED_TEXTS.mentorSoon
          : STALLED_TEXTS.mentorKnows,
      leftLine: '',
      lapseLine: '',
    };
  }

  /**
   * Строки вида конца паузы (SC-9): последний день паузы, что можно по
   * `offer`, когда узнает ментор (датой — дело висит несколько дней),
   * остаток и «📅». Даты — по зоне человека; без зоны (хозяин —
   * уведомление, ему нужен только `notice`) строк с датами нет.
   */
  private static pauseEndLines(
    idle: Idle,
    streamTitle: string,
    lastDay: string,
    zone: LocalZone | undefined,
  ): Lines {
    const { pause, lapse, mentorLearnsAt } = idle;
    const calm =
      pause.offer === 'extend'
        ? STALLED_TEXTS.calmExtend
        : pause.offer === 'new'
          ? STALLED_TEXTS.calmNew
          : PAUSE_TERM_TEXTS.noneLeftNext;
    const mentorLine =
      idle.mentorNoticedAt !== undefined
        ? STALLED_TEXTS.mentorKnows
        : zone === undefined || mentorLearnsAt === undefined
          ? ''
          : DefText.fill(STALLED_TEXTS.mentorOn, {
              date: zone.formatShortDate(mentorLearnsAt),
            });
    return {
      title: DefText.fill(STALLED_TEXTS.pauseTitle, {
        streamTitle,
        date: LocalZone.shortDay(lastDay),
      }),
      notice: DefText.fill(STALLED_TEXTS.pauseNotice, { streamTitle }),
      calmLine: calm,
      mentorLine,
      leftLine:
        pause.leftDays > 0
          ? DefText.fill(PAUSE_TEXTS.left, {
              left: pause.leftDays,
              term: pause.termDays,
            })
          : DefText.fill(PAUSE_TEXTS.noneLeft, { term: pause.termDays }),
      lapseLine:
        zone === undefined || lapse === undefined
          ? ''
          : DefText.fill(
              lapse.warned
                ? STALLED_TEXTS.lapseWarned
                : STALLED_TEXTS.lapseAhead,
              {
                warnAt: zone.formatShortDate(lapse.warnAt),
                recordAt: zone.formatShortDate(lapse.recordAt),
              },
            ),
    };
  }
}
