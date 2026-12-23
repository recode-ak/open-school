import {
  ENROLLMENT_ATTEMPTS_LIMIT,
  GetEnrollmentAttemptsUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  ContactNick,
  ProfilePerson,
  TelegramNicks,
  Visible,
} from '@o-scl/fe-app';
import {
  STREAM_ENROLL_TEXTS,
  StreamCardScreenDef,
  StreamEnrolledScreenDef,
  StreamEnrollScreenDef,
} from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';
import type { StreamsSubject } from '../shared/streams-subject';

type Enroll = typeof StreamEnrollScreenDef;
type EnrollData = DataOf<Enroll>;

/**
 * Код экрана записи: набор, вход и слово — из ответа `getStream`, запись
 * человека в этом потоке — из `getStudentInStream` (самая новая); экран их не
 * пересчитывает (D-72).
 * Запись этого потока в учёбе — своё состояние: оба способа записи скрыты;
 * ушёл из этого идущего потока — тоже скрыты: путь назад — просьба на
 * карточке, строка экрана — текст отказа правила (SC-10).
 * `canApply` — единственное место правила «своя запись не мешает подать
 * запись» (нет записи, отклонена, ушёл из потока в наборе); вид его только
 * читает.
 * В идущем потоке запись — заявка: способы те же, исход ведёт на «Заявка
 * отправлена». Недоступность — текст отказа правила домена; отклонённая заявка
 * ничего не блокирует. Ментор для вопросов по записи — профиль из
 * `getUsersByIds`, его ник — `TelegramNicks` (отказ — без ника),
 * управляющему он не нужен; в данные он идёт вместе с
 * адресом сообщества школы (`communityUrl` из параметра фабрики): связь с
 * ним строит вид. Способ записи выбирает
 * `requiresEnrollmentKey`: со словом — поле `enterKey`, без слова — кнопка
 * `join`. Счёт неверных слов ведёт домен: исход `wrong_key` оставляет на этом же
 * адресе, экран перечитывает остаток и блокировку; слово не попадает ни в адрес,
 * ни в снимок. Признак «в серии уже ошибался» (`failedInSeries`) экран выводит
 * из остатка: вид только печатает, предела попыток у него нет.
 *
 * @see ./stream-enroll.scode.test.ts
 */
export class StreamEnrollScreenCode extends ScreenCode<Enroll, StreamsSubject> {
  /**
   * Причина «сейчас нельзя» у кнопки записи. Порядок: вход закрыт, затем
   * запись этого потока; запись этого потока в учёбе — отдельное состояние
   * экрана, сюда не доходит.
   */
  private static busyNote(data: EnrollData): string | undefined {
    if (!data.acceptsEntry) return StudentErrors.ENROLLMENT_CLOSED.label;
    return StreamEnrollScreenCode.ownNote(data.ownCategory, data.isEnrolling);
  }

  /**
   * Причина «записаться нельзя» для строки экрана — тот же текст, что у
   * кнопки. Нет там, где у экрана своя строка статуса: уже записан, заявка
   * ждёт решения или отклонена.
   */
  private static blockReason(data: EnrollData): string | undefined {
    if (data.enrolledHere) return undefined;
    if (data.ownCategory === 'requested' || data.ownCategory === 'declined') {
      return undefined;
    }
    return StreamEnrollScreenCode.busyNote(data);
  }

  /**
   * Текст отказа по записи этого потока; отклонённая заявка, отсутствие записи
   * и уход из потока в наборе (запись снова, SC-9) не блокируют.
   */
  private static ownNote(
    category: EnrollData['ownCategory'],
    enrolling: boolean,
  ): string | undefined {
    switch (category) {
      case 'requested':
        return StudentErrors.REQUEST_PENDING.label;
      case 'abandoned':
        return enrolling ? undefined : StudentErrors.LEFT_THIS_STREAM.label;
      case 'completed':
        return StudentErrors.FINISHED_THIS_STREAM.label;
      default:
        return undefined;
    }
  }

  /**
   * Своя запись этого потока не мешает подать запись: записи нет, заявка
   * отклонена или ушёл из потока в наборе (запись снова, SC-9).
   */
  private static canApply(
    category: EnrollData['ownCategory'],
    enrolling: boolean,
  ): boolean {
    if (category === undefined || category === 'declined') return true;
    return category === 'abandoned' && enrolling;
  }

  /**
   * Ушёл из этого идущего потока: записаться нельзя, путь назад — просьба на
   * карточке потока (SC-10) — кнопок записи нет, только «К потоку».
   */
  private static leftRunning(data: EnrollData): boolean {
    return (
      data.ownCategory === 'abandoned' && data.acceptsEntry && !data.isEnrolling
    );
  }

  /** @param communityUrl Группа сообщества школы: связь с ментором без ника. */
  constructor(private readonly communityUrl: string) {
    super();
  }

  override readonly actions: Partial<ActionSteps<Enroll, StreamsSubject>> = {
    enterKey: {
      command: ({ params, input }) => ({
        streamId: params.streamId,
        enrollmentKey: input.enrollmentKey,
      }),
      done: ({ params }, output) =>
        output.outcome === 'wrong_key'
          ? StreamEnrollScreenDef.at({ streamId: params.streamId })
          : StreamEnrolledScreenDef.at({ streamId: params.streamId }),
    },
    join: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: ({ params }) =>
        StreamEnrolledScreenDef.at({ streamId: params.streamId }),
    },
    toStream: {
      done: ({ params }) =>
        StreamCardScreenDef.at({ streamId: params.streamId }),
    },
  };

  override readonly availability: Partial<
    AvailabilityFns<Enroll, StreamsSubject>
  > = {
    community: ({ data }) =>
      Visible.when(
        data.mentor !== undefined && !ContactNick.has(data.mentor.person),
      ),
    enterKey: ({ data }) => {
      if (!data.requiresEnrollmentKey) return Availability.hidden();
      if (data.enrolledHere) return Availability.hidden();
      if (StreamEnrollScreenCode.leftRunning(data))
        return Availability.hidden();
      const busy = StreamEnrollScreenCode.busyNote(data);
      if (busy !== undefined) return Availability.disabled(busy);
      return data.lockedUntil === undefined
        ? Availability.yes()
        : Availability.disabled(STREAM_ENROLL_TEXTS.lockedReason);
    },
    join: ({ data }) => {
      if (data.requiresEnrollmentKey) return Availability.hidden();
      if (data.enrolledHere) return Availability.hidden();
      if (StreamEnrollScreenCode.leftRunning(data))
        return Availability.hidden();
      const busy = StreamEnrollScreenCode.busyNote(data);
      return busy === undefined
        ? Availability.yes()
        : Availability.disabled(busy);
    },
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Enroll, StreamsSubject>): Promise<
    Result<EnrollData, DomainError>
  > {
    if (context.subject === undefined)
      throw new Error('streamEnroll без субъекта');

    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const own = await read(GetStudentInStreamUcDef, {
      streamId: params.streamId,
    });
    const record = own.ok ? own.value.student : undefined;
    const attempts = await read(GetEnrollmentAttemptsUcDef, {
      streamId: params.streamId,
    });
    if (!attempts.ok) return attempts;

    const mentor = stream.value.canManage
      ? undefined
      : await this.mentorOf(read, stream.value.mentorId);

    const data = {
      title: stream.value.title,
      requiresEnrollmentKey: stream.value.requiresEnrollmentKey,
      isEnrolling: stream.value.isEnrolling,
      acceptsEntry: stream.value.acceptsEntry,
      entryByRequest: stream.value.acceptsEntry && !stream.value.isEnrolling,
      enrolledHere: record?.inProgress === true,
      canApply: StreamEnrollScreenCode.canApply(
        record?.outcome.category,
        stream.value.isEnrolling,
      ),
      ...(record === undefined ? {} : { ownCategory: record.outcome.category }),
      ...(record?.declineReason === undefined
        ? {}
        : { declineReason: record.declineReason }),
      ...(mentor === undefined ? {} : { mentor }),
      attemptsLeft: attempts.value.attemptsLeft,
      failedInSeries:
        attempts.value.attemptsLeft < ENROLLMENT_ATTEMPTS_LIMIT &&
        attempts.value.lockedUntil === undefined,
      ...(attempts.value.lockedUntil === undefined
        ? {}
        : { lockedUntil: attempts.value.lockedUntil }),
    } satisfies EnrollData;
    const blockReason = StreamEnrollScreenCode.blockReason(data);
    return ok(blockReason === undefined ? data : { ...data, blockReason });
  }

  /** Ментор для вопросов по записи; профиль не прочитан — строки нет. */
  private async mentorOf(
    read: LoadContext<Enroll, StreamsSubject>['read'],
    mentorId: string,
  ): Promise<EnrollData['mentor']> {
    const userIds = [mentorId];
    const [users, nicks] = await Promise.all([
      read(GetUsersByIdsUcDef, { userIds }),
      TelegramNicks.read(read, userIds),
    ]);
    const profile = users.ok
      ? users.value.find((user) => user.uuid === mentorId)
      : undefined;
    if (profile === undefined) return undefined;
    return {
      person: ProfilePerson.of(profile, nicks.of(profile.uuid)),
      communityUrl: this.communityUrl,
    };
  }
}
