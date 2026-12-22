import {
  GetStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  CardGuard,
  ProfilePerson,
  TelegramNicks,
  Visible,
} from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  EnrollmentRequestsScreenDef,
  ProfileScreenDef,
  ReturnRequestScreenDef,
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
import { ReturnLeft } from '../shared/return-left';

type Request = typeof ReturnRequestScreenDef;
type Params = { readonly streamId: string; readonly studentId: string };

const DAY_MS = 86_400_000;

/** Тот же адрес — экран остаётся и перечитывает просьбу. */
const stay = ({ params }: { readonly params: Params }): Transition =>
  ReturnRequestScreenDef.at({
    streamId: params.streamId,
    studentId: params.studentId,
  });

/** После решения — список заявок этого потока. */
const backToList = ({ params }: { readonly params: Params }): Transition =>
  EnrollmentRequestsScreenDef.at({ streamId: params.streamId });

/**
 * Код экрана просьбы ушедшего вернуться (из «📨 Заявки»): просьба — в списке
 * `listEnrollmentRequests` потока из адреса (с `return` — ждёт; нет или это
 * заявка — решена или адрес чужой), попросившийся — `getUsersByIds`, его ник —
 * `TelegramNicks` (отказ — без ника), как ушёл и прогресс — `getStudentProgress` (`ReturnLeft`), «сколько ждёт» — полные
 * дни по зоне места от подачи до часов кода. Не-ментору чтение списка
 * отказывает — экран закрыт. Гонка решений (`NOT_ABANDONED`,
 * `RETURN_NOT_PENDING`, `NOT_FOUND`, `RETURN_CLOSED`) перехвачена — экран
 * перечитан. Часы — `now`, у сборки — часы приложения.
 *
 * @see ./return-request.scode.test.ts
 */
export class ReturnRequestScreenCode extends ScreenCode<Request> {
  constructor(private readonly now: () => number = Date.now) {
    super();
  }

  override readonly actions: Partial<ActionSteps<Request>> = {
    approve: {
      command: ({ params }) => ({
        streamId: params.streamId,
        studentId: params.studentId,
      }),
      done: backToList,
      caught: stay,
    },
    decline: {
      command: ({ params, input }) => ({
        streamId: params.streamId,
        studentId: params.studentId,
        reason: input.reason,
      }),
      done: backToList,
      caught: stay,
    },
    profile: {
      done: ({ data }) =>
        ProfileScreenDef.at({
          userId: CardGuard.required(
            data.person,
            'returnRequest',
            'попросившегося',
          ).uuid,
        }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Request>> = {
    approve: ({ data }) => Visible.when(data.pending),
    decline: ({ data }) => Visible.when(data.pending),
    profile: ({ data }) => Visible.when(data.person !== undefined),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Request>): Promise<Result<DataOf<Request>, DomainError>> {
    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const requests = await read(ListEnrollmentRequestsUcDef, {
      streamId: params.streamId,
    });
    if (!requests.ok) return requests;
    const request = requests.value.requests.find(
      (one) => one.studentId === params.studentId,
    );
    const streamTitle = stream.value.title;
    if (request?.return === undefined)
      return ok({ streamTitle, pending: false });
    const userIds = [request.userId];
    const [users, nicks] = await Promise.all([
      read(GetUsersByIdsUcDef, { userIds }),
      TelegramNicks.read(read, userIds),
    ]);
    const user = users.ok
      ? users.value.find((one) => one.uuid === request.userId)
      : undefined;
    const left = ReturnLeft.of(
      await read(GetStudentProgressUcDef, { studentId: params.studentId }),
    );
    const zone = LocalZone.of(context.timeZone);
    const { leftAt, lastDecline } = request.return;
    return ok({
      streamTitle,
      ...(user === undefined
        ? {}
        : { person: ProfilePerson.of(user, nicks.of(user.uuid)) }),
      left: { how: left.how, at: leftAt },
      ...(lastDecline === undefined ? {} : { lastDecline }),
      ...(left.progress === undefined ? {} : { progress: left.progress }),
      waiting: {
        days:
          (Date.parse(zone.dayOf(this.now())) -
            Date.parse(zone.dayOf(request.requestedAt))) /
          DAY_MS,
        since: request.requestedAt,
      },
      pending: true,
    });
  }
}
