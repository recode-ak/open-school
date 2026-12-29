import { GetModuleUcDef } from '@o-scl/domain/course/contract';
import { ListScopeFactsUcDef } from '@o-scl/domain/peer-review/contract';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import {
  GetCompletionHoldsUcDef,
  GetGroupInviteUcDef,
  GetStreamEnrollmentKeyUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import {
  CardGuard,
  People,
  Silence,
  StreamStatusMarks,
  Visible,
} from '@o-scl/fe-app';
import {
  EnrollmentRequestsScreenDef,
  MentorStreamsScreenDef,
  ProfileScreenDef,
  ReturnRequestConfirmScreenDef,
  ScopeReviewsScreenDef,
  STREAM_INSIDE_OPEN,
  StreamCardScreenDef,
  StreamDetailsScreenDef,
  StreamEditScreenDef,
  StreamEnrollScreenDef,
  StreamLeftScreenDef,
  StreamNextScreenDef,
  StreamProgramScreenDef,
  StreamRecordsScreenDef,
  StudentCardScreenDef,
  StudentReportsScreenDef,
} from '@o-scl/ui';
import { type DomainError, type OutputOf, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
  type Transition,
} from 'dmg-ui';
import * as v from 'valibot';
import { ReturnLeft } from '../shared/return-left';
import type { StreamsSubject } from '../shared/streams-subject';
import { CompleteBlockedText } from './complete-blocked-text';
import type { CompletionBlockers } from './complete-blocked-text.types';
import { ReviewsAwaitedText } from './reviews-awaited-text';
import { TasksAwaitedText } from './tasks-awaited-text';

type Card = typeof StreamCardScreenDef;

/** Ответ чтения своей записи в потоке. */
type Own = Result<OutputOf<typeof GetStudentInStreamUcDef>, DomainError>;

type Read = LoadContext<Card, StreamsSubject>['read'];

/** Поток с правами зрителя. */
type Stream = OutputOf<typeof GetStreamUcDef>;

/** Состав потока для карточки. */
type Composition = Required<
  Pick<DataOf<Card>, 'studentsCount' | 'memberNames'>
>;

/** Своя запись этого потока в данных карточки. */
type Mine = Pick<
  DataOf<Card>,
  | 'canChooseNext'
  | 'activeStudentId'
  | 'left'
  | 'leftInEnrollment'
  | 'groupInviteUrl'
  | 'hasOwnReports'
>;

/** Своя ушедшая запись в данных карточки. */
type Left = NonNullable<DataOf<Card>['left']>;

/** Ответ управления: тот же адрес — экран остаётся и перечитывает данные. */
const stay = ({
  params,
}: {
  readonly params: { readonly streamId: string };
}): Transition => StreamCardScreenDef.at({ streamId: params.streamId });

/** Данные карточки, по которым строится причина «Поток пока не завершить». */
type BlockedData = Pick<DataOf<Card>, 'memberNames'>;

/** Словарь «студент → имя» из данных показа. */
const namesOf = ({ memberNames }: BlockedData): ReadonlyMap<string, string> =>
  new Map((memberNames ?? []).map(({ userId, name }) => [userId, name]));

/** Что держит поток, когда итог есть у каждого: причина — одна строка. */
const HOLDING: ReadonlyMap<string, string> = new Map([
  [StreamErrors.REVIEWS_OPEN.code, StreamErrors.REVIEWS_OPEN.label],
  [ProjectErrors.INSIDE_OPEN.code, STREAM_INSIDE_OPEN],
]);

/**
 * Почему завершать рано, до нажатия: сначала состав и заявки, а когда с ними
 * кончено — дела полиса потока.
 */
const blockedBefore = (
  data: DataOf<Card>,
  viewerId: string | undefined,
): string | undefined => {
  const { completionBlockers, completionHolds: holds, mentor } = data;
  const people =
    completionBlockers &&
    CompleteBlockedText.of(completionBlockers, namesOf(data));
  if (people !== undefined || !holds?.held) return people;
  if (holds.reviews === undefined) {
    return TasksAwaitedText.of(holds.tasks ?? []);
  }
  const names = new Map(namesOf(data));
  if (mentor !== undefined) names.set(mentor.uuid, mentor.name);
  return ReviewsAwaitedText.of(holds.reviews, { names, viewerId });
};

/**
 * Отказ завершения после нажатия. Открытые отзывы и дела — причина из
 * `HOLDING`. Гонка (К-14): состав — свежий из отказа
 * (`payload.pending`: заявки — числом, остальные — без итога), имена — из
 * словаря показа; заметка — та же причина, что у отключённой кнопки, карточка
 * перечитывается.
 */
const blockedOnPress = (
  {
    params,
    data,
  }: {
    readonly params: { readonly streamId: string };
    readonly data: BlockedData;
  },
  error: DomainError,
): Transition => {
  const { completeBlocked } = StreamCardScreenDef.notes;
  const to = StreamCardScreenDef.at({ streamId: params.streamId });
  const held = HOLDING.get(error.code);
  if (held !== undefined) {
    return { to, note: completeBlocked.with({ reason: held }) };
  }
  const { pending } = v.parse(
    StreamErrors.STUDENTS_IN_PROGRESS.payload,
    error.payload,
  );
  const blockers: CompletionBlockers = {
    withoutOutcome: pending
      .filter((one) => one.status !== 'requested')
      .map((one) => one.userId),
    requests: pending.filter((one) => one.status === 'requested').length,
  };
  const reason = CompleteBlockedText.of(blockers, namesOf(data));
  return reason === undefined
    ? to
    : { to, note: completeBlocked.with({ reason }) };
};

/**
 * Код карточки потока: права, признаки и статус — из ответа `GetStreamUcDef`,
 * живая запись зрителя — из `GetStudentInStreamUcDef` (запись этого потока);
 * экран их не пересчитывает (D-72).
 * Отказ `GetStreamUcDef` закрывает экран, отказ декоративных чтений — нет;
 * состав и своя запись — исключение, когда молчит сервис за ними: «студентов
 * нет» и «Записаться» учащемуся были бы неправдой.
 * Недоступное человеку скрыто; правка потока — отдельный экран `streamEdit`.
 * Заявки читаются только при `canDecideRequests`: их число — на кнопке
 * «📨 Заявки», отказ чтения прячет только её. «Ментор» открывает профиль
 * ментора и скрыт, пока тот не прочитан; ник ментора — вместе с ним, `People`
 * (отказ — без ника). «Завершить» вправе завершить,
 * пока кто-то мешает (`completionBlockers` из `getStream`), отключена с
 * причиной `CompleteBlockedText`; имена — словарь «студент → имя» всех
 * студентов потока (`People`, одним чтением), ментор — своим чтением
 * в один id; отказ завершения после
 * нажатия — заметка с той же причиной по свежему составу из отказа. Не мешает
 * никто — спрашиваем, что держит полис потока (`GetCompletionHoldsUcDef`): ждут
 * отзывов — причина `ReviewsAwaitedText`; не ответил — кнопка доступна, откажет
 * команда.
 * Своя ушедшая запись идущего или закрытого потока — `left` (как ушёл,
 * прогресс, своя просьба); «Попроситься обратно» — переход на подтверждение,
 * пока поток идёт и просьба не ждёт; «Записаться» у ушедшего скрыта. Ушёл из
 * потока в наборе — признак `leftInEnrollment`, «Записаться» видна: запись
 * снова, как у новичка.
 *
 * @see ./stream-card.scode.test.ts
 */
export class StreamCardScreenCode extends ScreenCode<Card, StreamsSubject> {
  override readonly actions: Partial<ActionSteps<Card, StreamsSubject>> = {
    program: {
      done: ({ params }) =>
        StreamProgramScreenDef.at({ streamId: params.streamId }),
    },
    details: {
      done: ({ params }) =>
        StreamDetailsScreenDef.at({ streamId: params.streamId }),
    },
    students: {
      done: ({ params }) =>
        StudentCardScreenDef.at({ streamId: params.streamId }),
    },
    requests: {
      done: ({ params }) =>
        EnrollmentRequestsScreenDef.at({ streamId: params.streamId }),
    },
    records: {
      done: ({ params }) =>
        StreamRecordsScreenDef.at({ streamId: params.streamId }),
    },
    ownReports: {
      done: ({ params }) =>
        StudentReportsScreenDef.at({ streamId: params.streamId }),
    },
    profile: {
      done: ({ data }) =>
        ProfileScreenDef.at({
          userId: CardGuard.required(data.mentor, 'streamCard', 'ментора').uuid,
        }),
    },
    reviews: {
      done: ({ params }) =>
        ScopeReviewsScreenDef.at({ streamId: params.streamId, page: 0 }),
    },
    chooseNext: {
      done: ({ params }) =>
        StreamNextScreenDef.at({ streamId: params.streamId }),
    },
    enroll: {
      done: ({ params }) =>
        StreamEnrollScreenDef.at({ streamId: params.streamId }),
    },
    askReturn: {
      done: ({ params }) =>
        ReturnRequestConfirmScreenDef.at({ streamId: params.streamId }),
    },
    drop: {
      command: ({ params, data }) => ({
        streamId: params.streamId,
        studentId: CardGuard.required(
          data.activeStudentId,
          'streamCard',
          'живой записи',
        ),
      }),
      done: ({ params }) =>
        StreamLeftScreenDef.at({ streamId: params.streamId }),
      caught: stay,
    },
    activate: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: stay,
    },
    complete: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: stay,
      caught: blockedOnPress,
    },
    archive: {
      command: ({ params }) => ({ streamId: params.streamId }),
      done: stay,
    },
    edit: {
      done: ({ params }) =>
        StreamEditScreenDef.at({ streamId: params.streamId }),
    },
    myStreams: { done: () => MentorStreamsScreenDef.at({}) },
    mainMenu: { done: () => StreamCardScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<
    AvailabilityFns<Card, StreamsSubject>
  > = {
    records: ({ data }) => Visible.when(data.ownsRecords === true),
    ownReports: ({ data }) => Visible.when(data.hasOwnReports === true),
    profile: ({ data }) => Visible.when(data.mentor !== undefined),
    reviews: ({ data }) =>
      data.hasReviews ? Availability.yes() : Availability.hidden(),
    requests: ({ data }) => Visible.when(data.requestsCount !== undefined),
    // Недоступное человеку скрыто, а не отключено: кнопка видна, только когда
    // её можно нажать — карточка короче (статус и набор видны в тексте).
    chooseNext: ({ data }) => Visible.when(data.canChooseNext),
    enroll: ({ data }) =>
      Visible.when(
        !data.canManage &&
          data.acceptsEntry &&
          data.activeStudentId === undefined &&
          data.left === undefined,
      ),
    // Просьба — из идущего потока, пока прежняя не ждёт решения (SC-4 п. 4, 6).
    askReturn: ({ data }) =>
      Visible.when(
        data.left !== undefined &&
          !data.left.closed &&
          data.left.pendingAt === undefined,
      ),
    drop: ({ data }) => Visible.when(data.activeStudentId !== undefined),
    activate: ({ data }) =>
      data.canActivate ? Availability.yes() : Availability.hidden(),
    // Вправе завершить, но мешают — видна и отключена с причиной (SC-4).
    complete: ({ data, subject }) => {
      if (!data.canComplete) return Availability.hidden();
      const reason = blockedBefore(data, subject?.uuid);
      return reason === undefined
        ? Availability.yes()
        : Availability.disabled(reason);
    },
    archive: ({ data }) =>
      data.canArchive ? Availability.yes() : Availability.hidden(),
    edit: ({ data }) =>
      Visible.when(data.canEditDescription || data.canEditEnrollment),
    myStreams: ({ data }) =>
      data.canManage ? Availability.yes() : Availability.hidden(),
  };

  override async load({
    params,
    read,
    context,
  }: LoadContext<Card, StreamsSubject>): Promise<
    Result<DataOf<Card>, DomainError>
  > {
    if (context.subject === undefined)
      throw new Error('streamCard без субъекта');

    const stream = await read(GetStreamUcDef, { streamId: params.streamId });
    if (!stream.ok) return stream;
    const value = stream.value;

    // Независимые чтения — разом. Ментор — отдельно от имён студентов, чтобы
    // отказ имён не снимал его с карточки.
    const canSeeKey = value.canEditDescription || value.canEditEnrollment;
    const [composition, mentors, module, facts, mine, key, requests, holds] =
      await Promise.all([
        this.composition(read, value),
        People.readOrNone(read, [value.mentorId]),
        read(GetModuleUcDef, { moduleId: value.moduleId }),
        read(ListScopeFactsUcDef, { scopeId: params.streamId }),
        this.mine(read, value),
        canSeeKey
          ? read(GetStreamEnrollmentKeyUcDef, { streamId: params.streamId })
          : undefined,
        // Заявки — только ментору потока.
        value.canDecideRequests
          ? read(ListEnrollmentRequestsUcDef, { streamId: params.streamId })
          : undefined,
        StreamCardScreenCode.isSettled(value)
          ? read(GetCompletionHoldsUcDef, { streamId: params.streamId })
          : undefined,
      ]);
    if (!composition.ok) return composition;
    if (!mine.ok) return mine;
    if (key?.ok === false && Silence.is(key.error)) return key;
    if (requests?.ok === false && Silence.is(requests.error)) return requests;
    const { studentsCount, memberNames } = composition.value;
    const mentor = mentors.contactOf(value.mentorId);
    const enrollmentKey = key?.ok ? key.value.enrollmentKey : undefined;
    // Число ждущих заявок: пусто или отказ чтения — кнопки нет.
    const requestsCount =
      requests?.ok && requests.value.requests.length > 0
        ? requests.value.requests.length
        : undefined;

    return ok({
      title: value.title,
      description: value.description,
      ...(mentor === undefined ? {} : { mentor }),
      startDate: value.startDate,
      ...(value.venue === undefined ? {} : { venue: value.venue }),
      studentsCount,
      statusLabel: StreamStatusMarks.label(value.status),
      ...(module.ok ? { moduleTitle: module.value.title } : {}),
      hasReviews: facts.ok && facts.value.hasReviews,
      isEnrolling: value.isEnrolling,
      acceptsEntry: value.acceptsEntry,
      requiresEnrollmentKey: value.requiresEnrollmentKey,
      version: value.version,
      ...(value.goal === undefined ? {} : { goal: value.goal }),
      ...(value.result === undefined ? {} : { result: value.result }),
      ...(value.rules === undefined ? {} : { rules: value.rules }),
      ...(value.targetAudience === undefined
        ? {}
        : { targetAudience: value.targetAudience }),
      ...(value.additional === undefined
        ? {}
        : { additional: value.additional }),
      ...(enrollmentKey === undefined ? {} : { enrollmentKey }),
      canEditDescription: value.canEditDescription,
      canEditEnrollment: value.canEditEnrollment,
      canManage: value.canManage,
      canActivate: value.canActivate,
      canComplete: value.canComplete,
      canArchive: value.canArchive,
      ...(value.canDecideRequests ? { ownsRecords: true as const } : {}),
      ...mine.value,
      ...(requestsCount === undefined ? {} : { requestsCount }),
      ...(value.completionBlockers === undefined
        ? {}
        : { completionBlockers: value.completionBlockers }),
      ...(holds?.ok ? { completionHolds: holds.value } : {}),
      ...(value.canComplete ? { memberNames } : {}),
    });
  }

  /** Вправе завершить, итог есть у каждого и заявок нет. */
  private static isSettled({ canComplete, completionBlockers }: Stream) {
    return (
      canComplete &&
      completionBlockers?.withoutOutcome.length === 0 &&
      completionBlockers.requests === 0
    );
  }

  /**
   * Состав потока: сколько студентов и имена всех — имена только вправе
   * завершить: по ним причина «Поток пока не завершить» и отказ после нажатия
   * (решение П-3 брифа Ф2). Молчащий сервис — отказ экрана, прочий отказ —
   * состава нет.
   */
  private async composition(
    read: Read,
    stream: Stream,
  ): Promise<Result<Composition, DomainError>> {
    const members = await read(GetStreamMembersUcDef, {
      streamId: stream.uuid,
    });
    if (!members.ok && Silence.is(members.error)) return members;
    const students = members.ok ? (members.value?.students ?? []) : [];
    const studentIds = stream.canComplete
      ? students.map((student) => student.userId)
      : [];
    const people = await People.readOrNone(read, studentIds);
    return ok({
      studentsCount: students.length,
      memberNames: studentIds.flatMap((userId) => {
        const name = people.nameOf(userId);
        return name === undefined ? [] : [{ userId, name }];
      }),
    });
  }

  /**
   * Что карточка знает о своей записи этого потока. Молчащий сервис — отказ
   * экрана, прочий отказ — как «записи нет».
   */
  private async mine(
    read: Read,
    stream: Stream,
  ): Promise<Result<Mine, DomainError>> {
    const own = await read(GetStudentInStreamUcDef, { streamId: stream.uuid });
    if (!own.ok && Silence.is(own.error)) return own;
    const student = own.ok ? own.value.student : undefined;
    // Уход доступен только за своей живой записью этого потока: её id едет в данные.
    const activeStudentId = student?.inProgress ? student.uuid : undefined;
    const [invite, left] = await Promise.all([
      // «Войти в группу» — только своей живой записи этого потока; ссылку
      // отдаёт домен при основании.
      activeStudentId === undefined ? undefined : read(GetGroupInviteUcDef, {}),
      stream.isEnrolling
        ? undefined
        : this.left(read, own, stream.acceptsEntry),
    ]);
    if (invite?.ok === false && Silence.is(invite.error)) return invite;
    if (left?.ok === false) return left;
    const groupInviteUrl = invite?.ok ? invite.value.inviteUrl : undefined;
    // Ушёл до старта — в наборе записывается снова, как новичок (SC-9): строка
    // карточки, «Записаться» видна.
    const leftInEnrollment =
      stream.isEnrolling && student?.outcome.category === 'abandoned';
    // Заявке писать не о чем, до запуска — тоже; ушедший и закончивший свои
    // записи смотрят и стирают.
    const hasOwnReports =
      !stream.isEnrolling &&
      student !== undefined &&
      ['in_progress', 'abandoned', 'completed'].includes(
        student.outcome.category,
      );
    return ok({
      // Выбор «что дальше» — у завершённой записи этого потока.
      canChooseNext: student?.outcome.category === 'completed',
      ...(activeStudentId === undefined ? {} : { activeStudentId }),
      ...(left?.value === undefined ? {} : { left: left.value }),
      ...(leftInEnrollment ? { leftInEnrollment } : {}),
      ...(hasOwnReports ? { hasOwnReports } : {}),
      ...(groupInviteUrl === undefined ? {} : { groupInviteUrl }),
    });
  }

  /**
   * Своя ушедшая запись идущего или закрытого потока (набор — признак
   * `leftInEnrollment`, сюда не доходит): как ушёл, прогресс «пройдено из» — только в идущем (отказ
   * чтения — без строки прогресса, сервис молчит — отказ), своя просьба — как
   * отдал домен.
   */
  private async left(
    read: Read,
    own: Own,
    running: boolean,
  ): Promise<Result<Left | undefined, DomainError>> {
    const student = own.ok ? own.value.student : undefined;
    if (!own.ok || student?.outcome.category !== 'abandoned') {
      return ok(undefined);
    }
    const answer = running
      ? await read(GetStudentProgressUcDef, { studentId: student.uuid })
      : undefined;
    if (answer?.ok === false && Silence.is(answer.error)) return answer;
    const progress = ReturnLeft.progress(answer);
    const request = own.value.returnRequest;
    return ok({
      how: ReturnLeft.how(student),
      ...(progress === undefined ? {} : { progress }),
      closed: !running,
      ...(request?.pendingAt === undefined
        ? {}
        : { pendingAt: request.pendingAt }),
      ...(request?.lastDecline === undefined
        ? {}
        : { lastDecline: request.lastDecline.reason }),
    });
  }
}
