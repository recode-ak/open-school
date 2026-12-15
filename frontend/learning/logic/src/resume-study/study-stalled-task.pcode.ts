import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  StreamTaskRefs,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { Visible } from '@o-scl/fe-app';
import { type StudyStalledTaskPlugDef, StudyStepScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  type PlugAvailabilityFns,
  PlugCode,
  type PlugCommands,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';

type Plug = typeof StudyStalledTaskPlugDef;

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
  };

  override readonly availability: Partial<PlugAvailabilityFns<Plug>> = {
    study: ({ data }) => Visible.when(data.next !== undefined),
  };

  override async load({
    given,
    read,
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
    return {
      data: {
        streamId,
        studentId,
        streamTitle: stream.value.title,
        days: idle.days,
        mentorLine:
          idle.mentorNoticedAt === undefined
            ? 'На 7-й день о простое узнает ментор — может написать тебе и спросить, нужна ли помощь.'
            : 'Ментор уже знает о простое — может написать тебе и спросить, нужна ли помощь.',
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
      },
      take: {},
    };
  }
}
