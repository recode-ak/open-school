import {
  GetStreamEnrollmentKeyUcDef,
  GetStreamUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { Silence } from '@o-scl/fe-app';
import {
  STREAM_UNSURE_TEXTS,
  StreamCardScreenDef,
  StreamEditScreenDef,
  StreamIdleTermScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionEditing,
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type FieldValues,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import type { StreamsSubject } from '../shared/streams-subject';

type Edit = typeof StreamEditScreenDef;

type Params = { readonly params: { readonly streamId: string } };

/** Карточка этого потока: после правки — смотреть результат. */
const toCard = ({ params }: Params): Transition =>
  StreamCardScreenDef.at({ streamId: params.streamId });

/** Отказ статуса: тот же адрес — экран перечитывается и показывает, что можно. */
const stay = ({ params }: Params): Transition =>
  StreamEditScreenDef.at({ streamId: params.streamId });

/**
 * «Убрать слово»: формы нет, поэтому о потерянном ответе говорит заметка;
 * прочий отказ — как у форм.
 */
const stayUnsure = ({ params }: Params, error: DomainError): Transition => {
  const to = StreamEditScreenDef.at({ streamId: params.streamId });
  const reason = STREAM_UNSURE_TEXTS.edited[error.code];
  return reason === undefined
    ? to
    : { to, note: StreamEditScreenDef.notes.unsure.with({ reason }) };
};

/**
 * Код правки потока (D-72, D-57): поля, права и версия — из ответа
 * `GetStreamUcDef`, слово — отдельный query у того, кто вправе править (молчит сервис — отказ,
 * прочий отказ — форма без слова); версия
 * потока едет в UC. Три формы: «Описание», «Дата старта» (только в наборе) и
 * «Кодовое слово» (в наборе и пока поток идёт); недоступная — отключена с
 * причиной. «Срок без занятий» — переход на экран срока, доступность — как у
 * слова, причина — своя. Успех — карточка потока; отказ статуса — экран
 * перечитывается и показывает, что править уже нельзя. Ответ потерян — отказ на
 * форме, у «Убрать слово» — заметка.
 *
 * @see ./stream-edit.scode.test.ts
 */
export class StreamEditScreenCode extends ScreenCode<Edit, StreamsSubject> {
  /** Присланные поля правки: «не прислано» — не менять, `null` — очистить, ключ остаётся. */
  private static present<T extends object>(values: T): Partial<T> {
    return Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== undefined),
    ) as Partial<T>;
  }

  override readonly actions: Partial<ActionSteps<Edit, StreamsSubject>> = {
    editDescription: {
      command: ({ params, input, expectedVersion }) => ({
        streamId: params.streamId,
        ...StreamEditScreenCode.present(input),
        ...(expectedVersion === undefined ? {} : { expectedVersion }),
      }),
      done: toCard,
      caught: stay,
    },
    editStart: {
      command: ({ params, input, expectedVersion }) => ({
        streamId: params.streamId,
        ...(input.startDate === undefined
          ? {}
          : { startDate: Date.parse(input.startDate) }),
        ...(expectedVersion === undefined ? {} : { expectedVersion }),
      }),
      done: toCard,
      caught: stay,
    },
    editKey: {
      command: ({ params, input, expectedVersion }) => ({
        streamId: params.streamId,
        ...(input.enrollmentKey === undefined
          ? {}
          : { enrollmentKey: input.enrollmentKey }),
        ...(expectedVersion === undefined ? {} : { expectedVersion }),
      }),
      done: toCard,
      caught: stay,
    },
    clearKey: {
      command: ({ params, expectedVersion }) => ({
        streamId: params.streamId,
        enrollmentKey: null,
        ...(expectedVersion === undefined ? {} : { expectedVersion }),
      }),
      done: toCard,
      caught: stayUnsure,
    },
    editIdleTerm: {
      done: ({ params }) =>
        StreamIdleTermScreenDef.at({ streamId: params.streamId }),
    },
    toCard: { done: toCard },
  };

  override readonly availability: Partial<
    AvailabilityFns<Edit, StreamsSubject>
  > = {
    editDescription: ({ data }) =>
      data.canEditDescription ? Availability.yes() : Availability.hidden(),
    editStart: ({ data }) => {
      if (data.canEditEnrollment && data.isEnrolling) return Availability.yes();
      return data.canEditDescription
        ? Availability.disabled(StreamErrors.ENROLLMENT_FIELDS_LOCKED.label)
        : Availability.hidden();
    },
    editKey: ({ data }) => {
      if (data.canEditEnrollment) return Availability.yes();
      return data.canEditDescription
        ? Availability.disabled(StreamErrors.ENROLLMENT_KEY_CLOSED.label)
        : Availability.hidden();
    },
    editIdleTerm: ({ data }) => {
      if (data.canEditEnrollment) return Availability.yes();
      return data.canEditDescription
        ? Availability.disabled(StreamErrors.IDLE_TERM_CLOSED.label)
        : Availability.hidden();
    },
    clearKey: ({ data }) => {
      if (data.enrollmentKey === undefined) return Availability.hidden();
      if (data.canEditEnrollment) return Availability.yes();
      return data.canEditDescription
        ? Availability.disabled(StreamErrors.ENROLLMENT_KEY_CLOSED.label)
        : Availability.hidden();
    },
  };

  override async load({
    params,
    read,
  }: LoadContext<Edit, StreamsSubject>): Promise<
    Result<DataOf<Edit>, DomainError>
  > {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const value = stream.value;
    const canEdit = value.canEditDescription || value.canEditEnrollment;
    const key = canEdit
      ? await read(GetStreamEnrollmentKeyUcDef, { streamId: params.streamId })
      : undefined;
    if (key?.ok === false && Silence.is(key.error)) return key;
    const enrollmentKey = key?.ok ? key.value.enrollmentKey : undefined;
    return ok({
      title: value.title,
      description: value.description,
      startDate: value.startDate,
      ...StreamEditScreenCode.present({
        venue: value.venue,
        goal: value.goal,
        result: value.result,
        rules: value.rules,
        targetAudience: value.targetAudience,
        additional: value.additional,
        enrollmentKey,
      }),
      canEditDescription: value.canEditDescription,
      canEditEnrollment: value.canEditEnrollment,
      isEnrolling: value.isEnrolling,
      version: value.version,
    });
  }

  /** Начальные значения форм правки — из данных экрана; нет значения — нет ключа. */
  override defaults(name: string, data: DataOf<Edit>): FieldValues {
    if (name === 'editDescription') {
      return StreamEditScreenCode.present({
        title: data.title,
        venue: data.venue,
        description: data.description,
        goal: data.goal,
        result: data.result,
        rules: data.rules,
        targetAudience: data.targetAudience,
        additional: data.additional,
      });
    }
    if (name === 'editStart') {
      return { startDate: new Date(data.startDate).toISOString() };
    }
    if (name === 'editKey') {
      return StreamEditScreenCode.present({
        enrollmentKey: data.enrollmentKey,
      });
    }
    return {};
  }

  /** Версия потока, которую человек видел: её несут все формы правки (D-57). */
  override editing(
    name: string,
    data: DataOf<Edit>,
  ): ActionEditing | undefined {
    return name === 'editDescription' ||
      name === 'editStart' ||
      name === 'editKey' ||
      name === 'clearKey'
      ? { version: data.version }
      : undefined;
  }
}
