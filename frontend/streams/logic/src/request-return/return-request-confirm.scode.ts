import {
  GetStudentInStreamUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { CardGuard, Visible } from '@o-scl/fe-app';
import {
  ReturnRequestConfirmScreenDef,
  ReturnRequestSentScreenDef,
  StreamCardScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';

type Confirm = typeof ReturnRequestConfirmScreenDef;
type Notes = typeof ReturnRequestConfirmScreenDef.notes;

/** Заметка отказа гонки по коду ошибки; прочие отказы — без заметки. */
const NOTES: Readonly<Record<string, Notes[keyof Notes]>> = {
  [StudentErrors.RETURN_PENDING.code]:
    ReturnRequestConfirmScreenDef.notes.pending,
  [StudentErrors.RETURN_REQUEST_CLOSED.code]:
    ReturnRequestConfirmScreenDef.notes.closed,
  [StudentErrors.STUDYING_THIS_STREAM.code]:
    ReturnRequestConfirmScreenDef.notes.studying,
};

/** Отказ гонки: экран остаётся и перечитывается, текст отказа — заметкой. */
const refused = (
  { params }: { readonly params: { readonly streamId: string } },
  error: DomainError,
): Transition => {
  const to = ReturnRequestConfirmScreenDef.at({ streamId: params.streamId });
  const note = NOTES[error.code];
  return note === undefined ? to : { to, note: note.with() };
};

/**
 * Код подтверждения просьбы вернуться: своя запись — `GetStudentInStreamUcDef`
 * (как у карточки); id записи в данных — только у ушедшей без ждущей просьбы,
 * иначе кнопки просьбы нет. Отказы гонки — заметкой текстом отказа домена,
 * экран перечитан (SC-4 п. 5).
 *
 * @see ./return-request-confirm.scode.test.ts
 */
export class ReturnRequestConfirmScreenCode extends ScreenCode<Confirm> {
  override readonly actions: Partial<ActionSteps<Confirm>> = {
    request: {
      command: ({ params, data }) => ({
        streamId: params.streamId,
        studentId: CardGuard.required(
          data.studentId,
          'returnRequestConfirm',
          'ушедшей записи',
        ),
      }),
      done: ({ params }) =>
        ReturnRequestSentScreenDef.at({ streamId: params.streamId }),
      caught: refused,
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Confirm>> = {
    request: ({ data }) => Visible.when(data.studentId !== undefined),
  };

  override async load({
    params,
    read,
  }: LoadContext<Confirm>): Promise<Result<DataOf<Confirm>, DomainError>> {
    const own = await read(GetStudentInStreamUcDef, {
      streamId: params.streamId,
    });
    if (!own.ok) return own;
    const student = own.value.student;
    const free =
      student?.outcome.category === 'abandoned' &&
      own.value.returnRequest?.pendingAt === undefined;
    return ok(free ? { studentId: student.uuid } : {});
  }
}
