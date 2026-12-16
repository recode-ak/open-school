import {
  GetStreamUcDef,
  STREAM_IDLE_TERM,
  StreamErrors,
  StudyTerm,
} from '@o-scl/domain/stream/contract';
import { StreamEditScreenDef, StreamIdleTermScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionEditing,
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { StreamsSubject } from '../shared/streams-subject';

type Screen = typeof StreamIdleTermScreenDef;

type Params = { readonly params: { readonly streamId: string } };

/**
 * Код экрана «Срок без занятий»: название, действующий срок, признак правки
 * и версия — из ответа `getStream` (умолчание срока знает домен). Новый срок
 * — `editStream` со строкой ввода и версией потока; после — «Изменить поток»
 * с заметкой по ответу «изменилось» и дням введённого срока (`StudyTerm` —
 * тот же разбор, что у домена). Поток не в работе — ввод отключён с причиной
 * домена; отказ статуса — экран перечитывается. Своей кнопки «Назад» нет —
 * её даёт беседа.
 *
 * @see ./stream-idle-term.scode.test.ts
 */
export class StreamIdleTermScreenCode extends ScreenCode<
  Screen,
  StreamsSubject
> {
  override readonly actions: ActionSteps<Screen, StreamsSubject> = {
    write: {
      command: ({ params, input, expectedVersion }) => ({
        streamId: params.streamId,
        idleTerm: input.idleTerm,
        ...(expectedVersion === undefined ? {} : { expectedVersion }),
      }),
      done: ({ params, input }, { changed }) => ({
        to: StreamIdleTermScreenCode.toEdit({ params }),
        note: (changed
          ? StreamIdleTermScreenDef.notes.changed
          : StreamIdleTermScreenDef.notes.unchanged
        ).with({ days: StreamIdleTermScreenCode.daysOf(input.idleTerm) }),
      }),
      caught: ({ params }) => StreamIdleTermScreenDef.at(params),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Screen, StreamsSubject>
  > = {
    write: ({ data }) =>
      data.canEditEnrollment
        ? Availability.yes()
        : Availability.disabled(StreamErrors.IDLE_TERM_CLOSED.label),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen, StreamsSubject>): Promise<
    Result<DataOf<Screen>, DomainError>
  > {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const { title, idleTermDays, canEditEnrollment, version } = stream.value;
    return ok({ title, idleTermDays, canEditEnrollment, version });
  }

  /** Версия потока, которую человек видел: её несёт правка срока (D-57). */
  override editing(
    name: string,
    data: DataOf<Screen>,
  ): ActionEditing | undefined {
    return name === 'write' ? { version: data.version } : undefined;
  }

  /** «Изменить поток» этого потока. */
  private static toEdit({ params }: Params) {
    return StreamEditScreenDef.at({ streamId: params.streamId });
  }

  /**
   * Дни введённого срока: ввод уже прошёл схему, `undefined` недостижим —
   * тогда заметка без пересчёта невозможна, и это дефект кода, а не отказ.
   */
  private static daysOf(text: string): number {
    const days = StudyTerm.days(text, STREAM_IDLE_TERM);
    if (days === undefined) {
      throw new Error(`streamIdleTerm: срок «${text}» не прошёл разбор`);
    }
    return days;
  }
}
