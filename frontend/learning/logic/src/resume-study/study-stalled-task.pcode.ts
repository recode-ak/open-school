import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StreamTaskRefs,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { ServiceSilent, Visible } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  PauseTermScreenDef,
  type StudyStalledTaskPlugDef,
  StudyStepScreenDef,
} from '@o-scl/ui';
import { CoreErrors, type OutputOf } from 'dmg-core';
import {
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

/**
 * Код задачи студента «Учёба стоит» в «Моих задачах»: `refs` задачи — по
 * схеме вида; простой своей записи — одно чтение с политикой
 * (`getStudentIdle`): ждёт студента (`stalled`) — показ; не ждёт, отказ
 * `ACCESS_DENIED` (задача не этому исполнителю), `UNAUTHORIZED` (гость) или
 * записи нет (`StudentErrors.NOT_FOUND`) — задачи нет; прочий отказ и отказ
 * `getStream` — бросок: экран задач отказывает целиком. Задача о себе — без «о
 * ком» и «Ждёт». Строка о менторе — по отметке обхода ментору; следующий шаг
 * — урок текущего шага; шага нет — «▶️ К учёбе» скрыт. Остаток паузы и «📅»
 * (прогноз `getStudentIdle.lapse`, как у задачи ментора) — у обоих видов одним
 * кодом; «⏸ Пауза» обычного вида (`take`) — пока пауза осталась в потоке.
 * «🚪 Покинуть учёбу» — `dropStudent` своей записи.
 *
 * @see ./study-stalled-task.pcode.test.ts
 */
export class StudyStalledTaskPlugCode extends PlugCode<Plug> {
  /** Отказы чтения простоя, при которых задачи нет — не дефект. */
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
    take: ({ data }) => StudyStalledTaskPlugCode.pauseTerm(data),
  };

  // Варианты паузы — по `offer`: `take` у обычного вида, `extend` и `pause` —
  // у вида конца паузы (подписи и «что будет» у видов разные, SC-3, SC-9).
  override readonly availability: Partial<PlugAvailabilityFns<Plug>> = {
    study: ({ data }) => Visible.when(data.next !== undefined),
    take: ({ data }) =>
      Visible.when(data.pauseLastDay === undefined && data.offer === 'new'),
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
      throw ServiceSilent.faultOf(
        answer.error,
        'studyStalledTask: отказ чтения простоя',
      );
    }
    const idle = answer.value;
    if (!idle.stalled) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw ServiceSilent.faultOf(
        stream.error,
        'studyStalledTask: отказ чтения потока',
      );
    }
    const { next, lapse, pause } = idle;
    const zone =
      context === undefined ? undefined : LocalZone.of(context.timeZone);
    const lastDay = idle.pauseInIdleLastDay;
    // Вид задачи: конец паузы важнее «не начинал»; у «не начинал» дни — сутки
    // от запуска потока (вверх), а не дни простоя.
    const notStarted = lastDay === undefined ? idle.notStartedDays : undefined;
    return {
      data: {
        streamId,
        studentId,
        streamTitle: stream.value.title,
        days: notStarted ?? idle.days,
        ...(lastDay === undefined
          ? {}
          : {
              view: 'pauseEnded' as const,
              pauseEndedOn: LocalZone.shortDay(lastDay),
            }),
        ...(notStarted === undefined ? {} : { view: 'notStarted' as const }),
        calm: StudyStalledTaskPlugCode.calm(pause.offer, lastDay !== undefined),
        ...StudyStalledTaskPlugCode.mentor(idle, lastDay !== undefined, zone),
        ...(next === undefined
          ? {}
          : {
              nextLesson: { title: next.lessonTitle, index: next.lessonIndex },
              next: {
                projectId: next.projectId,
                lessonId: next.lessonId,
                stepId: next.stepId,
              },
            }),
        left: pause.leftDays,
        term: pause.termDays,
        // «📅» — даты прогноза по зоне человека; без зоны (хозяин —
        // уведомление, ему нужен только `notice`) или без прогноза — нет.
        ...(zone === undefined || lapse === undefined
          ? {}
          : {
              lapseWarned: lapse.warned,
              warnAt: zone.formatShortDate(lapse.warnAt),
              recordAt: zone.formatShortDate(lapse.recordAt),
            }),
        offer: pause.offer,
        ...(lastDay === undefined ? {} : { pauseLastDay: lastDay }),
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

  /**
   * Первая строка пояснения — что можно сделать (SC-3, SC-9): обычный вид —
   * с паузой, пока её можно взять, иначе без; конец паузы — продлить (в день
   * после), снова взять или паузы не осталось.
   */
  private static calm(offer: Idle['pause']['offer'], pauseEnded: boolean) {
    if (!pauseEnded) return offer === 'new' ? 'takePause' : 'noPause';
    if (offer === 'extend') return 'extendPause';
    return offer === 'new' ? 'newPause' : 'noneLeft';
  }

  /**
   * Строка о менторе: по отметке обхода ментору — уже знает; иначе обычный
   * вид — «на 7-й день», конец паузы — день, когда узнает (по зоне человека:
   * задача висит несколько дней); без зоны или без дня — строки нет.
   */
  private static mentor(
    idle: Idle,
    pauseEnded: boolean,
    zone: LocalZone | undefined,
  ): Pick<Data, 'mentor' | 'mentorOn'> {
    if (idle.mentorNoticedAt !== undefined) return { mentor: 'knows' };
    if (!pauseEnded) return { mentor: 'soon' };
    const { mentorLearnsAt } = idle;
    if (zone === undefined || mentorLearnsAt === undefined) return {};
    return { mentor: 'on', mentorOn: zone.formatShortDate(mentorLearnsAt) };
  }
}
